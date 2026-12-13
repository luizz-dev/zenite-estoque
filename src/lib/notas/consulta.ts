// Destino: src/lib/notas/consulta.ts
// Consulta, na SEFAZ (via emissor), a situação de uma NF-e PENDENTE e aplica o resultado:
//  - autorizada: marca a nota, dá baixa no estoque (ou vincula à venda de origem) e avisa o usuário;
//  - rejeitada/cancelada: atualiza o status e avisa;
//  - ainda pendente / emissor fora do ar: nada muda e a nota segue pendente.
// Só roda no servidor.
import { prisma } from "@/lib/db";
import { sincronizarQuantidadeProduto } from "@/lib/estoque/estoque-server";
import { avaliarInconsistenciaFiscal } from "@/lib/fiscal/fiscal";
import { brl } from "@/lib/utils";

export type ResultadoConsulta = {
  resultado: "autorizada" | "rejeitada" | "cancelada" | "pendente" | "indisponivel" | "ignorada";
  mensagem: string;
};

const numeroNota = (n: number) => `#${String(n).padStart(5, "0")}`;

export async function consultarNota(
  usuarioId: string,
  notaId: string,
  opcoes: { intervaloMinimoMs: number }
): Promise<ResultadoConsulta | null> {
  const nota = await prisma.notaFiscal.findFirst({ where: { id: notaId, usuarioId }, include: { itens: true } });
  if (!nota) return null;
  if (nota.statusFiscal !== "pendente") return { resultado: "ignorada", mensagem: "Esta nota não está mais pendente." };
  if (!nota.chaveAcesso) return { resultado: "indisponivel", mensagem: "A nota não tem chave de acesso, então não dá para consultar. Emita novamente." };

  // "Reserva" a consulta: se outra consulta da mesma nota aconteceu há pouco (ou está em andamento), não repete.
  const limite = new Date(Date.now() - opcoes.intervaloMinimoMs);
  const reserva = await prisma.notaFiscal.updateMany({
    where: { id: nota.id, statusFiscal: "pendente", OR: [{ consultadaEm: null }, { consultadaEm: { lt: limite } }] },
    data: { consultadaEm: new Date() },
  });
  if (reserva.count === 0) return { resultado: "ignorada", mensagem: "Esta nota acabou de ser consultada. Aguarde alguns segundos." };

  const base = process.env.NFE_SERVICE_URL?.replace(/\/$/, "");
  const token = process.env.NFE_SERVICE_TOKEN;
  if (!base || !token) return { resultado: "indisponivel", mensagem: "Serviço de NF-e não configurado." };

  let j: { status?: string; motivo?: string; erro?: string; protocolo?: string; xmlAutorizado?: string | null } | null = null;
  try {
    const r = await fetch(`${base}/consultar`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Service-Token": token },
      body: JSON.stringify({ chave: nota.chaveAcesso, xmlAssinado: nota.xmlAssinado ?? undefined }),
      signal: AbortSignal.timeout(25000),
      cache: "no-store",
    });
    j = await r.json().catch(() => null);
    if (!r.ok || !j) return { resultado: "indisponivel", mensagem: j?.motivo || j?.erro || "O emissor não conseguiu consultar a SEFAZ agora." };
  } catch {
    return { resultado: "indisponivel", mensagem: "O emissor de notas não está respondendo. Tente de novo em instantes." };
  }

  const motivo = j.motivo || "";

  if (j.status === "autorizada") {
    let dadoBaixa = false;
    let vendaJaTinhaNota = false;
    let faltouEstoque = false;

    await prisma.$transaction(async (tx) => {
      // Só um processo consegue passar de "pendente" para "autorizada" (evita baixa em dobro).
      const r = await tx.notaFiscal.updateMany({
        where: { id: nota.id, statusFiscal: "pendente" },
        data: {
          statusFiscal: "autorizada",
          autorizadaEm: new Date(),
          motivoRejeicao: null,
          protocolo: j!.protocolo || null,
          xmlAutorizado: j!.xmlAutorizado || null,
          // Guarda o XML assinado só se não conseguimos montar o autorizado.
          xmlAssinado: j!.xmlAutorizado ? null : nota.xmlAssinado,
        },
      });
      if (r.count === 0) return;
      dadoBaixa = true;

      if (nota.movimentacaoOrigemId) {
        // Nota de uma venda da baixa: o estoque já foi debitado; só vincula a venda.
        const venda = await tx.movimentacao.findFirst({ where: { id: nota.movimentacaoOrigemId, usuarioId, notaId: null } });
        if (venda) await tx.movimentacao.update({ where: { id: venda.id }, data: { notaId: nota.id } });
        else vendaJaTinhaNota = true;
      } else {
        // Nota emitida direto do estoque: o débito só acontece quando a nota é autorizada.
        for (const item of nota.itens) {
          if (!item.variacaoId) continue;
          const v = await tx.variacaoProduto.findFirst({ where: { id: item.variacaoId, usuarioId } });
          if (!v) continue;
          if (v.quantidade < item.quantidade) faltouEstoque = true;
          await tx.variacaoProduto.update({ where: { id: v.id }, data: { quantidade: Math.max(0, v.quantidade - item.quantidade) } });
          await sincronizarQuantidadeProduto(tx, item.produtoId);
        }
      }

      await tx.notificacao.create({
        data: {
          usuarioId, tipo: "fiscal", prioridade: "baixa",
          titulo: `NF-e ${numeroNota(nota.numero)} autorizada`,
          descricao: `A SEFAZ confirmou a nota (${brl(nota.valorTotal)}) que estava pendente.${faltouEstoque ? " Atenção: o estoque de algum item era menor que o da nota e foi zerado; confira as quantidades." : ""}`,
        },
      });
      if (vendaJaTinhaNota) {
        await tx.notificacao.create({
          data: {
            usuarioId, tipo: "fiscal", prioridade: "alta",
            titulo: `Possível nota duplicada: NF-e ${numeroNota(nota.numero)}`,
            descricao: "Esta nota pendente foi autorizada, mas a venda dela já tinha outra nota fiscal. Confira no Histórico e, se for duplicada, cancele uma delas junto à SEFAZ.",
          },
        });
      }
      await avaliarInconsistenciaFiscal(tx, usuarioId);
    }, { maxWait: 10000, timeout: 30000 });

    return dadoBaixa
      ? { resultado: "autorizada", mensagem: `NF-e ${numeroNota(nota.numero)} autorizada pela SEFAZ.` }
      : { resultado: "ignorada", mensagem: "Esta nota já foi atualizada." };
  }

  if (j.status === "rejeitada" || j.status === "cancelada") {
    const novoStatus = j.status === "cancelada" ? "cancelada" : "rejeitada";
    const r = await prisma.notaFiscal.updateMany({
      where: { id: nota.id, statusFiscal: "pendente" },
      data: { statusFiscal: novoStatus, motivoRejeicao: motivo || "NF-e não autorizada", xmlAssinado: null },
    });
    if (r.count === 1) {
      await prisma.notificacao.create({
        data: {
          usuarioId, tipo: "fiscal", prioridade: "alta",
          titulo: `NF-e ${numeroNota(nota.numero)} ${novoStatus === "cancelada" ? "cancelada" : "não autorizada"}`,
          descricao: motivo || "A SEFAZ não autorizou a nota que estava pendente.",
        },
      });
    }
    return { resultado: novoStatus, mensagem: `NF-e ${numeroNota(nota.numero)}: ${motivo || (novoStatus === "cancelada" ? "cancelada" : "não autorizada")}` };
  }

  // Ainda pendente: guarda o motivo mais recente para exibir.
  if (motivo) await prisma.notaFiscal.updateMany({ where: { id: nota.id, statusFiscal: "pendente" }, data: { motivoRejeicao: motivo } });
  return { resultado: "pendente", mensagem: "A SEFAZ ainda não confirmou a nota. Tente novamente em alguns minutos." };
}