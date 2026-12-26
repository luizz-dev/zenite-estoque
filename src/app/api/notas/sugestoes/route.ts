// Destino: src/app/api/notas/sugestoes/route.ts
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { obterUsuarioIdDaSessao } from "@/lib/auth/auth";

// Sugestões para o autocomplete da pesquisa de notas: números de nota, clientes e produtos.
export async function GET(req: NextRequest) {
  const usuarioId = await obterUsuarioIdDaSessao();
  if (!usuarioId) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
  if (q.length < 2) return NextResponse.json({ notas: [], clientes: [], produtos: [] });

  // Número da nota: "12", "#12" ou "00012" sugere notas cujo número começa com esses dígitos.
  let notas: { numero: number; cliente: string }[] = [];
  if (/^#?\s*\d{1,9}$/.test(q)) {
    const n = Number(q.replace(/\D/g, ""));
    if (n > 0) {
      const linhas = await prisma.$queryRaw<{ numero: number; destinatarioNome: string }[]>(
        Prisma.sql`SELECT numero, "destinatarioNome" FROM notas_fiscais WHERE "usuarioId" = ${usuarioId} AND CAST(numero AS TEXT) LIKE ${String(n) + "%"} ORDER BY numero DESC LIMIT 5`
      );
      notas = linhas.map((l) => ({ numero: l.numero, cliente: l.destinatarioNome }));
    }
  }

  const [clientes, produtos] = await Promise.all([
    prisma.notaFiscal.findMany({
      where: { usuarioId, destinatarioNome: { contains: q, mode: "insensitive" } },
      select: { destinatarioNome: true },
      distinct: ["destinatarioNome"],
      orderBy: { destinatarioNome: "asc" },
      take: 5,
    }),
    prisma.itemNotaFiscal.findMany({
      where: { nota: { usuarioId }, nome: { contains: q, mode: "insensitive" } },
      select: { nome: true },
      distinct: ["nome"],
      orderBy: { nome: "asc" },
      take: 5,
    }),
  ]);

  return NextResponse.json({
    notas,
    clientes: clientes.map((c) => c.destinatarioNome),
    produtos: produtos.map((p) => p.nome),
  });
}