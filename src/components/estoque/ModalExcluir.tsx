"use client";

import { useState } from "react";
import { Trash2, Archive } from "lucide-react";
import { C } from "@/lib/constants";
import { BtnGhost } from "@/components/ui/Button";
import { useApp } from "@/context/AppContext";
import type { Produto } from "@/lib/types";

export function ModalExcluir({ produto, onClose }: { produto: Produto; onClose: () => void }) {
  const { excluirProduto, arquivarProduto, notas } = useApp();
  // Produto que já foi usado em alguma NF-e não pode ser excluído: só arquivado.
  const temNota = notas.some((n) => n.itens.some((i) => i.produtoId === produto.id));
  const [excluindo, setExcluindo] = useState(false);
  const [erro, setErro] = useState("");

  const confirmar = async () => {
    setErro("");
    setExcluindo(true);
    try {
      if (temNota) await arquivarProduto(produto.id);
      else await excluirProduto(produto.id);
      onClose();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível excluir o produto.");
    } finally {
      setExcluindo(false);
    }
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 20 }}>
      <div style={{ background: C.sidebar, border: `1px solid ${C.border}`, borderRadius: 20, width: "100%", maxWidth: 380, overflow: "hidden" }}>
        <div style={{ padding: "28px 24px", textAlign: "center" }}>
          <div style={{ width: 52, height: 52, borderRadius: 14, background: temNota ? "rgba(245,124,0,0.1)" : "rgba(248,113,113,0.1)", border: `1px solid ${temNota ? "rgba(245,124,0,0.25)" : "rgba(248,113,113,0.2)"}`, display: "flex", alignItems: "center", justifyContent: "center", color: temNota ? C.amber : C.red, margin: "0 auto 16px" }}>
            {temNota ? <Archive size={20} /> : <Trash2 size={20} />}
          </div>
          {temNota ? (
            <>
              <h3 style={{ color: C.white, fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Este produto não pode ser excluído</h3>
              <p style={{ color: C.textSec, fontSize: 14, lineHeight: 1.6, margin: 0 }}>
                <strong style={{ color: C.white }}>{produto.nome}</strong> já foi usado em uma NF-e, e a nota precisa continuar ligada a ele. Você pode <strong style={{ color: C.white }}>arquivá-lo</strong>: ele some do estoque, das baixas e das novas notas, mas o histórico fica guardado. Para ver ou desarquivar depois, use o filtro de status &quot;Arquivados&quot; em Visualização do Estoque.
              </p>
            </>
          ) : (
            <>
              <h3 style={{ color: C.white, fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Excluir Produto</h3>
              <p style={{ color: C.textSec, fontSize: 14, lineHeight: 1.6, margin: 0 }}>
                Tem certeza que deseja excluir <strong style={{ color: C.white }}>{produto.nome}</strong>? Esta ação não pode ser desfeita.
              </p>
            </>
          )}
          {erro && <p style={{ color: C.red, fontSize: 13.5, margin: "14px 0 0" }}>{erro}</p>}
        </div>
        <div style={{ display: "flex", gap: 10, padding: "0 24px 22px" }}>
          <BtnGhost onClick={onClose} style={{ flex: 1 }}>Cancelar</BtnGhost>
          <button onClick={confirmar} disabled={excluindo} style={{
            flex: 1, padding: 10, borderRadius: 12, border: `1px solid ${temNota ? "rgba(245,124,0,0.35)" : "rgba(248,113,113,0.3)"}`,
            background: temNota ? "rgba(245,124,0,0.14)" : "rgba(248,113,113,0.12)", color: temNota ? C.amber : C.red, fontSize: 14.5, fontWeight: 600, cursor: "pointer",
          }}>{excluindo ? (temNota ? "Arquivando..." : "Excluindo...") : temNota ? "Arquivar produto" : "Sim, Excluir"}</button>
        </div>
      </div>
    </div>
  );
}