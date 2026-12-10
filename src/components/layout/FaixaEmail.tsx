"use client";

// Destino: src/components/layout/FaixaEmail.tsx
// Faixa "Confirme seu e-mail" no topo do app, com botão para reenviar o link.
import { useCallback, useEffect, useState } from "react";
import { MailWarning } from "lucide-react";
import { C } from "@/lib/constants";

export function FaixaEmail() {
  const [email, setEmail] = useState<string | null>(null); // só preenchido quando NÃO verificado
  const [estado, setEstado] = useState<"parado" | "enviando" | "enviado" | "erro">("parado");
  const [msg, setMsg] = useState("");

  const checar = useCallback(async () => {
    try {
      const r = await fetch("/api/auth/me", { cache: "no-store" });
      if (!r.ok) return;
      const { usuario } = await r.json();
      setEmail(usuario && usuario.emailVerificado === false ? String(usuario.email) : null);
    } catch {
      /* sem rede: a faixa de conexão já avisa */
    }
  }, []);

  useEffect(() => {
    checar();
    // Se a pessoa confirmou em outra aba, a faixa some ao voltar para esta.
    const aoFocar = () => checar();
    window.addEventListener("focus", aoFocar);
    return () => window.removeEventListener("focus", aoFocar);
  }, [checar]);

  const reenviar = async () => {
    setEstado("enviando"); setMsg("");
    try {
      const r = await fetch("/api/auth/verificar-email/enviar", { method: "POST" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setEstado("erro"); setMsg(j.erro || "Não foi possível enviar agora."); return; }
      if (j.jaVerificado) { setEmail(null); return; }
      setEstado("enviado");
    } catch {
      setEstado("erro"); setMsg("Não foi possível enviar agora. Verifique sua conexão.");
    }
  };

  if (!email) return null;

  return (
    <div role="status" style={{
      display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 18, padding: "12px 16px",
      borderRadius: 12, border: "1px solid rgba(255,169,77,0.35)", background: "rgba(255,169,77,0.10)",
    }}>
      <span style={{ color: C.amber, display: "flex" }}><MailWarning size={20} /></span>
      <div style={{ flex: 1, minWidth: 220 }}>
        <p style={{ color: C.amber, fontSize: 14.5, fontWeight: 700, margin: 0 }}>Confirme seu e-mail</p>
        <p style={{ color: C.textSec, fontSize: 13, margin: "2px 0 0" }}>
          {estado === "enviado"
            ? `Enviamos um novo link para ${email}. Confira também a caixa de spam.`
            : estado === "erro"
              ? msg
              : `Enviamos um link para ${email}. Enquanto não confirmar, você não consegue emitir notas fiscais.`}
        </p>
      </div>
      <button type="button" onClick={reenviar} disabled={estado === "enviando" || estado === "enviado"} style={{
        background: "transparent", border: `1px solid ${C.amber}`, color: C.amber, borderRadius: 9, padding: "7px 14px",
        fontSize: 13.5, fontWeight: 600, cursor: estado === "enviando" || estado === "enviado" ? "default" : "pointer",
        opacity: estado === "enviando" || estado === "enviado" ? 0.6 : 1,
      }}>{estado === "enviando" ? "Enviando..." : estado === "enviado" ? "Enviado" : "Reenviar e-mail"}</button>
    </div>
  );
}