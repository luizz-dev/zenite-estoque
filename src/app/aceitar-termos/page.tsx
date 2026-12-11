"use client";

// Destino: src/app/aceitar-termos/page.tsx
// Mostrada uma vez a quem ainda não aceitou a versão atual dos Termos/Política
// (contas antigas e primeiro acesso com Google). Exige login (o middleware cuida).
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { C } from "@/lib/constants";
import { AuthBackground, AuthSplitCard } from "@/components/auth/AuthLayout";
import { BtnPrimary } from "@/components/ui/Button";

export default function AceitarTermosPage() {
  const router = useRouter();
  const [aceito, setAceito] = useState(false);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [proximo, setProximo] = useState("/dashboard");

  useEffect(() => {
    // Só aceita caminhos internos (evita redirecionar para outro site).
    const p = new URLSearchParams(window.location.search).get("proximo");
    if (p && p.startsWith("/") && !p.startsWith("//")) setProximo(p);
  }, []);

  const continuar = async () => {
    if (!aceito) return setErro("Marque a caixa para aceitar e continuar.");
    setErro(""); setSalvando(true);
    try {
      const r = await fetch("/api/auth/aceitar-termos", { method: "POST" });
      if (!r.ok) throw new Error();
      router.push(proximo);
      router.refresh();
    } catch {
      setErro("Não foi possível registrar o aceite agora. Tente novamente.");
      setSalvando(false);
    }
  };

  const sair = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/login");
    router.refresh();
  };

  return (
    <AuthBackground>
      <AuthSplitCard orangeSide="left">
        <h2 style={{ color: C.white, fontSize: 22, fontWeight: 700, margin: "0 0 10px" }}>Termos e Privacidade</h2>
        <p style={{ color: "#A8B5D1", fontSize: 13.5, lineHeight: 1.6, margin: "0 0 18px" }}>
          Para continuar usando o Zênite, leia e aceite os nossos Termos de Uso e a Política de Privacidade (LGPD). Você só precisa fazer isso uma vez.
        </p>
        <label style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 16, color: "#A8B5D1", fontSize: 13, lineHeight: 1.5, cursor: "pointer" }}>
          <input type="checkbox" checked={aceito} onChange={(e) => { setAceito(e.target.checked); if (e.target.checked) setErro(""); }} style={{ accentColor: C.purple1, marginTop: 3 }} />
          <span>
            Li e aceito os <Link href="/termos" target="_blank" style={{ color: C.cyanText, textDecoration: "none" }}>Termos de Uso</Link> e a{" "}
            <Link href="/privacidade" target="_blank" style={{ color: C.cyanText, textDecoration: "none" }}>Política de Privacidade</Link>.
          </span>
        </label>
        {erro && (
          <div style={{ borderRadius: 10, border: "1px solid rgba(248,113,113,0.3)", background: "rgba(248,113,113,0.08)", padding: "9px 12px", marginBottom: 16, color: C.red, fontSize: 12, display: "flex", alignItems: "center", gap: 6 }}>
            <AlertTriangle size={14} /> {erro}
          </div>
        )}
        <BtnPrimary onClick={continuar} disabled={salvando} style={{ width: "100%", padding: 12 }}>{salvando ? "Salvando..." : "Aceitar e continuar"}</BtnPrimary>
        <button onClick={sair} style={{ display: "block", margin: "14px auto 0", background: "none", border: "none", color: "#A8B5D1", fontSize: 12.5, cursor: "pointer", textDecoration: "underline" }}>Não aceito — sair</button>
      </AuthSplitCard>
    </AuthBackground>
  );
}