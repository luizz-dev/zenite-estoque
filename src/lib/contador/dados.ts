// Destino: src/lib/contador/dados.ts
// Consultas e utilidades da exportação para o contador.
import { prisma } from "@/lib/db";
import { MOTIVO_VENDA } from "@/lib/utils";

export const MESES_NOME = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

export type Periodo = { ano: number; mes: number; inicio: Date; fim: Date; rotulo: string; slug: string };

// mes: 1 a 12. Limites do mês no horário de Brasília (UTC-3, sem horário de verão).
export function lerPeriodo(sp: URLSearchParams): Periodo | null {
  const ano = Number(sp.get("ano"));
  const mes = Number(sp.get("mes"));
  if (!Number.isInteger(ano) || ano < 2000 || ano > 2100) return null;
  if (!Number.isInteger(mes) || mes < 1 || mes > 12) return null;
  return {
    ano,
    mes,
    inicio: new Date(Date.UTC(ano, mes - 1, 1, 3, 0, 0)),
    fim: new Date(Date.UTC(ano, mes, 1, 3, 0, 0)),
    rotulo: `${MESES_NOME[mes - 1]} de ${ano}`,
    slug: `${ano}-${String(mes).padStart(2, "0")}`,
  };
}

export function dataHora(d: Date | null | undefined): string {
  return d ? d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }).replace(", ", " ") : "";
}

export function dataCurta(d: Date | null | undefined): string {
  return d ? d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "";
}

const STATUS_COM_XML = ["autorizada", "cancelada"];

export async function contarResumo(usuarioId: string, p: Periodo) {
  const noMes = { usuarioId, emitidaEm: { gte: p.inicio, lt: p.fim } };
  const [xml, notas, autorizadas, canceladas, vendas] = await Promise.all([
    prisma.notaFiscal.count({ where: { ...noMes, statusFiscal: { in: STATUS_COM_XML }, xmlAutorizado: { not: null } } }),
    prisma.notaFiscal.count({ where: noMes }),
    prisma.notaFiscal.count({ where: { ...noMes, statusFiscal: "autorizada" } }),
    prisma.notaFiscal.count({ where: { ...noMes, statusFiscal: "cancelada" } }),
    prisma.movimentacao.count({ where: { usuarioId, tipo: "saida", motivo: MOTIVO_VENDA, data: { gte: p.inicio, lt: p.fim } } }),
  ]);
  return { xml, notas, autorizadas, canceladas, vendas };
}

// Notas do mês SEM o XML (leve): usado no CSV e no PDF.
export function notasDoMes(usuarioId: string, p: Periodo) {
  return prisma.notaFiscal.findMany({
    where: { usuarioId, emitidaEm: { gte: p.inicio, lt: p.fim } },
    select: {
      numero: true, emitidaEm: true, statusFiscal: true,
      destinatarioTipo: true, destinatarioDoc: true, destinatarioNome: true, destinatarioUf: true,
      formaPagamento: true, csosn: true, valorTotal: true, chaveAcesso: true, protocolo: true, motivoRejeicao: true,
      eventos: { where: { tipo: "cancelamento" }, select: { criadoEm: true } },
    },
    orderBy: { emitidaEm: "asc" },
  });
}

// XMLs autorizados do mês (inclui os das notas que foram canceladas depois).
export function xmlsDoMes(usuarioId: string, p: Periodo) {
  return prisma.notaFiscal.findMany({
    where: {
      usuarioId,
      emitidaEm: { gte: p.inicio, lt: p.fim },
      statusFiscal: { in: STATUS_COM_XML },
      xmlAutorizado: { not: null },
    },
    select: { numero: true, chaveAcesso: true, statusFiscal: true, xmlAutorizado: true },
    orderBy: { numero: "asc" },
  });
}

export function vendasDoMes(usuarioId: string, p: Periodo) {
  return prisma.movimentacao.findMany({
    where: { usuarioId, tipo: "saida", motivo: MOTIVO_VENDA, data: { gte: p.inicio, lt: p.fim } },
    select: { data: true, item: true, quantidade: true, valor: true, formaPagamento: true, nota: { select: { numero: true } } },
    orderBy: { data: "asc" },
  });
}

// Estoque ATUAL (não existe histórico mensal de estoque no sistema).
export function estoqueAtual(usuarioId: string) {
  return prisma.produto.findMany({
    where: { usuarioId, arquivado: false },
    select: {
      nome: true, sku: true, categoria: true, precoCusto: true, precoVenda: true,
      variacoes: { select: { tamanho: true, cor: true, quantidade: true }, orderBy: [{ tamanho: "asc" }, { cor: "asc" }] },
    },
    orderBy: { nome: "asc" },
  });
}

export function contasDoMes(usuarioId: string, p: Periodo) {
  return prisma.contaFixa.findMany({
    where: {
      usuarioId,
      OR: [{ tipo: "fixa" }, { tipo: "eventual", dataEventual: { gte: p.inicio, lt: p.fim } }],
    },
    select: { nome: true, tipo: true, categoria: true, valor: true },
    orderBy: { nome: "asc" },
  });
}

export function empresaDoUsuario(usuarioId: string) {
  return prisma.empresa.findUnique({ where: { usuarioId }, select: { razaoSocial: true, cnpj: true } });
}