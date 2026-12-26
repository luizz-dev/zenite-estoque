// Destino: src/lib/planos/limites.ts
// Limites por plano (Zênite Lite x Zênite). Tudo é conferido no SERVIDOR.
import type { Prisma } from "@prisma/client";
import { infoPlano } from "@/lib/constants";

export type Ambiente = "teste" | "real";
export type TierPlano = "lite" | "zenite";

export const LIMITES: Record<TierPlano, { produtos: number; notasReais: number; notasTeste: number }> = {
  lite: { produtos: 50, notasReais: 1, notasTeste: 20 },
  zenite: { produtos: 500, notasReais: 100, notasTeste: 100 },
};

// Rejeitada não gasta cota (a pessoa corrige e emite de novo). Pendente conta, porque a SEFAZ pode
// autorizar depois. Cancelada conta: ela foi autorizada antes de ser cancelada.
const STATUS_QUE_CONSOMEM = ["autorizada", "pendente", "cancelada"];

type Db = Prisma.TransactionClient;

export type Metrica = { usado: number; limite: number };
export type UsoPlano = {
  plano: string;
  nomePlano: string;
  tier: TierPlano;
  produtos: Metrica;
  notasReais: Metrica;
  notasTeste: Metrica;
  renovaEm: string; // ISO: dia 1º do próximo mês, 00:00 em Brasília
};

// Hoje todas as notas são de teste. Quando existir emissão real (produção), defina
// NFE_AMBIENTE=producao no servidor e as notas passam a gastar a cota de notas reais.
export function ambienteDaEmissao(): Ambiente {
  return process.env.NFE_AMBIENTE === "producao" ? "real" : "teste";
}

// Mês do calendário no horário de Brasília (UTC-3, sem horário de verão).
export function janelaDoMes(agora = new Date()) {
  const br = new Date(agora.getTime() - 3 * 60 * 60 * 1000);
  const ano = br.getUTCFullYear();
  const mes = br.getUTCMonth();
  return { inicio: new Date(Date.UTC(ano, mes, 1, 3)), fim: new Date(Date.UTC(ano, mes + 1, 1, 3)) };
}

const dataBR = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

export async function obterUso(db: Db, usuarioId: string): Promise<UsoPlano> {
  const { inicio, fim } = janelaDoMes();
  const assinatura = await db.assinatura.findUnique({ where: { usuarioId }, select: { plano: true } });
  const info = infoPlano(assinatura?.plano);
  const limites = LIMITES[info.tier];

  const noMes = { usuarioId, statusFiscal: { in: STATUS_QUE_CONSOMEM }, emitidaEm: { gte: inicio, lt: fim } };
  const produtos = await db.produto.count({ where: { usuarioId, arquivado: false } });
  const reais = await db.notaFiscal.count({ where: { ...noMes, ambiente: "real" } });
  const testes = await db.notaFiscal.count({ where: { ...noMes, ambiente: "teste" } });

  return {
    plano: info.v,
    nomePlano: info.nome,
    tier: info.tier,
    produtos: { usado: produtos, limite: limites.produtos },
    notasReais: { usado: reais, limite: limites.notasReais },
    notasTeste: { usado: testes, limite: limites.notasTeste },
    renovaEm: fim.toISOString(),
  };
}

function sugestaoUpgrade(tier: TierPlano) {
  return tier === "lite"
    ? " Para ter mais, faça upgrade para o plano Zênite em Perfil › Assinatura."
    : " Para ter mais, fale com a gente sobre o plano Personalizado.";
}

// Devolve a mensagem de bloqueio, ou null se pode cadastrar mais um produto.
export async function verificarLimiteProduto(db: Db, usuarioId: string): Promise<string | null> {
  const uso = await obterUso(db, usuarioId);
  if (uso.produtos.usado < uso.produtos.limite) return null;
  return `Você atingiu o limite de ${uso.produtos.limite} produtos do plano ${uso.nomePlano}. Arquive ou exclua produtos que não usa mais.${sugestaoUpgrade(uso.tier)}`;
}

