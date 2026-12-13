// Destino: src/lib/notas/eventos.ts
// Cancelamento de NF-e e Carta de Correção (CC-e): fala com o emissor (SEFAZ) e, se a SEFAZ
// registrar o evento, atualiza a nota, o estoque, a venda de origem e o histórico. Só no servidor.
import { prisma } from "@/lib/db";
import { sincronizarQuantidadeProduto } from "@/lib/estoque/estoque-server";
import { avaliarInconsistenciaFiscal } from "@/lib/fiscal/fiscal";
import {
  CCE_MAX, CCE_MAX_POR_NOTA, CCE_MIN, JUSTIFICATIVA_MAX, JUSTIFICATIVA_MIN, PRAZO_CANCELAMENTO_HORAS,
  dentroDoPrazoDeCancelamento, normalizarTexto,
} from "@/lib/notas/regras";

export type ResultadoEvento = { ok: boolean; mensagem: string };

const numeroNota = (n: number) => `#${String(n).padStart(5, "0")}`;
const falha = (mensagem: string): ResultadoEvento => ({ ok: false, mensagem });

/** Chama o emissor. Devolve o JSON da SEFAZ ou uma mensagem de erro pronta para o usuário. */
async function chamarEmissor(rota: string, corpo: Record<string, unknown>): Promise<{ dados: { status?: string; motivo?: string; erro?: string; protocolo?: string } } | { erro: string }> {
  const base = process.env.NFE_SERVICE_URL?.replace(/\/$/, "");
  const token = process.env.NFE_SERVICE_TOKEN;
  if (!base || !token) return { erro: "Serviço de NF-e não configurado." };
  try {
    const r = await fetch(`${base}${rota}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Service-Token": token },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(30000),
      cache: "no-store",
    });
    const dados = await r.json().catch(() => null);
    if (!r.ok || !dados) return { erro: dados?.motivo || dados?.erro || "O emissor não conseguiu falar com a SEFAZ agora." };
    return { dados };
  } catch {
    return { erro: "O emissor de notas não está respondendo. Tente de novo em instantes." };
  }
}

/**
 * Cancela uma NF-e AUTORIZADA dentro do prazo.
 * - Venda da baixa ligada à nota: só desvincula (a venda continua valendo e pode ganhar nota nova; o estoque já tinha saído na venda).
 * - Nota emitida direto do estoque: devolve os itens ao estoque.
 * Retorna null se a nota não existir (ou não for do usuário).
 */
export async function cancelarNota(usuarioId: string, notaId: string, justificativaBruta: string): Promise<ResultadoEvento | null> {
  const justificativa = normalizarTexto(String(justificativaBruta ?? ""));
  const nota = await prisma.notaFiscal.findFirst({ where: { id: notaId, usuarioId }, include: { itens: true } });
  if (!nota) return null;

  if (nota.statusFiscal === "cancelada") return falha("Esta nota já foi cancelada.");
  if (nota.statusFiscal !== "autorizada") return falha("Só é possível cancelar notas autorizadas.");
  if (justificativa.length < JUSTIFICATIVA_MIN || justificativa.length > JUSTIFICATIVA_MAX) {
    return falha(`A justificativa deve ter de ${JUSTIFICATIVA_MIN} a ${JUSTIFICATIVA_MAX} caracteres.`);
  }
  if (!nota.chaveAcesso || !nota.protocolo) return falha("A nota não tem chave de acesso e protocolo de autorização, então não dá para cancelar por aqui.");
  if (!dentroDoPrazoDeCancelamento(nota)) {
    return falha(`O prazo de cancelamento (${PRAZO_CANCELAMENTO_HORAS} horas após a autorização) já passou. Procure seu contador: depois do prazo o cancelamento depende de regras de cada estado.`);
  }

  const resp = await chamarEmissor("/cancelar", { chave: nota.chaveAcesso, justificativa, protocolo: nota.protocolo });
  if ("erro" in resp) return falha(resp.erro);
  if (resp.dados.status !== "registrado") return falha(`A SEFAZ não aceitou o cancelamento: ${resp.dados.motivo || "motivo não informado"}`);

  let devolveuEstoque = false;
  let desvinculouVenda = false;
  let jaAtualizada = false;

  try {
    await prisma.$transaction(async (tx) => {
      // Só um pedido consegue passar de "autorizada" para "cancelada" (evita devolver o estoque duas vezes).
      const r = await tx.notaFiscal.updateMany({ where: { id: nota.id, usuarioId, statusFiscal: "autorizada" }, data: { statusFiscal: "cancelada", motivoRejeicao: null } });
      if (r.count === 0) { jaAtualizada = true; return; }

      const vendas = await tx.movimentacao.updateMany({ where: { notaId: nota.id, usuarioId }, data: { notaId: null } });
      if (vendas.count > 0) {
        desvinculouVenda = true;
      } else if (!nota.movimentacaoOrigemId) {
        // Nota emitida direto do estoque: o débito aconteceu na autorização, então devolve aqui.
        // (Nota de venda nunca devolve: o estoque saiu na venda, que continua valendo.)
        for (const item of nota.itens) {
          if (!item.variacaoId) continue;
          const v = await tx.variacaoProduto.findFirst({ where: { id: item.variacaoId, usuarioId } });
          if (!v) continue;
          await tx.variacaoProduto.update({ where: { id: v.id }, data: { quantidade: { increment: item.quantidade } } });
          await sincronizarQuantidadeProduto(tx, item.produtoId);
          devolveuEstoque = true;
        }
      }

      await tx.eventoNota.create({ data: { notaId: nota.id, usuarioId, tipo: "cancelamento", sequencia: 1, texto: justificativa, protocolo: resp.dados.protocolo || null } });
      await tx.notificacao.create({
        data: { usuarioId, tipo: "fiscal", prioridade: "baixa", titulo: `NF-e ${numeroNota(nota.numero)} cancelada`, descricao: `Justificativa: ${justificativa}` },
      });
      await avaliarInconsistenciaFiscal(tx, usuarioId);
    }, { maxWait: 10000, timeout: 30000 });
  } catch (e) {
    // A SEFAZ já cancelou, mas o banco falhou: avisa claramente para não repetir o pedido.
    console.error("Cancelamento registrado na SEFAZ, mas falhou ao atualizar o banco:", e);
    return falha("A SEFAZ registrou o cancelamento, mas não conseguimos atualizar o sistema. Fale com o suporte e não tente cancelar de novo.");
  }

  if (jaAtualizada) return { ok: true, mensagem: `NF-e ${numeroNota(nota.numero)} já estava cancelada.` };
  let msg = `NF-e ${numeroNota(nota.numero)} cancelada.`;
  if (desvinculouVenda) msg += " A venda de origem voltou a ficar sem nota fiscal e pode receber uma nota nova.";
  else if (devolveuEstoque) msg += " Os itens voltaram ao estoque.";
  return { ok: true, mensagem: msg };
}

/** Envia uma Carta de Correção (CC-e) para uma NF-e autorizada. Retorna null se a nota não existir. */
export async function corrigirNota(usuarioId: string, notaId: string, textoBruto: string): Promise<ResultadoEvento | null> {
  const texto = normalizarTexto(String(textoBruto ?? ""));
  const nota = await prisma.notaFiscal.findFirst({ where: { id: notaId, usuarioId }, include: { eventos: { where: { tipo: "cce" }, select: { sequencia: true } } } });
  if (!nota) return null;

  if (nota.statusFiscal !== "autorizada") return falha("A carta de correção só vale para notas autorizadas (não canceladas).");
  if (texto.length < CCE_MIN || texto.length > CCE_MAX) return falha(`O texto da correção deve ter de ${CCE_MIN} a ${CCE_MAX} caracteres.`);
  if (!nota.chaveAcesso) return falha("A nota não tem chave de acesso.");

  const sequencia = nota.eventos.reduce((m, e) => Math.max(m, e.sequencia), 0) + 1;
  if (sequencia > CCE_MAX_POR_NOTA) return falha(`Cada NF-e aceita no máximo ${CCE_MAX_POR_NOTA} cartas de correção.`);

  const resp = await chamarEmissor("/carta-correcao", { chave: nota.chaveAcesso, texto, sequencia });
  if ("erro" in resp) return falha(resp.erro);
  if (resp.dados.status !== "registrado") return falha(`A SEFAZ não aceitou a carta de correção: ${resp.dados.motivo || "motivo não informado"}`);

  try {
    await prisma.eventoNota.create({ data: { notaId: nota.id, usuarioId, tipo: "cce", sequencia, texto, protocolo: resp.dados.protocolo || null } });
  } catch (e) {
    console.error("CC-e registrada na SEFAZ, mas falhou ao salvar no banco:", e);
    return falha("A SEFAZ registrou a carta, mas não conseguimos salvar no sistema. Atualize a página antes de tentar de novo.");
  }
  return { ok: true, mensagem: `Carta de correção nº ${sequencia} registrada na NF-e ${numeroNota(nota.numero)}.` };
}