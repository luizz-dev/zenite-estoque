// Destino: src/app/api/produtos/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { obterUsuarioIdDaSessao } from "@/lib/auth/auth";
import { gerarSkuVariacao, validarVariacoes } from "@/lib/estoque/variacoes";
import { normalizarNcm, ncmValido, MSG_NCM_INVALIDO } from "@/lib/fiscal/ncm";
import { comVariacoesOrdenadas, garantirVariacoes } from "@/lib/estoque/estoque-server";
import { garantirAvisoDadosFiscais } from "@/lib/notificacoes/avisos";
import { verificarLimiteProduto, avisarUsoPlano } from "@/lib/planos/limites";

export async function GET() {
  const usuarioId = await obterUsuarioIdDaSessao();
  if (!usuarioId) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  // Produtos antigos (de antes das variações) ganham uma variação "Único / Única".
  await prisma.$transaction((tx) => garantirVariacoes(tx, usuarioId));

  const produtos = await prisma.produto.findMany({
    where: { usuarioId },
    include: { variacoes: true },
    orderBy: { nome: "asc" },
  });
  return NextResponse.json(produtos.map(comVariacoesOrdenadas));
}

export async function POST(req: NextRequest) {
  const usuarioId = await obterUsuarioIdDaSessao();
  if (!usuarioId) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  // Limite de produtos do plano (Lite: 50 | Zênite: 500)
  const limiteProduto = await verificarLimiteProduto(prisma, usuarioId);
  if (limiteProduto) return NextResponse.json({ erro: limiteProduto }, { status: 403 });

  const dados = await req.json();
  if (!dados.nome?.trim() || !dados.sku?.trim() || !dados.ncm?.trim()) {
    return NextResponse.json({ erro: "Nome, SKU e NCM são obrigatórios." }, { status: 400 });
  }

  if (!ncmValido(dados.ncm)) return NextResponse.json({ erro: MSG_NCM_INVALIDO }, { status: 400 });

  // Variações são obrigatórias: o estoque de cada tamanho/cor é controlado separadamente.
  const validacao = validarVariacoes(dados.variacoes);
  if ("erro" in validacao) return NextResponse.json({ erro: validacao.erro }, { status: 400 });
  const { variacoes } = validacao;
  const total = variacoes.reduce((a, v) => a + v.quantidade, 0);

  // Qtd. mínima = nível do alerta de estoque baixo; precisa ser menor que o estoque inicial.
  const quantidadeMinima = dados.quantidadeMinima === undefined || dados.quantidadeMinima === "" ? 8 : Number(dados.quantidadeMinima);
  if (!Number.isFinite(quantidadeMinima) || quantidadeMinima < 0) {
    return NextResponse.json({ erro: "Informe uma quantidade mínima válida." }, { status: 400 });
  }
  if (total > 0 && quantidadeMinima >= total) {
    return NextResponse.json({ erro: `A quantidade mínima (${quantidadeMinima}) precisa ser menor que o estoque total cadastrado (${total}).` }, { status: 400 });
  }

  // SKU único POR USUÁRIO (ver @@unique([usuarioId, sku]) no schema)
  const existente = await prisma.produto.findUnique({ where: { usuarioId_sku: { usuarioId, sku: dados.sku } } });
  if (existente) {
    return NextResponse.json({ erro: "Já existe um produto com esse SKU." }, { status: 409 });
  }

  try {
    const produto = await prisma.produto.create({
      data: {
        usuarioId,
        nome: dados.nome,
        sku: dados.sku,
        categoria: dados.categoria || "Outros",
        unidade: dados.unidade || "UN",
        quantidade: total,
        quantidadeMinima,
        precoCusto: Number(dados.precoCusto) || 0,
        precoVenda: Number(dados.precoVenda) || 0,
        fornecedor: dados.fornecedor || null,
        ncm: normalizarNcm(dados.ncm),
        descricao: dados.descricao || null,
        variacoes: {
          create: variacoes.map((v) => ({
            usuarioId,
            tamanho: v.tamanho,
            cor: v.cor,
            quantidade: v.quantidade,
            sku: gerarSkuVariacao(dados.sku, v),
          })),
        },
      },
      include: { variacoes: true },
    });

    await garantirAvisoDadosFiscais(usuarioId).catch(() => {});
    await avisarUsoPlano(prisma, usuarioId).catch(() => {});

    return NextResponse.json(comVariacoesOrdenadas(produto), { status: 201 });
  } catch {
    return NextResponse.json({ erro: "Não foi possível cadastrar: já existe um produto ou variação com esse SKU." }, { status: 409 });
  }
}