// Devolve a mensagem de bloqueio, ou null se pode emitir mais uma nota neste ambiente.
export async function verificarLimiteNota(db: Db, usuarioId: string, ambiente: Ambiente): Promise<string | null> {
  const uso = await obterUso(db, usuarioId);
  const metrica = ambiente === "real" ? uso.notasReais : uso.notasTeste;
  if (metrica.usado < metrica.limite) return null;
  const rotulo = ambiente === "real" ? "NF-e reais" : "NF-e de teste";
  return `Você usou ${metrica.usado} de ${metrica.limite} ${rotulo} deste mês no plano ${uso.nomePlano}. A cota renova em ${dataBR(new Date(uso.renovaEm))}.${sugestaoUpgrade(uso.tier)}`;
}

// Cria um aviso em Alertas ao passar de 80% (e outro ao atingir 100%) de cada limite.
// Não repete: produtos avisa no máximo 1x a cada 30 dias; notas, 1x por mês.
export async function avisarUsoPlano(db: Db, usuarioId: string): Promise<void> {
  const uso = await obterUso(db, usuarioId);
  const { inicio } = janelaDoMes();
  const trintaDias = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const itens = [
    { rotulo: "produtos", m: uso.produtos, desde: trintaDias },
    { rotulo: "NF-e reais do mês", m: uso.notasReais, desde: inicio },
    { rotulo: "NF-e de teste do mês", m: uso.notasTeste, desde: inicio },
  ];

  for (const it of itens) {
    const { usado, limite } = it.m;
    if (usado / limite < 0.8) continue;
    const atingiu = usado >= limite;
    const titulo = atingiu ? `Limite de ${it.rotulo} atingido` : `Você já usou 80% do limite de ${it.rotulo}`;
    const jaAvisou = await db.notificacao.findFirst({ where: { usuarioId, titulo, criadoEm: { gte: it.desde } }, select: { id: true } });
    if (jaAvisou) continue;
    await db.notificacao.create({
      data: {
        usuarioId,
        tipo: "sistema",
        titulo,
        descricao: `Plano ${uso.nomePlano}: ${usado} de ${limite} ${it.rotulo}.${sugestaoUpgrade(uso.tier)}`,
        prioridade: atingiu ? "alta" : "media",
      },
    });
  }
}
// Ao entrar num plano com limite menor (ex.: Zênite -> Lite), arquiva os produtos de MENOR movimentação
// que passarem do limite. Nada é apagado: o usuário pode desarquivar quando houver espaço.
// Devolve os nomes dos produtos arquivados (lista vazia = não precisou arquivar nada).
export async function aplicarLimiteDeProdutos(db: Db, usuarioId: string): Promise<string[]> {
  const assinatura = await db.assinatura.findUnique({ where: { usuarioId }, select: { plano: true } });
  const info = infoPlano(assinatura?.plano);
  const limite = LIMITES[info.tier].produtos;

  const ativos = await db.produto.findMany({
    where: { usuarioId, arquivado: false },
    select: { id: true, nome: true, atualizadoEm: true, _count: { select: { movimentacoes: true, itensNota: true } } },
  });
  const excedente = ativos.length - limite;
  if (excedente <= 0) return [];

  const aArquivar = ativos
    .map((p) => ({ ...p, movimento: p._count.movimentacoes + p._count.itensNota }))
    .sort((a, b) => a.movimento - b.movimento || a.atualizadoEm.getTime() - b.atualizadoEm.getTime())
    .slice(0, excedente);

  await db.produto.updateMany({ where: { id: { in: aArquivar.map((p) => p.id) }, usuarioId }, data: { arquivado: true } });

  const nomes = aArquivar.map((p) => p.nome);
  const amostra = nomes.slice(0, 5).join(", ") + (nomes.length > 5 ? ` e mais ${nomes.length - 5}` : "");
  await db.notificacao.create({
    data: {
      usuarioId,
      tipo: "sistema",
      prioridade: "alta",
      titulo: "Produtos arquivados pela mudança de plano",
      descricao: `O plano ${info.nome} permite até ${limite} produtos ativos. Para ficar dentro do limite, arquivamos ${nomes.length} produto(s) com menos movimentação: ${amostra}. Nada foi apagado: você pode desarquivá-los em Estoque quando houver espaço ou ao voltar para o plano Zênite.`,
    },
  });

  return nomes;
}