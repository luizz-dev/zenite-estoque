"use client";

// Destino: src/components/notas/ModalEventoNota.tsx
// Modal para cancelar uma NF-e ou enviar uma Carta de Correção (CC-e).
import { useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle } from "lucide-react";
import { C } from "@/lib/constants";
import { BtnPrimary, BtnGhost } from "@/components/ui/Button";
import { CCE_MAX, CCE_MIN, JUSTIFICATIVA_MAX, JUSTIFICATIVA_MIN, normalizarTexto } from "@/lib/notas/regras";

const LARGURA_SIDEBAR = 280;

type Props = {
  modo: "cancelar" | "cce";
  notaId: string;
  numero: number;
  onClose: () => void;
  onConcluido: (mensagem: string) => void;
};

export function ModalEventoNota({ modo, notaId, numero, onClose, onConcluido }: Props) {
  const cancelar = modo === "cancelar";
  const min = cancelar ? JUSTIFICATIVA_MIN : CCE_MIN;
  const max = cancelar ? JUSTIFICATIVA_MAX : CCE_MAX;
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const tamanho = normalizarTexto(texto).length;
  const valido = tamanho >= min && tamanho <= max;

  const enviar = async () => {
    if (!valido || enviando) return;
    setErro("");
    setEnviando(true);
    try {
      const r = await fetch(`/api/notas/${notaId}/${cancelar ? "cancelar" : "carta-correcao"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cancelar ? { justificativa: texto } : { texto }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErro(j.erro || "Não foi possível concluir agora."); return; }
      onConcluido(j.mensagem || "Pronto.");
    } catch {
      setErro("Sem conexão com o servidor. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  };

  return createPortal(
    <div
      style={{ position: "fixed", top: 0, right: 0, bottom: 0, left: LARGURA_SIDEBAR, background: "rgba(5,10,20,0.65)", backdropFilter: "blur(3px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 60, padding: 16 }}
      onClick={enviando ? undefined : onClose}
    >
      <div
        style={{ width: "100%", maxWidth: 520, maxHeight: "calc(100vh - 32px)", overflowY: "auto", background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 24 }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 style={{ color: C.white, fontSize: 20, fontWeight: 700, margin: "0 0 6px" }}>
          {cancelar ? `Cancelar NF-e #${String(numero).padStart(5, "0")}` : `Carta de correção — NF-e #${String(numero).padStart(5, "0")}`}
        </h3>
        <div style={{ display: "flex", gap: 8, alignItems: "flex-start", color: C.amber, fontSize: 14, margin: "10px 0 14px", lineHeight: 1.45 }}>
          <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            {cancelar
              ? "O cancelamento é definitivo e só é permitido até 24 horas após a autorização. Se a nota veio de uma venda, a venda continua registrada e volta a ficar sem nota; se foi emitida direto do estoque, os itens voltam ao estoque."
              : "A carta de correção NÃO pode alterar valores, impostos, quantidades, dados do destinatário (nome, CNPJ/CPF) nem datas. Use apenas para corrigir informações complementares, como endereço de entrega ou dados do transporte."}
          </span>
        </div>

        <label style={{ color: C.textSec, fontSize: 14, display: "block", marginBottom: 6 }}>
          {cancelar ? "Justificativa do cancelamento" : "Texto da correção"}
        </label>
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value.slice(0, max + 50))}
          rows={5}
          autoFocus
          disabled={enviando}
          placeholder={cancelar ? "Ex.: Cliente desistiu da compra antes da entrega." : "Ex.: Onde se lê rua das Flores, 10, leia-se rua das Flores, 100."}
          style={{ width: "100%", boxSizing: "border-box", resize: "vertical", padding: 12, borderRadius: 10, border: `1px solid ${C.border}`, background: C.cardInner, color: C.white, fontSize: 15, fontFamily: "inherit" }}
        />
        <p style={{ color: valido || tamanho === 0 ? C.textMuted : C.red, fontSize: 13, margin: "6px 0 0", textAlign: "right" }}>
          {tamanho}/{max} caracteres (mínimo {min})
        </p>

        {erro && <p style={{ color: C.red, fontSize: 14, margin: "10px 0 0" }}>{erro}</p>}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 18 }}>
          <BtnGhost onClick={onClose} disabled={enviando}>Voltar</BtnGhost>
          <BtnPrimary onClick={enviar} disabled={!valido || enviando}>
            {enviando ? "Enviando à SEFAZ..." : cancelar ? "Cancelar NF-e" : "Enviar correção"}
          </BtnPrimary>
        </div>
      </div>
    </div>,
    document.body
  );
}