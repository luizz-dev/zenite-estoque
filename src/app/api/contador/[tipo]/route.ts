// Destino: src/app/api/contador/[tipo]/route.ts
import { NextRequest, NextResponse } from "next/server";
import JSZip from "jszip";
import { prisma } from "@/lib/db";
import { obterUsuarioIdDaSessao } from "@/lib/auth/auth";
import { infoPlano } from "@/lib/constants";
import {
  lerPeriodo, contarResumo, notasDoMes, xmlsDoMes, vendasDoMes, estoqueAtual, contasDoMes, empresaDoUsuario,
  dataHora, dataCurta,
} from "@/lib/contador/dados";
import { csvNotas, csvVendasEstoque } from "@/lib/contador/csv";
import { gerarPdfResumo } from "@/lib/contador/pdf";

export const runtime = "nodejs";

function erro(mensagem: string, status: number) {
  return NextResponse.json({ erro: mensagem }, { status });
}

function arquivo(corpo: string | Uint8Array, nome: string, tipo: string) {
  let body: BodyInit;
  if (typeof corpo === "string") {
    body = corpo;
  } else {
    body = corpo.buffer.slice(corpo.byteOffset, corpo.byteOffset + corpo.byteLength) as ArrayBuffer;
  }
  return new NextResponse(body, {
    headers: {
      "Content-Type": tipo,
      "Content-Disposition": `attachment; filename="${nome}"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ tipo: string }> }) {
  const usuarioId = await obterUsuarioIdDaSessao();
  if (!usuarioId) return erro("Não autenticado.", 401);

  // Exportação para o contador é do plano Zênite (o Lite não tem).
  const assinatura = await prisma.assinatura.findUnique({ where: { usuarioId }, select: { plano: true } });
  if (infoPlano(assinatura?.plano).tier !== "zenite") {
    return erro("A exportação para o contador está disponível apenas no plano Zênite.", 403);
  }

  const periodo = lerPeriodo(req.nextUrl.searchParams);
  if (!periodo) return erro("Período inválido. Informe ano e mês.", 400);

  const { tipo } = await params;
  const agora = new Date();

  try {
    if (tipo === "resumo") {
      return NextResponse.json(await contarResumo(usuarioId, periodo), { headers: { "Cache-Control": "no-store" } });
    }

    if (tipo === "xml") {
      const notas = await xmlsDoMes(usuarioId, periodo);
      if (notas.length === 0) return erro(`Nenhuma nota autorizada em ${periodo.rotulo}.`, 404);
      const zip = new JSZip();
      for (const n of notas) {
        const base = `NFe-${String(n.numero).padStart(5, "0")}${n.chaveAcesso ? `-${n.chaveAcesso}` : ""}.xml`;
        const caminho = n.statusFiscal === "cancelada" ? `canceladas/${base}` : base;
        zip.file(caminho, n.xmlAutorizado ?? "");
      }
      const bytes = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
      return arquivo(bytes, `zenite-xmls-${periodo.slug}.zip`, "application/zip");
    }

    if (tipo === "notas") {
      const notas = await notasDoMes(usuarioId, periodo);
      if (notas.length === 0) return erro(`Nenhuma nota emitida em ${periodo.rotulo}.`, 404);
      return arquivo(csvNotas(notas), `zenite-notas-${periodo.slug}.csv`, "text/csv; charset=utf-8");
    }

    if (tipo === "vendas-estoque") {
      const [vendas, produtos] = await Promise.all([vendasDoMes(usuarioId, periodo), estoqueAtual(usuarioId)]);
      return arquivo(csvVendasEstoque(vendas, produtos, agora), `zenite-vendas-estoque-${periodo.slug}.csv`, "text/csv; charset=utf-8");
    }

    if (tipo === "pdf") {
      const [empresa, notas, vendas, produtos, contas] = await Promise.all([
        empresaDoUsuario(usuarioId),
        notasDoMes(usuarioId, periodo),
        vendasDoMes(usuarioId, periodo),
        estoqueAtual(usuarioId),
        contasDoMes(usuarioId, periodo),
      ]);

      let unidades = 0;
      let valorCusto = 0;
      let valorVenda = 0;
      for (const p of produtos) {
        for (const v of p.variacoes) {
          unidades += v.quantidade;
          valorCusto += v.quantidade * p.precoCusto;
          valorVenda += v.quantidade * p.precoVenda;
        }
      }

      const bytes = await gerarPdfResumo({
        empresa,
        rotuloPeriodo: periodo.rotulo,
        geradoEm: dataHora(agora),
        dataPosicaoEstoque: dataCurta(agora),
        notas: notas.map((n) => ({ numero: n.numero, emitidaEm: dataCurta(n.emitidaEm), statusFiscal: n.statusFiscal, destinatarioNome: n.destinatarioNome, valorTotal: n.valorTotal })),
        vendas: {
          quantidade: vendas.length,
          total: vendas.reduce((a, v) => a + (v.valor ?? 0), 0),
          semNota: vendas.filter((v) => !v.nota).length,
        },
        contas,
        estoque: { produtos: produtos.length, unidades, valorCusto, valorVenda },
      });
      return arquivo(bytes, `zenite-resumo-${periodo.slug}.pdf`, "application/pdf");
    }

    return erro("Tipo de exportação inválido.", 404);
  } catch {
    return erro("Não foi possível gerar o arquivo agora. Tente novamente.", 500);
  }
}