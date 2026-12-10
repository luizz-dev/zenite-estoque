// Destino: src/lib/email/tokens.ts
// Tokens de uso único para "confirmar e-mail" e "redefinir senha".
// O token completo só existe no link do e-mail; no banco fica apenas o HASH (SHA-256),
// então um vazamento do banco não permite usar os links.
import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/db";

export type TipoToken = "verificacao" | "redefinicao";

const VALIDADE_MS: Record<TipoToken, number> = {
  verificacao: 24 * 60 * 60 * 1000, // 24 horas
  redefinicao: 60 * 60 * 1000, // 1 hora
};
const LIMITE_POR_HORA = 5; // pedidos de e-mail por usuário e tipo

const hash = (t: string) => createHash("sha256").update(t).digest("hex");

/** Cria um token novo. Devolve null se o usuário já pediu e-mails demais na última hora. */
export async function criarToken(usuarioId: string, tipo: TipoToken): Promise<string | null> {
  const recentes = await prisma.tokenEmail.count({
    where: { usuarioId, tipo, criadoEm: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
  });
  if (recentes >= LIMITE_POR_HORA) return null;

  // Só o link mais recente vale: os anteriores ainda pendentes são invalidados.
  await prisma.tokenEmail.updateMany({ where: { usuarioId, tipo, usadoEm: null }, data: { usadoEm: new Date() } });

  const token = randomBytes(32).toString("hex");
  await prisma.tokenEmail.create({
    data: { usuarioId, tipo, tokenHash: hash(token), expiraEm: new Date(Date.now() + VALIDADE_MS[tipo]) },
  });
  return token;
}

/** Consome o token (uso único). Devolve o id do usuário, ou null se inválido/expirado/já usado. */
export async function consumirToken(token: string, tipo: TipoToken): Promise<string | null> {
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return null;
  const registro = await prisma.tokenEmail.findUnique({ where: { tokenHash: hash(token) } });
  if (!registro || registro.tipo !== tipo || registro.usadoEm || registro.expiraEm < new Date()) return null;

  // updateMany com usadoEm:null garante que dois cliques simultâneos não usem o mesmo token.
  const r = await prisma.tokenEmail.updateMany({ where: { id: registro.id, usadoEm: null }, data: { usadoEm: new Date() } });
  return r.count === 1 ? registro.usuarioId : null;
}