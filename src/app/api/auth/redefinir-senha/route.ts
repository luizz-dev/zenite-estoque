// Destino: src/app/api/auth/redefinir-senha/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashSenha } from "@/lib/auth";
import { consumirToken } from "@/lib/email/tokens";

// POST /api/auth/redefinir-senha   Body: { token, senha }
export async function POST(req: NextRequest) {
  let token = "", senha = "";
  try {
    const corpo = await req.json();
    token = typeof corpo.token === "string" ? corpo.token : "";
    senha = typeof corpo.senha === "string" ? corpo.senha : "";
  } catch {
    return NextResponse.json({ erro: "Requisição inválida." }, { status: 400 });
  }

  // Valida a senha ANTES de gastar o token (se estiver fraca, o link continua valendo).
  if (senha.length < 8) return NextResponse.json({ erro: "A senha precisa ter pelo menos 8 caracteres." }, { status: 400 });
  if (Buffer.byteLength(senha, "utf8") > 72) return NextResponse.json({ erro: "A senha é longa demais (máximo de 72 caracteres)." }, { status: 400 });

  try {
    const usuarioId = await consumirToken(token, "redefinicao");
    if (!usuarioId) return NextResponse.json({ erro: "Link inválido ou expirado. Peça um novo link." }, { status: 400 });

    await prisma.usuario.update({ where: { id: usuarioId }, data: { senhaHash: await hashSenha(senha) } });
    // Quem recebeu o link no e-mail provou que ele é seu: já conta como e-mail confirmado.
    await prisma.usuario.updateMany({ where: { id: usuarioId, emailVerificadoEm: null }, data: { emailVerificadoEm: new Date() } });

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("Erro em redefinir-senha:", e);
    return NextResponse.json({ erro: "Não foi possível redefinir agora. Tente novamente." }, { status: 503 });
  }
}