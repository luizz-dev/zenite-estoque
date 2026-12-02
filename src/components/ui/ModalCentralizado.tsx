"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";

// Largura da barra lateral do app: o fundo escuro cobre a página inteira, menos ela.
const LARGURA_SIDEBAR = 280;

// Modal renderizado direto no <body>, centralizado na tela (vertical e horizontal).
// Renderizar no body evita que ele fique preso à área da página, que tem animação.
export function ModalCentralizado({ onClose, maxWidth = 460, children }: { onClose: () => void; maxWidth?: number; children: ReactNode }) {
  return createPortal(
    <div
      className="zn-modal-backdrop"
      style={{ position: "fixed", top: 0, right: 0, bottom: 0, left: LARGURA_SIDEBAR, background: "rgba(5,10,20,0.65)", backdropFilter: "blur(3px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 60, padding: 16 }}
      onClick={onClose}
    >
      <div className="zn-modal-enter" style={{ width: "100%", maxWidth, maxHeight: "calc(100vh - 32px)", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>,
    document.body
  );
}