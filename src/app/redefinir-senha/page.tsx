"use client";

// Destino: src/app/redefinir-senha/page.tsx
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { KeyRound, AlertTriangle } from "lucide-react";
import { C } from "@/lib/constants";
import { AuthBackground, AuthSplitCard, AuthField } from "@/components/auth/AuthLayout";
import { BtnPrimary } from "@/components/ui/Button";

export default function RedefinirSenhaPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [senha, setSenha] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token") ?? "");
  }, []);

  const salvar = async () => {
    if (senha.length < 8) return setErro("A senha precisa ter pelo menos 8 caracteres.");
    if (senha !== confirmar) return setErro("As senhas não são iguais.");
    setErro(""); setSalvando(true);
    try {
      const res = await fetch("/api/auth/redefinir-senha", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, senha }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setErro(data.erro || "Não foi possível redefinir a senha.");
      router.push("/login?redefinida=1");
    } catch {
      setErro("Não foi possível conectar ao servidor.");
    } finally {
      setSalvando(false);
    }
  };

  const semToken = token !== null && token === "";

  return (
    <AuthBackground>
      <AuthSplitCard orangeSide="left">
        <h2 style={{ color: C.white, fontSize: 22, fontWeight: 700, margin: "0 0 8px" }}>Criar nova senha</h2>

        {semToken ? (
          <>
            <p style={{ color: "#A8B5D1", fontSize: 13.5, lineHeight: 1.5, margin: "0 0 20px" }}>Este link está incompleto. Peça um novo link de redefinição.</p>
            <Link href="/esqueci-senha" style={{ color: C.cyanText, fontWeight: 600, textDecoration: "none" }}>Pedir novo link →</Link>
          </>
        ) : (
          <>
            <p style={{ color: "#A8B5D1", fontSize: 13.5, lineHeight: 1.5, margin: "0 0 22px" }}>Escolha uma senha nova com pelo menos 8 caracteres.</p>
            <AuthField label="Nova senha" icon={<KeyRound size={14} />} type="password" value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="Mínimo de 8 caracteres" />
            <AuthField label="Repita a nova senha" icon={<KeyRound size={14} />} type="password" value={confirmar} onChange={(e) => setConfirmar(e.target.value)} placeholder="Digite novamente"
              onKeyDown={(e) => e.key === "Enter" && salvar()} />
            {erro && (
              <div style={{ borderRadius: 10, border: "1px solid rgba(248,113,113,0.3)", background: "rgba(248,113,113,0.08)", padding: "9px 12px", marginBottom: 16, color: C.red, fontSize: 12, display: "flex", alignItems: "center", gap: 6 }}>
                <AlertTriangle size={14} /> {erro}
              </div>
            )}
            <BtnPrimary onClick={salvar} disabled={salvando || token === null} style={{ width: "100%", padding: 12 }}>{salvando ? "Salvando..." : "Salvar nova senha"}</BtnPrimary>
            <p style={{ textAlign: "center", color: "#A8B5D1", fontSize: 12.5, margin: "20px 0 0" }}>
              Link expirado? <Link href="/esqueci-senha" style={{ color: C.cyanText, fontWeight: 600, textDecoration: "none" }}>Pedir outro</Link>
            </p>
          </>
        )}
      </AuthSplitCard>
    </AuthBackground>
  );
}