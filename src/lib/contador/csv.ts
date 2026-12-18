// Destino: src/lib/contador/csv.ts
import { FORMAS_PAGAMENTO, STATUS_FISCAL_INFO } from "@/lib/constants";
import { dataHora } from "@/lib/contador/dados";

type Dinheiro = { r: number };
type Celula = string | number | Dinheiro | null | undefined;

const r = (n: number): Dinheiro => ({ r: n });
// Força o Excel a tratar o valor como texto (chave de acesso, CNPJ/CPF com zeros à esquerda).
const txt = (v?: string | null) => (v ? `="${v.replace(/"/g, "")}"` : "");

function celula(c: Celula): string {
  if (c === null || c === undefined) return "";
  if (typeof c === "object") return c.r.toFixed(2).replace(".", ",");
  if (typeof c === "number") return String(c);
  if (c.startsWith('="') && c.endsWith('"')) return c;
  // Proteção contra fórmulas injetadas pelo conteúdo (nome de cliente, produto etc.)
  const seguro = /^[=+\-@]/.test(c) ? `'${c}` : c;
  return /[;"\r\n]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
}

function montarCsv(linhas: Celula[][]): string {
  return "\uFEFF" + linhas.map((l) => l.map(celula).join(";")).join("\r\n") + "\r\n";
}

const rotuloStatus = (s: string) => (STATUS_FISCAL_INFO[s] ?? { label: s }).label;
const rotuloPagamento = (v?: string | null) => FORMAS_PAGAMENTO.find((f) => f.v === v)?.l ?? v ?? "";

type NotaCsv = {
  numero: number; emitidaEm: Date; statusFiscal: string;
  destinatarioTipo: string; destinatarioDoc: string; destinatarioNome: string; destinatarioUf: string;
  formaPagamento: string; csosn: string; valorTotal: number;
  chaveAcesso: string | null; protocolo: string | null; motivoRejeicao: string | null;
  eventos: { criadoEm: Date }[];
};

export function csvNotas(notas: NotaCsv[]): string {
  const linhas: Celula[][] = [[
    "Número", "Data de emissão", "Situação", "Destinatário", "Tipo", "Documento", "UF",
    "Forma de pagamento", "CSOSN", "Valor total (R$)", "Chave de acesso", "Protocolo", "Cancelada em", "Motivo da rejeição",
  ]];
  let totalAutorizadas = 0;
  for (const n of notas) {
    if (n.statusFiscal === "autorizada") totalAutorizadas += n.valorTotal;
    linhas.push([
      String(n.numero).padStart(5, "0"), dataHora(n.emitidaEm), rotuloStatus(n.statusFiscal), n.destinatarioNome,
      n.destinatarioTipo, txt(n.destinatarioDoc), n.destinatarioUf, rotuloPagamento(n.formaPagamento), n.csosn,
      r(n.valorTotal), txt(n.chaveAcesso), txt(n.protocolo), dataHora(n.eventos[0]?.criadoEm), n.motivoRejeicao ?? "",
    ]);
  }
  linhas.push([]);
  linhas.push(["", "", "", "", "", "", "", "", "Total das notas autorizadas", r(totalAutorizadas)]);
  return montarCsv(linhas);
}

type VendaCsv = { data: Date; item: string; quantidade: number; valor: number | null; formaPagamento: string | null; nota: { numero: number } | null };
type ProdutoCsv = {
  nome: string; sku: string; categoria: string; precoCusto: number; precoVenda: number;
  variacoes: { tamanho: string; cor: string; quantidade: number }[];
};

export function csvVendasEstoque(vendas: VendaCsv[], produtos: ProdutoCsv[], geradoEm: Date): string {
  const linhas: Celula[][] = [];

  linhas.push(["VENDAS DO MÊS"]);
  linhas.push(["Data", "Produto", "Quantidade", "Valor (R$)", "Forma de pagamento", "Nota fiscal"]);
  let totalVendas = 0;
  for (const v of vendas) {
    totalVendas += v.valor ?? 0;
    linhas.push([dataHora(v.data), v.item, v.quantidade, v.valor == null ? "" : r(v.valor), rotuloPagamento(v.formaPagamento), v.nota ? String(v.nota.numero).padStart(5, "0") : "Sem nota"]);
  }
  linhas.push(["", "Total das vendas", "", r(totalVendas)]);

  linhas.push([]);
  linhas.push([`ESTOQUE — posição em ${dataHora(geradoEm)} (data em que este arquivo foi gerado)`]);
  linhas.push(["Produto", "SKU", "Categoria", "Tamanho", "Cor", "Quantidade", "Custo unitário (R$)", "Preço de venda (R$)", "Valor em estoque a custo (R$)"]);
  let totalUnidades = 0;
  let totalCusto = 0;
  for (const p of produtos) {
    for (const v of p.variacoes) {
      totalUnidades += v.quantidade;
      totalCusto += v.quantidade * p.precoCusto;
      linhas.push([p.nome, p.sku, p.categoria, v.tamanho, v.cor, v.quantidade, r(p.precoCusto), r(p.precoVenda), r(v.quantidade * p.precoCusto)]);
    }
  }
  linhas.push(["Total", "", "", "", "", totalUnidades, "", "", r(totalCusto)]);

  return montarCsv(linhas);
}