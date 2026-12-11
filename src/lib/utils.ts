import { FORMAS_PAGAMENTO } from "./constants";
import type { Produto, StatusEstoque, NotaFiscal, ContaFixa, Movimentacao } from "./types";

/** Formata um número como moeda brasileira (R$). */
export const brl = (v: number): string =>
  Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Margem bruta percentual entre custo e preço de venda. */
export const pctMargem = (custo: number, preco: number): string =>
  custo > 0 && preco > 0 ? (((preco - custo) / custo) * 100).toFixed(1) : "0.0";

/** Variação percentual entre dois valores (ex.: faturamento mês vs. mês anterior). */
export const pctVariacao = (atual: number, anterior: number): string =>
  anterior > 0 ? (((atual - anterior) / anterior) * 100).toFixed(1).replace(".", ",") : "0,0";

/** Variação percentual como NÚMERO (para comparar sinais; pctVariacao devolve texto formatado). */
export const variacaoNumerica = (atual: number, anterior: number): number =>
  anterior > 0 ? ((atual - anterior) / anterior) * 100 : 0;

/** Motivo da baixa que conta como venda (e entra no faturamento). */
export const MOTIVO_VENDA = "Venda";

/** Baixa de estoque com motivo "Venda" que ainda NÃO tem NF-e emitida. */
export const ehVendaSemNota = (m: Movimentacao): boolean =>
  m.tipo === "saida" && m.motivo === MOTIVO_VENDA && !m.notaId;

/** Classifica o status do estoque de um produto a partir da quantidade. */
export const getStatusEstoque = (qtd: number): StatusEstoque =>
  qtd === 0 ? "esgotado" : qtd <= 3 ? "critico" : qtd <= 8 ? "alerta" : "ativo";

/**
 * Define o CFOP (5102 = venda interna / 6102 = venda interestadual) a partir
 * da UF do destinatário comparada à UF da empresa emitente.
 */
export const getCfop = (ufDestino: string, ufEmpresa: string): string =>
  ufDestino === ufEmpresa ? "5102" : "6102";

/** Próximo número de NF-e, a partir do maior número já emitido. */
export const proximoNumeroNota = (numerosExistentes: number[]): number =>
  (numerosExistentes.length ? Math.max(...numerosExistentes) : 229) + 1;

/**
 * Status de UMA quantidade em relação ao mínimo do produto:
 * 0 = esgotado; acima do mínimo = ativo; até ~40% do mínimo (no mínimo 1 un.) = crítico; entre os dois = alerta.
 */
export const statusPorMinimo = (qtd: number, minimo: number): StatusEstoque => {
  if (qtd <= 0) return "esgotado";
  if (qtd > minimo) return "ativo";
  return qtd <= Math.max(1, Math.floor(minimo * 0.4)) ? "critico" : "alerta";
};

/** Status de uma variação (tamanho/cor), usando a quantidade mínima do produto. */
export const statusVariacao = (v: { quantidade: number }, p: { quantidadeMinima: number }): StatusEstoque =>
  statusPorMinimo(v.quantidade, p.quantidadeMinima);

const GRAVIDADE: Record<StatusEstoque, number> = { ativo: 0, alerta: 1, critico: 2, esgotado: 0 };

/**
 * Status do PRODUTO = o pior entre as suas variações com estoque. Só é "esgotado" se o total for 0.
 * Assim, um produto com total alto mas uma variação (ex.: M/Azul) acabando já aparece em alerta.
 */
export const statusProduto = (p: Produto): StatusEstoque => {
  if (p.quantidade <= 0) return "esgotado";
  const vars = p.variacoes?.length ? p.variacoes : [{ quantidade: p.quantidade }];
  return vars.reduce<StatusEstoque>((pior, v) => {
    if (v.quantidade <= 0) return pior; // variação zerada não conta como "pior"; fica de fora dos alertas de baixa
    const s = statusVariacao(v, p);
    return GRAVIDADE[s] > GRAVIDADE[pior] ? s : pior;
  }, "ativo");
};

export interface AlertaEstoqueVariacao {
  produto: Produto;
  variacao: { id: string; tamanho: string; cor: string; sku: string; quantidade: number };
  status: StatusEstoque;
}

/**
 * Variações com estoque baixo (acima de 0 e até a quantidade mínima do produto) — pior primeiro.
 * Produtos arquivados não entram. Usado nos alertas do Dashboard e nos contadores do Estoque.
 */
export const variacoesComEstoqueBaixo = (produtos: Produto[]): AlertaEstoqueVariacao[] => {
  const lista: AlertaEstoqueVariacao[] = [];
  for (const p of produtos) {
    if (p.arquivado) continue;
    const vars = p.variacoes?.length ? p.variacoes : [{ id: p.id, tamanho: "Único", cor: "Única", sku: p.sku, quantidade: p.quantidade }];
    for (const v of vars) {
      const status = statusVariacao(v, p);
      if (status === "alerta" || status === "critico") lista.push({ produto: p, variacao: v, status });
    }
  }
  return lista.sort((a, b) => a.variacao.quantidade - b.variacao.quantidade);
};

