// Destino: src/app/api/notas/[id]/consultar/route.ts
import { NextRequest, NextResponse } from "next/server";
import { obterUsuarioIdDaSessao } from "@/lib/auth/auth";
import { consultarNota } from "@/lib/notas/consulta";

// POST /api/notas/:id/consultar — consulta a situação de UMA nota pendente (botão manual).
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const usuarioId = await obterUsuarioIdDaSessao();
  if (!usuarioId) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const { id } = await params;
  try {
    const r = await consultarNota(usuarioId, id, { intervaloMinimoMs: 10_000 });
    if (!r) return NextResponse.json({ erro: "Nota não encontrada." }, { status: 404 });
    return NextResponse.json(r);
  } catch (e) {
    console.error("Erro ao consultar nota:", e);
    return NextResponse.json({ erro: "Não foi possível consultar a nota agora." }, { status: 500 });
  }
}