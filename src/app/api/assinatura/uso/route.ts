// Destino: src/app/api/assinatura/uso/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { obterUsuarioIdDaSessao } from "@/lib/auth/auth";
import { obterUso } from "@/lib/planos/limites";

export async function GET() {
  const usuarioId = await obterUsuarioIdDaSessao();
  if (!usuarioId) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });
  const uso = await obterUso(prisma, usuarioId);
  return NextResponse.json(uso, { headers: { "Cache-Control": "no-store" } });
}