/** Produtos com estoque baixo (mas não esgotado): têm ao menos uma variação em alerta/crítico. */
export const produtosComEstoqueBaixo = (produtos: Produto[]): Produto[] => {
  const ids = new Set(variacoesComEstoqueBaixo(produtos).map((a) => a.produto.id));
  return produtos.filter((p) => ids.has(p.id));
};

/** Notas emitidas no mês/ano atual (usadas no Lucro do Mês e no gráfico de Ticket Médio). */
export const notasDoMesAtual = (notas: NotaFiscal[]): NotaFiscal[] => {
  const agora = new Date();
  return notas.filter((n) => {
    const d = new Date(n.emitidaEm);
    return d.getMonth() === agora.getMonth() && d.getFullYear() === agora.getFullYear() && n.statusFiscal !== "cancelada" && n.statusFiscal !== "rejeitada";
  });
};

/** Soma das contas do tipo "fixa" (todo mês). */
export const somaContasFixas = (contas: ContaFixa[]): number =>
  contas.filter((c) => c.tipo === "fixa").reduce((a, c) => a + c.valor, 0);

/** Data da conta eventual; contas antigas sem data usam o dia em que foram cadastradas. */
export const dataDaContaEventual = (c: ContaFixa): Date => new Date(c.dataEventual ?? c.criadoEm);

/** Contas eventuais cuja data cai no mês/ano atual. */
export const contasEventuaisDoMes = (contas: ContaFixa[]): ContaFixa[] => {
  const agora = new Date();
  return contas.filter((c) => {
    if (c.tipo !== "eventual") return false;
    const d = dataDaContaEventual(c);
    return d.getMonth() === agora.getMonth() && d.getFullYear() === agora.getFullYear();
  });
};

/** Soma das eventuais do mês atual. */
export const somaContasEventuaisDoMes = (contas: ContaFixa[]): number =>
  contasEventuaisDoMes(contas).reduce((a, c) => a + c.valor, 0);

/** Total de despesas do mês atual: todas as fixas + as eventuais datadas neste mês. */
export const somaContasDoMes = (contas: ContaFixa[]): number => somaContasFixas(contas) + somaContasEventuaisDoMes(contas);

/**
 * Lucro do mês = (preço de venda − preço de custo) de cada item vendido nas
 * notas do mês. Se `considerarContas` for true, subtrai também as despesas do mês:
 * contas fixas + contas eventuais com data neste mês.
 */
export const calcularLucroMes = (
  notas: NotaFiscal[],
  produtos: Produto[],
  contas: ContaFixa[],
  considerarContas: boolean,
  movimentacoes: Movimentacao[] = []
): { lucroBruto: number; totalContas: number; lucroLiquido: number } => {
  const mapaCusto = new Map(produtos.map((p) => [p.id, p.precoCusto]));
  let lucroBruto = 0;
  for (const nota of notasDoMesAtual(notas)) {
    for (const item of nota.itens) {
      const custo = mapaCusto.get(item.produtoId) ?? 0;
      lucroBruto += (item.valorUnitario - custo) * item.quantidade;
    }
  }
  // Vendas registradas na baixa que ainda não têm nota (valor − custo × qtd).
  const agora = new Date();
  for (const mov of movimentacoes) {
    if (!ehVendaSemNota(mov)) continue;
    const d = new Date(mov.data);
    if (d.getMonth() !== agora.getMonth() || d.getFullYear() !== agora.getFullYear()) continue;
    const custo = (mov.produtoId ? mapaCusto.get(mov.produtoId) : 0) ?? 0;
    lucroBruto += (mov.valor ?? 0) - custo * mov.quantidade;
  }
  const totalContas = somaContasDoMes(contas);
  return { lucroBruto, totalContas, lucroLiquido: lucroBruto - totalContas };
};

/** Ticket médio e total por forma de pagamento — alimenta o gráfico do Dashboard. */
export const ticketPorFormaPagamento = (notas: NotaFiscal[], movimentacoes: Movimentacao[] = []) => {
  const doMes = notasDoMesAtual(notas);
  const agora = new Date();
  // Vendas da baixa que ainda não têm nota (as com nota já entram pela própria NF-e).
  const vendasMes = movimentacoes.filter((m) => {
    if (!ehVendaSemNota(m) || !m.formaPagamento) return false;
    const d = new Date(m.data);
    return d.getMonth() === agora.getMonth() && d.getFullYear() === agora.getFullYear();
  });
  return FORMAS_PAGAMENTO.map((f) => {
    const valores = [
      ...doMes.filter((n) => n.formaPagamento === f.v).map((n) => n.valorTotal),
      ...vendasMes.filter((m) => m.formaPagamento === f.v).map((m) => m.valor ?? 0),
    ];
    const total = valores.reduce((a, v) => a + v, 0);
    const ticketMedio = valores.length ? total / valores.length : 0;
    return { forma: f.l, total, ticketMedio, qtd: valores.length };
  }).filter((r) => r.qtd > 0);
};

