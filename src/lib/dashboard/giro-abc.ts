// Destino: src/lib/dashboard/giro-abc.ts
// Análise de Giro e Curva ABC: calcula, a partir das vendas do período, a classe de cada produto
// (A/B/C por faturamento), o ritmo de venda, a cobertura do estoque e a sugestão de reposição.
import type { Movimentacao, NotaFiscal, Produto } from "@/lib/types";
import { ehVendaSemNota } from "@/lib/utils";
import { rotuloVariacao } from "@/lib/estoque/variacoes";

export type ClasseABC = "A" | "B" | "C";
export type SituacaoGiro = "esgotado" | "repor" | "saudavel" | "excesso" | "arquivado";

/** Cobertura (em dias de venda) até a qual o produto pede reposição. */
export const COBERTURA_REPOR_DIAS = 15;
/** Acima disso o estoque é considerado em excesso. */
export const COBERTURA_EXCESSO_DIAS = 150;
/** A sugestão de compra repõe o estoque para cobrir este número de dias de venda. */
export const COBERTURA_ALVO_DIAS = 30;

export interface VariacaoGiro {
  id: string;
  rotulo: string;
  unidades: number;
  estoque: number | null; // null = venda antiga sem variação
  coberturaDias: number | null; // null = sem vendas no período (ou sem variação)
  repor: boolean; // vende e o estoque dessa variação dura pouco
}

export interface LinhaABC {
  produtoId: string;
  nome: string;
  sku: string;
  classe: ClasseABC;
  receita: number;
  unidades: number;
  lucro: number;
  pctReceita: number;
  pctAcumulado: number;
  estoque: number;
  vendaPorDia: number;
  coberturaDias: number | null; // null = sem vendas no período
  situacao: SituacaoGiro;
  sugestaoCompra: number;
  variacoes: VariacaoGiro[];
}

export interface ProdutoParado {
  produtoId: string;
  nome: string;
  sku: string;
  estoque: number;
  capitalParado: number; // estoque × custo
  diasSemVender: number | null; // null = nunca vendeu
}

export interface ResultadoABC {
  dias: number;
  totalReceita: number;
  totalUnidades: number;
  totalLucro: number;
  linhas: LinhaABC[];
  classes: Record<ClasseABC, { produtos: number; receita: number; pctReceita: number }>;
  parados: ProdutoParado[];
  resumo: { aRepor: number; excesso: number; parados: number; capitalParado: number };
}

const DIA = 86_400_000;

interface Entrada {
  notas: NotaFiscal[];
  movimentacoes: Movimentacao[];
  produtos: Produto[]; // ativos
  produtosArquivados: Produto[];
  dias: number;
  agora?: Date;
}

