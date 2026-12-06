// Destino: src/app/api/contas/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { obterUsuarioIdDaSessao } from "@/lib/auth";

const ANTECEDENCIA_PADRAO = 7;
const ANTECEDENCIA_MAXIMA = 60;

// Dias de antecedência do aviso: inteiro de 0 (só no dia) a 60. Vazio/inválido → padrão (7).
function antecedenciaValida(valor: unknown): number {
  if (valor === undefined || valor === null || valor === "") return ANTECEDENCIA_PADRAO;
  const n = Number(valor);
  return Number.isInteger(n) && n >= 0 && n <= ANTECEDENCIA_MAXIMA ? n : ANTECEDENCIA_PADRAO;
}

interface Params { params: Promise<{ id: string }> }

export async function PUT(req: NextRequest, { params }: Params) {
  const usuarioId = await obterUsuarioIdDaSessao();
  if (!usuarioId) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const { id } = await params;
  const dados = await req.json();

  const resultado = await prisma.contaFixa.updateMany({
    where: { id, usuarioId },
    data: {
      nome: dados.nome,
      valor: Number(dados.valor),
      categoria: dados.categoria,
      diaVencimento: Number(dados.diaVencimento),
      tipo: dados.tipo === "eventual" ? "eventual" : "fixa",
      avisoAntecedenciaDias: antecedenciaValida(dados.avisoAntecedenciaDias),
    },
  });
  if (resultado.count === 0) return NextResponse.json({ erro: "Conta não encontrada." }, { status: 404 });

  const conta = await prisma.contaFixa.findUnique({ where: { id } });
  return NextResponse.json(conta);
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const usuarioId = await obterUsuarioIdDaSessao();
  if (!usuarioId) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const { id } = await params;
  const resultado = await prisma.contaFixa.deleteMany({ where: { id, usuarioId } });
  if (resultado.count === 0) return NextResponse.json({ erro: "Conta não encontrada." }, { status: 404 });
  return NextResponse.json({ ok: true });
}