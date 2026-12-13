// Destino: src/app/api/notas/[id]/cancelar/route.ts
import { NextRequest, NextResponse } from "next/server";
import { obterUsuarioIdDaSessao } from "@/lib/auth/auth";
import { cancelarNota } from "@/lib/notas/eventos";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const usuarioId = await obterUsuarioIdDaSessao();
  if (!usuarioId) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const { id } = await params;
  const corpo = await req.json().catch(() => ({}));
  try {
    const r = await cancelarNota(usuarioId, id, typeof corpo.justificativa === "string" ? corpo.justificativa : "");
    if (!r) return NextResponse.json({ erro: "Nota não encontrada." }, { status: 404 });
    return NextResponse.json(r.ok ? { ok: true, mensagem: r.mensagem } : { erro: r.mensagem }, { status: r.ok ? 200 : 400 });
  } catch (e) {
    console.error("Erro no evento da nota:", e);
    return NextResponse.json({ erro: "Não foi possível concluir agora. Tente novamente." }, { status: 500 });
  }
}