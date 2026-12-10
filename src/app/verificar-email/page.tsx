"use client";

// Destino: src/app/verificar-email/page.tsx
import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import { C } from "@/lib/constants";
import { AuthBackground, AuthSplitCard } from "@/components/auth/AuthLayout";

export default function VerificarEmailPage() {
  const [estado, setEstado] = useState<"verificando" | "ok" | "erro">("verificando");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) { setEstado("erro"); setMsg("Este link está incompleto."); return; }
    (async () => {
      try {
        const res = await fetch("/api/auth/verificar-email", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) setEstado("ok");
        else { setEstado("erro"); setMsg(data.erro || "Não foi possível confirmar o e-mail."); }
      } catch {
        setEstado("erro"); setMsg("Não foi possível conectar ao servidor.");
      }
    })();
  }, []);

  return (
    <AuthBackground>
      <AuthSplitCard orangeSide="left">
        {estado === "verificando" && (
          <p style={{ color: "#A8B5D1", fontSize: 15, display: "flex", alignItems: "center", gap: 8, margin: 0 }}><Loader2 size={18} /> Confirmando seu e-mail…</p>
        )}
        {estado === "ok" && (
          <>
            <div style={{ color: C.green, marginBottom: 12 }}><CheckCircle2 size={36} /></div>
            <h2 style={{ color: C.white, fontSize: 22, fontWeight: 700, margin: "0 0 8px" }}>E-mail confirmado!</h2>
            <p style={{ color: "#A8B5D1", fontSize: 14, lineHeight: 1.5, margin: "0 0 22px" }}>Tudo certo: agora você já pode emitir notas fiscais.</p>
            <Link href="/dashboard" style={{ color: C.cyanText, fontWeight: 600, textDecoration: "none" }}>Ir para o sistema →</Link>
          </>
        )}
        {estado === "erro" && (
          <>
            <div style={{ color: C.amber, marginBottom: 12 }}><AlertTriangle size={36} /></div>
            <h2 style={{ color: C.white, fontSize: 22, fontWeight: 700, margin: "0 0 8px" }}>Não foi possível confirmar</h2>
            <p style={{ color: "#A8B5D1", fontSize: 14, lineHeight: 1.5, margin: "0 0 8px" }}>{msg}</p>
            <p style={{ color: C.textMuted, fontSize: 13, lineHeight: 1.5, margin: "0 0 22px" }}>
              Se você já confirmou antes, está tudo certo. Se não, entre no sistema e use o botão &quot;Reenviar e-mail&quot; na faixa de aviso.
            </p>
            <Link href="/dashboard" style={{ color: C.cyanText, fontWeight: 600, textDecoration: "none" }}>Ir para o sistema →</Link>
          </>
        )}
      </AuthSplitCard>
    </AuthBackground>
  );
}