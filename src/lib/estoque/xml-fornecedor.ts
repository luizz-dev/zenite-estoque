// Destino: src/lib/estoque/xml-fornecedor.ts
// Leitura do XML de NF-e de um fornecedor e sugestão de vínculo com os produtos do usuário.
import { XMLParser } from "fast-xml-parser";

export const MOTIVO_COMPRA_XML = "Compra (XML)";

export interface ItemXml {
  numero: number;
  codigo: string;
  nome: string;
  ncm: string;
  cfop: string;
  unidade: string;
  quantidade: number;
  valorUnitario: number;
  valorTotal: number;
  gtin: string | null;
}

export interface NotaXml {
  chave: string;
  numero: string;
  serie: string;
  emissao: string | null;
  fornecedorNome: string;
  fornecedorDoc: string;
  destinatarioDoc: string;
  valorTotal: number;
  itens: ItemXml[];
}

const texto = (v: unknown) => (v === undefined || v === null ? "" : String(v).trim());
const numero = (v: unknown) => {
  const n = Number(texto(v));
  return Number.isFinite(n) ? n : 0;
};

export function lerNfeXml(xml: string): NotaXml {
  // Sem DTD/entidades: evita ataques com XML malicioso.
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error("Arquivo XML não permitido.");

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    removeNSPrefix: true,
    parseTagValue: false, // mantém CNPJ/NCM como texto (não perde zeros à esquerda)
    parseAttributeValue: false,
    trimValues: true,
    isArray: (nome) => nome === "det",
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let j: any;
  try {
    j = parser.parse(xml);
  } catch (e) {
    console.error("[importar-xml] falha ao ler o XML:", e);
    throw new Error("Não foi possível ler o arquivo. Confira se é o XML de uma NF-e.");
  }

  const nfe = j?.nfeProc?.NFe ?? j?.NFe;
  const inf = nfe?.infNFe;
  if (!inf) throw new Error("Este arquivo não parece ser o XML de uma NF-e.");

  const dets = Array.isArray(inf.det) ? inf.det : inf.det ? [inf.det] : [];
  if (dets.length === 0) throw new Error("A NF-e não tem nenhum item.");

  const chave = texto(inf["@_Id"]).replace(/^NFe/i, "") || texto(j?.nfeProc?.protNFe?.infProt?.chNFe);
  const emit = inf.emit ?? {};
  const dest = inf.dest ?? {};
  const ide = inf.ide ?? {};

  const itens: ItemXml[] = dets.map((d: { prod?: Record<string, unknown>; ["@_nItem"]?: string }, i: number) => {
    const p = d.prod ?? {};
    const gtin = texto(p.cEAN);
    return {
      numero: Number(d["@_nItem"]) || i + 1,
      codigo: texto(p.cProd),
      nome: texto(p.xProd),
      ncm: texto(p.NCM),
      cfop: texto(p.CFOP),
      unidade: texto(p.uCom) || "UN",
      quantidade: numero(p.qCom),
      valorUnitario: numero(p.vUnCom),
      valorTotal: numero(p.vProd),
      gtin: gtin && gtin.toUpperCase() !== "SEM GTIN" ? gtin : null,
    };
  });

  return {
    chave,
    numero: texto(ide.nNF),
    serie: texto(ide.serie),
    emissao: texto(ide.dhEmi || ide.dEmi) || null,
    fornecedorNome: texto(emit.xNome) || "Fornecedor",
    fornecedorDoc: texto(emit.CNPJ || emit.CPF),
    destinatarioDoc: texto(dest.CNPJ || dest.CPF),
    valorTotal: numero(inf.total?.ICMSTot?.vNF),
    itens,
  };
}

// ---------------------------------------------------------------------------
// Sugestão de vínculo entre item do XML e produto cadastrado
// ---------------------------------------------------------------------------
const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const tokens = (s: string) => semAcento(s).replace(/[^a-z0-9]+/g, " ").split(" ").filter(Boolean);

export interface ProdutoParaMatch {
  id: string;
  nome: string;
  sku: string;
  variacoes: { id: string; tamanho: string; cor: string; sku: string }[];
}

export interface SugestaoVinculo {
  produtoId: string;
  variacaoId: string | null; // null = o usuário precisa escolher a variação
  motivo: "sku" | "nome";
}

function adivinharVariacao(variacoes: ProdutoParaMatch["variacoes"], tx: Set<string>): string | null {
  if (variacoes.length === 1) return variacoes[0].id;
  const achadas = variacoes.filter((v) => {
    const tt = tokens(v.tamanho);
    const tc = tokens(v.cor);
    return tt.length > 0 && tc.length > 0 && tt.every((t) => tx.has(t)) && tc.every((t) => tx.has(t));
  });
  return achadas.length === 1 ? achadas[0].id : null;
}

export function sugerirProduto(item: { codigo: string; nome: string }, produtos: ProdutoParaMatch[]): SugestaoVinculo | null {
  const cod = semAcento(item.codigo).trim();
  if (cod) {
    for (const p of produtos) {
      if (semAcento(p.sku) === cod) {
        return { produtoId: p.id, variacaoId: p.variacoes.length === 1 ? p.variacoes[0].id : null, motivo: "sku" };
      }
      const v = p.variacoes.find((x) => semAcento(x.sku) === cod);
      if (v) return { produtoId: p.id, variacaoId: v.id, motivo: "sku" };
    }
  }

  const tx = new Set(tokens(item.nome));
  let melhor: { p: ProdutoParaMatch; score: number } | null = null;
  for (const p of produtos) {
    const tp = tokens(p.nome);
    if (tp.length === 0) continue;
    const inter = tp.filter((t) => tx.has(t)).length;
    const cobertura = inter / tp.length;
    const jaccard = inter / new Set([...tp, ...tx]).size;
    const score = Math.max(jaccard, cobertura * 0.9);
    if (score >= 0.6 && (!melhor || score > melhor.score)) melhor = { p, score };
  }
  if (!melhor) return null;
  return { produtoId: melhor.p.id, variacaoId: adivinharVariacao(melhor.p.variacoes, tx), motivo: "nome" };
}

/** SKU sugerido para produto novo: o código do fornecedor, sem repetir nenhum SKU já usado. */
export function skuLivre(base: string, usados: Set<string>): string {
  const limpo = base.trim().replace(/\s+/g, "-").toUpperCase().slice(0, 40) || "ITEM";
  let sku = limpo;
  let n = 2;
  while (usados.has(sku.toLowerCase())) sku = `${limpo}-${n++}`;
  usados.add(sku.toLowerCase());
  return sku;
}