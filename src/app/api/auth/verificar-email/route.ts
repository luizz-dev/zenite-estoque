// Destino: src/app/api/auth/verificar-email/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { consumirToken } from "@/lib/email/tokens";

// POST /api/auth/verificar-email   Body: { token }
// (POST, e não GET, para que programas que "pré-abrem" links de e-mail não gastem o token.)
export async function POST(req: NextRequest) {
  let token = "";
  try {
    const corpo = await req.json();
    token = typeof corpo.token === "string" ? corpo.token : "";
  } catch {
    return NextResponse.json({ erro: "Requisição inválida." }, { status: 400 });
  }

  try {
    const usuarioId = await consumirToken(token, "verificacao");
    if (!usuarioId) return NextResponse.json({ erro: "Link inválido, expirado ou já utilizado." }, { status: 400 });
    await prisma.usuario.updateMany({ where: { id: usuarioId, emailVerificadoEm: null }, data: { emailVerificadoEm: new Date() } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("Erro em verificar-email:", e);
    return NextResponse.json({ erro: "Não foi possível confirmar agora. Tente novamente." }, { status: 503 });
  }
}