const MESES_ABREV = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

/**
 * Tendência dos últimos 12 meses: total de unidades que saíram do estoque
 * (baixas manuais + itens vendidos em notas autorizadas) vs. quantidade de
 * NF-e emitidas em cada mês.
 */
export const tendenciaOperacional = (notas: NotaFiscal[], movimentacoes: Movimentacao[]) => {
  const hoje = new Date();
  const meses: { chave: string; mes: string; saidas: number; nfe: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    meses.push({ chave: `${d.getFullYear()}-${d.getMonth()}`, mes: MESES_ABREV[d.getMonth()], saidas: 0, nfe: 0 });
  }
  const porChave = new Map(meses.map((m) => [m.chave, m]));

  for (const mov of movimentacoes) {
    if (mov.tipo !== "saida") continue;
    if (mov.notaId) continue; // venda já vinculada a uma NF-e: as unidades já entram pelos itens da nota
    const d = new Date(mov.data);
    const alvo = porChave.get(`${d.getFullYear()}-${d.getMonth()}`);
    if (alvo) alvo.saidas += mov.quantidade;
  }
  for (const nota of notas) {
    const d = new Date(nota.emitidaEm);
    const alvo = porChave.get(`${d.getFullYear()}-${d.getMonth()}`);
    if (!alvo) continue;
    alvo.nfe += 1;
    if (nota.statusFiscal === "autorizada") {
      alvo.saidas += nota.itens.reduce((a, it) => a + it.quantidade, 0);
    }
  }
  return meses.map(({ mes, saidas, nfe }) => ({ mes, saidas, nfe }));
};

/** Simula a análise da SEFAZ ao emitir uma NF-e (protótipo — não é integração real). */
export const simularStatusFiscal = (): { statusFiscal: "autorizada" | "rejeitada"; motivoRejeicao?: string } => {
  const falhou = Math.random() < 0.2; // ~1 em cada 5, como combinado
  if (!falhou) return { statusFiscal: "autorizada" };
  const motivos = [
    "Rejeição 539: duplicidade de NF-e (mesma chave de acesso já autorizada).",
    "Rejeição 226: CFOP incompatível com a natureza da operação.",
    "Rejeição 215: falha no schema do XML (campo obrigatório ausente).",
    "Rejeição 999: SEFAZ indisponível no momento do envio — reenvie em instantes.",
  ];
  return { statusFiscal: "rejeitada", motivoRejeicao: motivos[Math.floor(Math.random() * motivos.length)] };
};

// Opções de antecedência que o usuário pode escolher, por conta, para
// ser avisado do vencimento (usadas no cadastro de Contas Fixas).
export const OPCOES_ANTECEDENCIA = [
  { v: 1, l: "1 dia antes" },
  { v: 7, l: "1 semana antes" },
  { v: 14, l: "2 semanas antes" },
] as const;

export interface AlertaVencimento {
  id: string;
  contaId: string;
  titulo: string;
  descricao: string;
  diasRestantes: number;
}

/**
 * Verifica, para cada conta fixa, se a data de vencimento deste mês (ou do
 * próximo, se a deste mês já passou) cai dentro da janela de antecedência
 * escolhida pelo usuário — e monta um alerta pronto para exibir.
 */
export const alertasVencimentoContas = (contas: ContaFixa[]): AlertaVencimento[] => {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const alertas: AlertaVencimento[] = [];

  for (const conta of contas) {
    if (conta.tipo !== "fixa") continue; // só avisa de despesas recorrentes
    const antecedencia = conta.avisoAntecedenciaDias ?? 7;

    let vencimento = new Date(hoje.getFullYear(), hoje.getMonth(), conta.diaVencimento);
    if (vencimento < hoje) {
      vencimento = new Date(hoje.getFullYear(), hoje.getMonth() + 1, conta.diaVencimento);
    }

    const diasRestantes = Math.round((vencimento.getTime() - hoje.getTime()) / 86400000);
    if (diasRestantes >= 0 && diasRestantes <= antecedencia) {
      alertas.push({
        id: `vencimento-${conta.id}`,
        contaId: conta.id,
        titulo: `Conta próxima do vencimento: ${conta.nome}`,
        descricao: diasRestantes === 0
          ? `Vence hoje (dia ${conta.diaVencimento}) — ${brl(conta.valor)}.`
          : `Vence em ${diasRestantes} dia${diasRestantes > 1 ? "s" : ""} (dia ${conta.diaVencimento}) — ${brl(conta.valor)}.`,
        diasRestantes,
      });
    }
  }

  return alertas.sort((a, b) => a.diasRestantes - b.diasRestantes);
};