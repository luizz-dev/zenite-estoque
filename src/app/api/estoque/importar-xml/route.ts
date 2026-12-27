// Destino: src/app/api/estoque/importar-xml/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { obterUsuarioIdDaSessao } from "@/lib/auth/auth";
import { infoPlano } from "@/lib/constants";
import { gerarSkuVariacao, nomeComVariacao, validarVariacoes } from "@/lib/estoque/variacoes";
import { obterVariacao, sincronizarQuantidadeProduto } from "@/lib/estoque/estoque-server";
import { normalizarNcm, ncmValido, MSG_NCM_INVALIDO } from "@/lib/fiscal/ncm";
import { verificarLimiteProduto, avisarUsoPlano } from "@/lib/planos/limites";
import { lerNfeXml, sugerirProduto, skuLivre, MOTIVO_COMPRA_XML } from "@/lib/estoque/xml-fornecedor";

type ItemConfirmacao =
  | { acao: "ignorar" }
  | {
      acao: "vincular";
      produtoId: string;
      variacaoId?: string;
      novaVariacao?: { tamanho: string; cor: string };
      quantidade: number;
      atualizarCusto: boolean;
      custo: number;
    }
  | {
      acao: "novo";
      nome: string;
      sku: string;
      categoria: string;
      ncm: string;
      precoCusto: number;
      precoVenda: number;
      tamanho: string;
      cor: string;
      quantidade: number;
    };

const apenasDigitos = (s: string) => s.replace(/\D/g, "");

