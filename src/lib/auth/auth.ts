// ============================================================================
// AUTENTICAÇÃO
// ----------------------------------------------------------------------------
// A sessão é um cookie httpOnly com um TOKEN ASSINADO (HMAC) — ver sessao-token.ts.
// O cookie não guarda mais só o id do usuário: sem o SESSION_SECRET (que fica só no
// servidor) ninguém consegue forjar a sessão de outra pessoa.
// ============================================================================
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { assinarSessao, verificarSessao } from "@/lib/auth/sessao-token";

export const COOKIE_NAME = "zenite_session";
const DURACAO_SESSAO_SEG = 60 * 60 * 24 * 30; // 30 dias

export async function hashSenha(senha: string): Promise<string> {
  return bcrypt.hash(senha, 10);
}

export async function verificarSenha(senha: string, hash: string): Promise<boolean> {
  return bcrypt.compare(senha, hash);
}

export async function criarSessao(usuarioId: string) {
  const store = await cookies();
  const token = await assinarSessao(usuarioId, DURACAO_SESSAO_SEG);
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DURACAO_SESSAO_SEG,
  });
}

// Devolve o id do usuário logado — ou null se não há sessão OU se a assinatura não
// está ativa (cancelada). Assim TODA rota da API que usa esta função já recusa quem
// cancelou, sem precisar repetir a checagem em cada uma.
// Só passe { ignorarAssinatura: true } onde o usuário cancelado PRECISA acessar:
// a tela de assinatura (pagar de novo), /api/auth/me e o layout que decide o bloqueio.
export async function obterUsuarioIdDaSessao(opcoes: { ignorarAssinatura?: boolean } = {}): Promise<string | null> {
  const store = await cookies();
  // Só vale cookie com assinatura autêntica e dentro da validade (cookie antigo/forjado → null).
  const usuarioId = await verificarSessao(store.get(COOKIE_NAME)?.value);
  if (!usuarioId || opcoes.ignorarAssinatura) return usuarioId;

  const assinatura = await prisma.assinatura.findUnique({ where: { usuarioId }, select: { status: true } });
  return assinatura?.status === "ativa" ? usuarioId : null;
}

export async function destruirSessao() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}