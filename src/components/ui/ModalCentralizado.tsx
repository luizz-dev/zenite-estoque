"use client";

// Destino: src/components/ui/ModalCentralizado.tsx
// Modal renderizado direto no <body>: centraliza no meio da tela (vertical e horizontal) e cobre a
// página inteira, exceto a barra lateral esquerda. Quem usa desenha o "cartão" dentro dele.
//  - protegido: não fecha ao clicar fora nem com Esc (use em formulários, para ninguém perder o que digitou,
//    e enquanto estiver enviando dados). O botão X / Cancelar do próprio modal continua fechando.
import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

const LARGURA_SIDEBAR = 280;

type Props = {
  onClose: () => void;
  maxWidth?: number;
  children: ReactNode;
  protegido?: boolean;
};

export function ModalCentralizado({ onClose, maxWidth = 460, children, protegido = false }: Props) {
  useEffect(() => {
    if (protegido) return;
    const aoTeclar = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [onClose, protegido]);

  return createPortal(
    <div
      className="zn-modal-backdrop"
      style={{ position: "fixed", top: 0, right: 0, bottom: 0, left: LARGURA_SIDEBAR, background: "rgba(5,10,20,0.65)", backdropFilter: "blur(3px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 60, padding: 16 }}
      // mouseDown (e não click): selecionar texto dentro de um campo e soltar o mouse fora não fecha o modal.
      onMouseDown={(e) => { if (!protegido && e.target === e.currentTarget) onClose(); }}
    >
      <div className="zn-modal-enter" style={{ width: "100%", maxWidth, maxHeight: "calc(100vh - 32px)", overflowY: "auto" }}>
        {children}
      </div>
    </div>,
    document.body
  );
}