// Duas ações no mesmo endereço: "analisar" (lê o XML e sugere vínculos, sem gravar nada)
// e "confirmar" (grava as entradas de estoque, tudo ou nada).
export async function POST(req: NextRequest) {
  const usuarioId = await obterUsuarioIdDaSessao();
  if (!usuarioId) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const assinatura = await prisma.assinatura.findUnique({ where: { usuarioId }, select: { plano: true } });
  if (infoPlano(assinatura?.plano).tier !== "zenite") {
    return NextResponse.json({ erro: "A importação de XML é exclusiva do plano Zênite." }, { status: 403 });
  }

  const corpo = await req.json().catch(() => null);
  if (!corpo || typeof corpo !== "object") return NextResponse.json({ erro: "Requisição inválida." }, { status: 400 });

  // ------------------------------------------------------------------ analisar
  if (corpo.acao === "analisar") {
    const xml = typeof corpo.xml === "string" ? corpo.xml : "";
    if (!xml.trim()) return NextResponse.json({ erro: "Selecione o arquivo XML." }, { status: 400 });
    if (xml.length > 2_000_000) return NextResponse.json({ erro: "Arquivo muito grande (máximo 2 MB)." }, { status: 400 });

    let nota;
    try {
      nota = lerNfeXml(xml);
    } catch (e) {
      return NextResponse.json({ erro: e instanceof Error ? e.message : "XML inválido." }, { status: 400 });
    }

    const [produtos, skusProdutos, skusVariacoes, empresa, anterior] = await Promise.all([
      prisma.produto.findMany({
        where: { usuarioId, arquivado: false },
        select: { id: true, nome: true, sku: true, variacoes: { select: { id: true, tamanho: true, cor: true, sku: true } } },
      }),
      prisma.produto.findMany({ where: { usuarioId }, select: { sku: true } }),
      prisma.variacaoProduto.findMany({ where: { usuarioId }, select: { sku: true } }),
      prisma.empresa.findUnique({ where: { usuarioId }, select: { cnpj: true } }),
      nota.chave
        ? prisma.movimentacao.findFirst({
            where: { usuarioId, motivo: MOTIVO_COMPRA_XML, observacao: { contains: nota.chave } },
            select: { id: true },
          })
        : Promise.resolve(null),
    ]);

    const usados = new Set([...skusProdutos, ...skusVariacoes].map((s) => s.sku.toLowerCase()));
    const cnpjEmpresa = apenasDigitos(empresa?.cnpj ?? "");

    return NextResponse.json({
      chave: nota.chave,
      numero: nota.numero,
      serie: nota.serie,
      emissao: nota.emissao,
      fornecedorNome: nota.fornecedorNome,
      fornecedorDoc: nota.fornecedorDoc,
      valorTotal: nota.valorTotal,
      jaImportada: Boolean(anterior),
      cnpjDiferente: Boolean(cnpjEmpresa && nota.destinatarioDoc && apenasDigitos(nota.destinatarioDoc) !== cnpjEmpresa),
      itens: nota.itens.map((it) => ({
        ...it,
        ncm: normalizarNcm(it.ncm),
        ncmValido: ncmValido(it.ncm),
        sugestao: sugerirProduto(it, produtos),
        skuSugerido: skuLivre(it.codigo || it.nome.slice(0, 20), usados),
      })),
    });
  }

  // ----------------------------------------------------------------- confirmar
  if (corpo.acao === "confirmar") {
    const itens: ItemConfirmacao[] = Array.isArray(corpo.itens) ? corpo.itens : [];
    if (itens.length === 0 || itens.length > 300) {
      return NextResponse.json({ erro: "Nenhum item para importar." }, { status: 400 });
    }
    const chave = typeof corpo.chave === "string" ? corpo.chave.trim().slice(0, 60) : "";
    const numeroNota = typeof corpo.numero === "string" ? corpo.numero.trim().slice(0, 20) : "";
    const fornecedor = typeof corpo.fornecedor === "string" ? corpo.fornecedor.trim().slice(0, 120) : "Fornecedor";
    const observacao = `NF-e ${numeroNota || "s/n"} · ${fornecedor}${chave ? ` · chave ${chave}` : ""}`;

    if (chave) {
      const anterior = await prisma.movimentacao.findFirst({
        where: { usuarioId, motivo: MOTIVO_COMPRA_XML, observacao: { contains: chave } },
        select: { id: true },
      });
      if (anterior) return NextResponse.json({ erro: "Esta NF-e já foi importada antes." }, { status: 409 });
    }

    try {
      const resumo = await prisma.$transaction(async (tx) => {
        let entradas = 0, unidades = 0, produtosCriados = 0, variacoesCriadas = 0, ignorados = 0;

        for (const it of itens) {
          if (it.acao === "ignorar") { ignorados++; continue; }

          const quantidade = Number(it.quantidade);
          if (!Number.isInteger(quantidade) || quantidade <= 0 || quantidade > 1_000_000) {
            throw new Error("Cada item precisa de uma quantidade inteira maior que zero.");
          }

          let produto: { id: string; nome: string; sku: string };
          let variacao: { id: string; tamanho: string; cor: string };

          if (it.acao === "vincular") {
            const p = await tx.produto.findFirst({ where: { id: String(it.produtoId), usuarioId } });
            if (!p) throw new Error("Produto não encontrado.");
            if (p.arquivado) throw new Error(`O produto ${p.nome} está arquivado. Desarquive-o antes de dar entrada.`);
            produto = p;

            if (it.variacaoId) {
              variacao = await obterVariacao(tx, usuarioId, p.id, String(it.variacaoId));
            } else if (it.novaVariacao) {
              const val = validarVariacoes([{ tamanho: it.novaVariacao.tamanho, cor: it.novaVariacao.cor, quantidade }]);
              if ("erro" in val) throw new Error(val.erro);
              const v = val.variacoes[0];
              const existente = await tx.variacaoProduto.findFirst({ where: { produtoId: p.id, usuarioId, tamanho: v.tamanho, cor: v.cor } });
              if (existente) {
                variacao = existente;
              } else {
                variacao = await tx.variacaoProduto.create({
                  data: { produtoId: p.id, usuarioId, tamanho: v.tamanho, cor: v.cor, quantidade: 0, sku: gerarSkuVariacao(p.sku, v) },
                });
                variacoesCriadas++;
              }
            } else {
              variacao = await obterVariacao(tx, usuarioId, p.id, null);
            }

            await tx.variacaoProduto.update({ where: { id: variacao.id }, data: { quantidade: { increment: quantidade } } });
            if (it.atualizarCusto && Number.isFinite(Number(it.custo)) && Number(it.custo) >= 0) {
              await tx.produto.update({ where: { id: p.id }, data: { precoCusto: Math.round(Number(it.custo) * 100) / 100 } });
            }
            await sincronizarQuantidadeProduto(tx, p.id);
          } else {
            const limite = await verificarLimiteProduto(tx, usuarioId);
            if (limite) throw new Error(limite);

            const nome = String(it.nome ?? "").trim();
            const sku = String(it.sku ?? "").trim();
            if (!nome || !sku) throw new Error("Produto novo precisa de nome e SKU.");
            if (!ncmValido(it.ncm)) throw new Error(`${nome}: ${MSG_NCM_INVALIDO}`);
            if (!(Number(it.precoVenda) > 0)) throw new Error(`${nome}: informe o preço de venda.`);

            const repetido = await tx.produto.findUnique({ where: { usuarioId_sku: { usuarioId, sku } } });
            if (repetido) throw new Error(`Já existe um produto com o SKU ${sku}. Troque o SKU de "${nome}".`);

            const val = validarVariacoes([{ tamanho: it.tamanho, cor: it.cor, quantidade }]);
            if ("erro" in val) throw new Error(val.erro);
            const v = val.variacoes[0];

            const criado = await tx.produto.create({
              data: {
                usuarioId,
                nome,
                sku,
                categoria: String(it.categoria ?? "").trim() || "Outros",
                unidade: "UN",
                quantidade,
                quantidadeMinima: Math.max(0, Math.min(8, quantidade - 1)),
                precoCusto: Math.round(Math.max(0, Number(it.precoCusto) || 0) * 100) / 100,
                precoVenda: Math.round(Number(it.precoVenda) * 100) / 100,
                fornecedor,
                ncm: normalizarNcm(it.ncm),
                variacoes: { create: [{ usuarioId, tamanho: v.tamanho, cor: v.cor, quantidade, sku: gerarSkuVariacao(sku, v) }] },
              },
              include: { variacoes: true },
            });
            produto = criado;
            variacao = criado.variacoes[0];
            produtosCriados++;
          }

          await tx.movimentacao.create({
            data: {
              usuarioId,
              tipo: "entrada",
              item: nomeComVariacao(produto.nome, variacao),
              quantidade,
              motivo: MOTIVO_COMPRA_XML,
              observacao,
              produtoId: produto.id,
              variacaoId: variacao.id,
              data: new Date(),
            },
          });
          entradas++;
          unidades += quantidade;
        }

        if (entradas === 0) throw new Error("Nenhum item foi marcado para importar.");
        return { entradas, unidades, produtosCriados, variacoesCriadas, ignorados };
      }, { maxWait: 10000, timeout: 60000 });

      await avisarUsoPlano(prisma, usuarioId).catch(() => {});
      return NextResponse.json({ ok: true, resumo }, { status: 201 });
    } catch (e) {
      const conflito = typeof e === "object" && e !== null && (e as { code?: string }).code === "P2002";
      const mensagem = conflito
        ? "Conflito de SKU: já existe um produto ou variação com esse SKU. Ajuste o SKU e tente de novo."
        : e instanceof Error ? e.message : "Erro ao importar o XML.";
      return NextResponse.json({ erro: mensagem }, { status: 400 });
    }
  }

  return NextResponse.json({ erro: "Ação inválida." }, { status: 400 });
}