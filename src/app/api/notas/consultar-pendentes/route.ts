// Destino: src/app/api/notas/consultar-pendentes/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { obterUsuarioIdDaSessao } from "@/lib/auth/auth";
import { consultarNota } from "@/lib/notas/consulta";

// POST /api/notas/consultar-pendentes — consulta as notas pendentes do usuário (rotina automática do app).
// Limita a 5 notas por chamada (as mais antigas primeiro) e respeita 1 consulta por minuto por nota.
export async function POST() {
  const usuarioId = await obterUsuarioIdDaSessao();
  if (!usuarioId) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  try {
    const pendentes = await prisma.notaFiscal.findMany({
      where: { usuarioId, statusFiscal: "pendente", chaveAcesso: { not: null } },
      orderBy: { emitidaEm: "asc" },
      take: 5,
      select: { id: true },
    });

    let atualizadas = 0;
    for (const { id } of pendentes) {
      const r = await consultarNota(usuarioId, id, { intervaloMinimoMs: 60_000 });
      if (r && (r.resultado === "autorizada" || r.resultado === "rejeitada" || r.resultado === "cancelada")) atualizadas++;
    }
    return NextResponse.json({ pendentes: pendentes.length, atualizadas });
  } catch (e) {
    console.error("Erro ao consultar notas pendentes:", e);
    return NextResponse.json({ erro: "Não foi possível consultar agora." }, { status: 500 });
  }
}