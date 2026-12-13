// Destino: src/app/api/auth/verificar-email/enviar/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { obterUsuarioIdDaSessao } from "@/lib/auth/auth";
import { urlBase } from "@/lib/email/enviar";
import { enviarEmailVerificacao } from "@/lib/email/verificacao";

// POST /api/auth/verificar-email/enviar — (re)envia o link de confirmação ao usuário logado.
export async function POST(req: NextRequest) {
  const usuarioId = await obterUsuarioIdDaSessao({ ignorarAssinatura: true });
  if (!usuarioId) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const usuario = await prisma.usuario.findUnique({ where: { id: usuarioId }, select: { id: true, nome: true, email: true, emailVerificadoEm: true } });
  if (!usuario) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });
  if (usuario.emailVerificadoEm) return NextResponse.json({ ok: true, jaVerificado: true });

  const resultado = await enviarEmailVerificacao(urlBase(req), usuario);
  if (resultado === "limite") return NextResponse.json({ erro: "Você pediu e-mails demais. Aguarde cerca de 1 hora e tente de novo." }, { status: 429 });
  // Em desenvolvimento o link também aparece no terminal, então não tratamos como erro.
  if (resultado === "falha" && process.env.NODE_ENV === "production") {
    return NextResponse.json({ erro: "Não foi possível enviar o e-mail agora. Tente novamente em instantes." }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}