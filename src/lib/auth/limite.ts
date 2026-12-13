// Destino: src/lib/limite.ts
// Limite de tentativas (anti força-bruta / anti-abuso), guardado no banco: funciona em qualquer
// hospedagem e sobrevive a reinício do servidor. Só roda no servidor.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export type Regra = {
  /** Quantas tentativas dentro da janela até bloquear. */
  max: number;
  /** Janela de contagem, em ms. */
  janelaMs: number;
  /** Quanto tempo fica bloqueado, em ms (use o mesmo valor da janela). */
  bloqueioMs: number;
};

const MIN = 60 * 1000;
const HORA = 60 * MIN;

export const REGRAS = {
  loginEmail: { max: 5, janelaMs: 5 * MIN, bloqueioMs: 5 * MIN } satisfies Regra,
  loginIp: { max: 20, janelaMs: 5 * MIN, bloqueioMs: 5 * MIN } satisfies Regra,
  cadastroIp: { max: 10, janelaMs: HORA, bloqueioMs: HORA } satisfies Regra,
  esqueciIp: { max: 10, janelaMs: HORA, bloqueioMs: HORA } satisfies Regra,
  esqueciEmail: { max: 3, janelaMs: HORA, bloqueioMs: HORA } satisfies Regra,
  redefinirIp: { max: 10, janelaMs: 15 * MIN, bloqueioMs: 15 * MIN } satisfies Regra,
};

/** IP de quem chamou. Atrás de proxy/hospedagem vem nos cabeçalhos; sem eles, vira um balde único. */
export function ipDaRequisicao(req: Request): string {
  const real = req.headers.get("x-real-ip")?.trim();
  if (real) return real.slice(0, 64);
  const xff = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (xff || "desconhecido").slice(0, 64);
}

/** Segundos que ainda faltam para a chave sair do bloqueio (0 = livre). */
export async function segundosBloqueado(chave: string): Promise<number> {
  const l = await prisma.limiteTentativa.findUnique({ where: { chave }, select: { bloqueadoAte: true } });
  if (!l?.bloqueadoAte) return 0;
  const resto = l.bloqueadoAte.getTime() - Date.now();
  return resto > 0 ? Math.ceil(resto / 1000) : 0;
}

/**
 * Conta uma tentativa. Se com ela o limite foi atingido, bloqueia a chave.
 * Devolve os segundos de bloqueio (0 = ainda livre).
 */
export async function registrarTentativa(chave: string, regra: Regra): Promise<number> {
  const agora = new Date();
  // Incremento atômico no banco: tentativas simultâneas não "se perdem".
  let l = await prisma.limiteTentativa.upsert({
    where: { chave },
    create: { chave, contagem: 1, janelaInicio: agora },
    update: { contagem: { increment: 1 } },
  });

  const bloqueado = Boolean(l.bloqueadoAte && l.bloqueadoAte > agora);
  const janelaVencida = agora.getTime() - l.janelaInicio.getTime() > regra.janelaMs;
  const bloqueioAcabou = Boolean(l.bloqueadoAte && l.bloqueadoAte <= agora);
  if (!bloqueado && (janelaVencida || bloqueioAcabou)) {
    l = await prisma.limiteTentativa.update({ where: { chave }, data: { contagem: 1, janelaInicio: agora, bloqueadoAte: null } });
  }

  // Faxina ocasional de registros velhos (não precisa de tarefa agendada).
  if (Math.random() < 0.01) {
    const limite = new Date(Date.now() - 24 * HORA);
    prisma.limiteTentativa.deleteMany({ where: { atualizadoEm: { lt: limite }, OR: [{ bloqueadoAte: null }, { bloqueadoAte: { lt: agora } }] } }).catch(() => {});
  }

  if (l.bloqueadoAte && l.bloqueadoAte > agora) return Math.ceil((l.bloqueadoAte.getTime() - agora.getTime()) / 1000);
  if (l.contagem >= regra.max) {
    await prisma.limiteTentativa.update({ where: { chave }, data: { bloqueadoAte: new Date(agora.getTime() + regra.bloqueioMs) } });
    return Math.ceil(regra.bloqueioMs / 1000);
  }
  return 0;
}

/** Zera a contagem (ex.: login que deu certo). */
export async function limparTentativas(chave: string): Promise<void> {
  await prisma.limiteTentativa.deleteMany({ where: { chave } });
}

export function textoEspera(segundos: number): string {
  if (segundos <= 60) return "1 minuto";
  const min = Math.ceil(segundos / 60);
  if (min < 60) return `${min} minutos`;
  const h = Math.ceil(min / 60);
  return h === 1 ? "1 hora" : `${h} horas`;
}

/** Resposta padrão 429 (genérica: não revela se o e-mail existe). */
export function respostaBloqueada(segundos: number): NextResponse {
  return NextResponse.json(
    { erro: `Muitas tentativas. Tente de novo em ${textoEspera(segundos)}.` },
    { status: 429, headers: { "Retry-After": String(segundos) } }
  );
}