export function analisarGiroABC({ notas, movimentacoes, produtos, produtosArquivados, dias, agora = new Date() }: Entrada): ResultadoABC {
  const limite = agora.getTime() - dias * DIA;
  const porId = new Map([...produtos, ...produtosArquivados].map((p) => [p.id, p]));

  interface Acc { nome: string; receita: number; unidades: number; porVariacao: Map<string, number> }
  const acc = new Map<string, Acc>();
  const ultimaVenda = new Map<string, number>(); // última venda de sempre (não só do período)

  // Mesma regra do faturamento do Dashboard: notas AUTORIZADAS + vendas da baixa que ainda não têm nota
  // (quando a nota é emitida a venda ganha notaId e o valor passa a vir da nota — nada é contado em dobro).
  const somar = (produtoId: string, nome: string, variacaoId: string | null | undefined, quantidade: number, receita: number, quando: number) => {
    if (quando > (ultimaVenda.get(produtoId) ?? 0)) ultimaVenda.set(produtoId, quando);
    if (quando < limite) return;
    let a = acc.get(produtoId);
    if (!a) {
      a = { nome, receita: 0, unidades: 0, porVariacao: new Map() };
      acc.set(produtoId, a);
    }
    a.receita += receita;
    a.unidades += quantidade;
    const chave = variacaoId ?? "";
    a.porVariacao.set(chave, (a.porVariacao.get(chave) ?? 0) + quantidade);
  };

  for (const n of notas) {
    if (n.statusFiscal !== "autorizada") continue;
    const t = new Date(n.emitidaEm).getTime();
    for (const it of n.itens) somar(it.produtoId, it.nome, it.variacaoId, it.quantidade, it.quantidade * it.valorUnitario, t);
  }
  for (const m of movimentacoes) {
    if (!ehVendaSemNota(m) || !m.produtoId) continue;
    somar(m.produtoId, m.item, m.variacaoId, m.quantidade, m.valor ?? 0, new Date(m.data).getTime());
  }

  const ordenados = [...acc.entries()]
    .map(([id, a]) => ({ id, a, p: porId.get(id) }))
    .sort((x, y) => y.a.receita - x.a.receita);

  const totalReceita = ordenados.reduce((s, o) => s + o.a.receita, 0);
  const totalUnidades = ordenados.reduce((s, o) => s + o.a.unidades, 0);

  let acumulado = 0;
  let totalLucro = 0;
  const linhas: LinhaABC[] = ordenados.map(({ id, a, p }) => {
    const pctReceita = totalReceita > 0 ? (a.receita / totalReceita) * 100 : 0;
    const anterior = acumulado;
    acumulado += pctReceita;
    // O produto que "atravessa" o 80% ainda é A (senão um campeão isolado viraria B).
    const classe: ClasseABC = anterior < 80 ? "A" : anterior < 95 ? "B" : "C";

    const lucro = a.receita - (p?.precoCusto ?? 0) * a.unidades;
    totalLucro += lucro;

    const arquivado = Boolean(p?.arquivado);
    const estoque = p && !arquivado ? p.quantidade : 0;
    const vendaPorDia = a.unidades / dias;
    const coberturaDias = vendaPorDia > 0 ? estoque / vendaPorDia : null;

    const variacoes: VariacaoGiro[] = (p?.variacoes ?? []).map((v) => {
      const unidades = a.porVariacao.get(v.id) ?? 0;
      const estoqueVar = arquivado ? null : v.quantidade;
      const ritmo = unidades / dias;
      const cobertura = ritmo > 0 && estoqueVar !== null ? estoqueVar / ritmo : null;
      return {
        id: v.id,
        rotulo: rotuloVariacao(v) || "Única",
        unidades,
        estoque: estoqueVar,
        coberturaDias: cobertura,
        repor: cobertura !== null && cobertura <= COBERTURA_REPOR_DIAS,
      };
    });
    const semVariacao = a.porVariacao.get("") ?? 0;
    if (semVariacao > 0) {
      variacoes.push({ id: `${id}-sem-variacao`, rotulo: "Vendas antigas (sem variação)", unidades: semVariacao, estoque: null, coberturaDias: null, repor: false });
    }
    variacoes.sort((x, y) => y.unidades - x.unidades);

    let situacao: SituacaoGiro = "saudavel";
    if (arquivado) situacao = "arquivado";
    else if (estoque <= 0) situacao = "esgotado";
    else if (coberturaDias !== null && coberturaDias <= COBERTURA_REPOR_DIAS) situacao = "repor";
    else if (variacoes.some((x) => x.repor)) situacao = "repor"; // o total sobra, mas um tamanho/cor está acabando
    else if (coberturaDias !== null && coberturaDias > COBERTURA_EXCESSO_DIAS) situacao = "excesso";

    // Sugestão de compra: soma, por variação que vende, do que falta para cobrir COBERTURA_ALVO_DIAS de venda.
    let sugestaoCompra = 0;
    if (situacao === "esgotado" || situacao === "repor") {
      const porVariacaoNecessidade = variacoes
        .filter((x) => x.estoque !== null && x.unidades > 0)
        .reduce((s2, x) => s2 + Math.max(0, Math.ceil((x.unidades / dias) * COBERTURA_ALVO_DIAS - (x.estoque ?? 0))), 0);
      sugestaoCompra = porVariacaoNecessidade > 0 ? porVariacaoNecessidade : Math.max(0, Math.ceil(vendaPorDia * COBERTURA_ALVO_DIAS - estoque));
    }

    return {
      produtoId: id,
      nome: p?.nome ?? a.nome,
      sku: p?.sku ?? "",
      classe,
      receita: a.receita,
      unidades: a.unidades,
      lucro,
      pctReceita,
      pctAcumulado: Math.min(100, acumulado),
      estoque,
      vendaPorDia,
      coberturaDias,
      situacao,
      sugestaoCompra,
      variacoes,
    };
  });

  const classes: ResultadoABC["classes"] = { A: { produtos: 0, receita: 0, pctReceita: 0 }, B: { produtos: 0, receita: 0, pctReceita: 0 }, C: { produtos: 0, receita: 0, pctReceita: 0 } };
  for (const l of linhas) {
    classes[l.classe].produtos += 1;
    classes[l.classe].receita += l.receita;
  }
  for (const c of ["A", "B", "C"] as const) classes[c].pctReceita = totalReceita > 0 ? (classes[c].receita / totalReceita) * 100 : 0;

  // Produtos ativos com estoque que não venderam nada no período.
  const parados: ProdutoParado[] = produtos
    .filter((p) => p.quantidade > 0 && !acc.has(p.id))
    .map((p) => {
      const ultima = ultimaVenda.get(p.id);
      return {
        produtoId: p.id,
        nome: p.nome,
        sku: p.sku,
        estoque: p.quantidade,
        capitalParado: p.quantidade * (p.precoCusto || 0),
        diasSemVender: ultima ? Math.floor((agora.getTime() - ultima) / DIA) : null,
      };
    })
    .sort((a, b) => b.capitalParado - a.capitalParado);

  return {
    dias,
    totalReceita,
    totalUnidades,
    totalLucro,
    linhas,
    classes,
    parados,
    resumo: {
      aRepor: linhas.filter((l) => l.situacao === "esgotado" || l.situacao === "repor").length,
      excesso: linhas.filter((l) => l.situacao === "excesso").length,
      parados: parados.length,
      capitalParado: parados.reduce((s, p) => s + p.capitalParado, 0),
    },
  };
}