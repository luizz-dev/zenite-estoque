"use client";

// Destino: src/components/perfil/ModalEditarNome.tsx
import { useState } from "react";
import { createPortal } from "react-dom";
import { X, AlertTriangle, User } from "lucide-react";
import { C } from "@/lib/constants";
import { Input, FieldLabel } from "@/components/ui/Input";
import { BtnPrimary, BtnGhost, BtnIcon } from "@/components/ui/Button";
import { useApp } from "@/context/AppContext";
import type { Usuario } from "@/lib/types";

const MAX = 60;
const LARGURA_SIDEBAR = 280; // mesma largura da Sidebar: o fundo escuro cobre todo o resto da tela

export function ModalEditarNome({ onClose }: { onClose: () => void }) {
  const { usuario, definirUsuario } = useApp();
  const [nome, setNome] = useState(usuario?.nome ?? "");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  const salvar = async () => {
    const limpo = nome.trim().replace(/\s+/g, " ");
    if (limpo.length < 2) return setErro("O nome precisa ter pelo menos 2 caracteres.");
    if (limpo === usuario?.nome) return onClose();
    setErro("");
    setSalvando(true);
    try {
      const res = await fetch("/api/auth/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nome: limpo }) });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.erro || "Não foi possível alterar o nome.");
      definirUsuario(data.usuario as Usuario);
      onClose();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível alterar o nome.");
    } finally {
      setSalvando(false);
    }
  };

  // Portal: a página tem uma animação com transform, que prende elementos "fixed" dentro dela.
  // Renderizando direto no <body> o fundo escuro cobre a tela inteira (menos a barra lateral).
  return createPortal(
    <div style={{ position: "fixed", top: 0, right: 0, bottom: 0, left: LARGURA_SIDEBAR, background: "rgba(0,0,0,0.65)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 20 }}>
      <div style={{ background: C.sidebar, border: `1px solid ${C.border}`, borderRadius: 20, width: "100%", maxWidth: 420, overflow: "hidden" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "18px 22px", borderBottom: `1px solid ${C.border}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 38, height: 38, borderRadius: 9, background: "rgba(72,55,232,0.18)", display: "flex", alignItems: "center", justifyContent: "center", color: C.purpleText }}>
              <User size={18} />
            </div>
            <div>
              <p style={{ color: C.white, fontSize: 16, fontWeight: 700, margin: 0 }}>Alterar nome</p>
              <p style={{ color: C.textMuted, fontSize: 14, margin: 0 }}>Como você aparece no sistema</p>
            </div>
          </div>
          <BtnIcon onClick={onClose}><X size={16} /></BtnIcon>
        </div>

        <div style={{ padding: "20px 22px", display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <FieldLabel>Nome de usuário</FieldLabel>
            <Input
              value={nome}
              onChange={(e) => setNome(e.target.value.slice(0, MAX))}
              onKeyDown={(e) => { if (e.key === "Enter") salvar(); }}
              placeholder="Seu nome"
              autoFocus
              maxLength={MAX}
            />
            <p style={{ color: C.textMuted, fontSize: 13.5, margin: "5px 0 0", textAlign: "right" }}>{nome.length}/{MAX}</p>
          </div>

          {erro && (
            <div style={{ borderRadius: 12, border: "1px solid rgba(248,113,113,0.3)", background: "rgba(248,113,113,0.08)", padding: "11px 14px", display: "flex", alignItems: "center", gap: 8, color: C.red, fontSize: 13.5, fontWeight: 500 }}>
              <AlertTriangle size={15} /> {erro}
            </div>
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, padding: "14px 22px", borderTop: `1px solid ${C.border}` }}>
          <BtnGhost onClick={onClose}>Cancelar</BtnGhost>
          <BtnPrimary onClick={salvar} disabled={salvando}>{salvando ? "Salvando..." : "Salvar"}</BtnPrimary>
        </div>
      </div>
    </div>,
    document.body
  );
}