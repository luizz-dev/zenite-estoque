// Destino: src/app/api/auth/aceitar-termos/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { obterUsuarioIdDaSessao } from "@/lib/auth/auth";
import { VERSAO_TERMOS } from "@/lib/legal/termos";

// POST /api/auth/aceitar-termos — registra o aceite dos Termos e da Política (versão atual).
// ignorarAssinatura: quem está com a assinatura cancelada também precisa conseguir aceitar.
export async function POST() {
  const usuarioId = await obterUsuarioIdDaSessao({ ignorarAssinatura: true });
  if (!usuarioId) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  await prisma.usuario.update({ where: { id: usuarioId }, data: { aceiteTermosEm: new Date(), versaoTermos: VERSAO_TERMOS } });
  return NextResponse.json({ ok: true });
}