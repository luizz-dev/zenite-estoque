// Destino: src/app/api/contas/route.ts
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

export async function GET() {
  const usuarioId = await obterUsuarioIdDaSessao();
  if (!usuarioId) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const contas = await prisma.contaFixa.findMany({ where: { usuarioId }, orderBy: { diaVencimento: "asc" } });
  return NextResponse.json(contas);
}

export async function POST(req: NextRequest) {
  const usuarioId = await obterUsuarioIdDaSessao();
  if (!usuarioId) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const dados = await req.json();
  if (!dados.nome?.trim() || !dados.valor) {
    return NextResponse.json({ erro: "Nome e valor são obrigatórios." }, { status: 400 });
  }

  const conta = await prisma.contaFixa.create({
    data: {
      usuarioId,
      nome: dados.nome,
      valor: Number(dados.valor) || 0,
      categoria: dados.categoria || "Outros",
      diaVencimento: Number(dados.diaVencimento) || 10,
      tipo: dados.tipo === "eventual" ? "eventual" : "fixa",
      avisoAntecedenciaDias: antecedenciaValida(dados.avisoAntecedenciaDias),
    },
  });

  return NextResponse.json(conta, { status: 201 });
}