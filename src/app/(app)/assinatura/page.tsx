"use client";

// Destino: src/app/(app)/assinatura/page.tsx
// Tela mostrada quando a assinatura está CANCELADA (o layout redireciona para cá e
// bloqueia o resto do sistema). Os dados da conta continuam salvos: a pessoa só
// escolhe um plano e paga de novo para voltar de onde parou.
// O pagamento ainda é simulado (ver comentário em /api/assinatura).
import { useEffect, useState } from "react";
import { Lock, Check, CreditCard, LogOut } from "lucide-react";
import { C, PLANOS_ASSINATURA, infoPlano, type PeriodoPlano } from "@/lib/constants";
import { brl } from "@/lib/utils";
import { Card } from "@/components/ui/Card";
import { BtnPrimary, BtnGhost } from "@/components/ui/Button";
import { SeletorPlano } from "@/components/perfil/SeletorPlano";

type AssinaturaApi = { plano: string; status: "ativa" | "cancelada" };

export default function AssinaturaPage() {
  const [assinatura, setAssinatura] = useState<AssinaturaApi | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [tier, setTier] = useState("zenite");
  const [periodo, setPeriodo] = useState<PeriodoPlano>("mensal");
  const [pagando, setPagando] = useState(false);
  const [pago, setPago] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    fetch("/api/assinatura")
      .then((r) => (r.ok ? r.json() : null))
      .then((a: AssinaturaApi | null) => {
        if (a?.status === "ativa") { window.location.replace("/dashboard"); return; }
        if (a) {
          const info = infoPlano(a.plano);
          setTier(info.tier);
          setPeriodo(info.periodo);
        }
        setAssinatura(a);
      })
      .catch(() => {})
      .finally(() => setCarregando(false));
  }, []);

  const planoSelecionado = PLANOS_ASSINATURA.find((p) => p.tier === tier && p.periodo === periodo)!;

  const pagar = async () => {
    if (pagando) return;
    setErro("");
    setPagando(true);
    // Pagamento simulado: espera um instante e reativa a assinatura no plano escolhido.
    const [res] = await Promise.all([
      fetch("/api/assinatura", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "trocar-plano", plano: planoSelecionado.v }),
      }).catch(() => null),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
    if (!res || !res.ok) {
      const data = res ? await res.json().catch(() => ({})) : {};
      setPagando(false);
      return setErro(data.erro || "Não foi possível confirmar o pagamento. Tente de novo.");
    }
    setPago(true);
    setTimeout(() => window.location.assign("/dashboard"), 1400);
  };

  const sair = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    window.location.assign("/login");
  };

  if (carregando) {
    return <div style={{ color: C.textMuted, padding: 32, fontSize: 14 }}>Carregando...</div>;
  }

  if (!assinatura) {
    return (
      <div style={{ color: C.red, padding: 32, fontSize: 14, display: "flex", flexDirection: "column", gap: 14, alignItems: "flex-start" }}>
        Não foi possível carregar sua assinatura.
        <BtnGhost icon={<LogOut size={16} />} onClick={sair}>Sair da conta</BtnGhost>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100%", display: "flex", alignItems: "center", justifyContent: "center", padding: "32px 16px" }}>
      <div style={{ width: "100%", maxWidth: 600 }}>
        <Card>
          {pago ? (
            <div style={{ textAlign: "center", padding: "28px 0" }}>
              <div style={{ width: 64, height: 64, borderRadius: "50%", margin: "0 auto 16px", display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(74,222,128,0.12)", border: `2px solid ${C.green}`, color: C.green }}>
                <Check size={30} />
              </div>
              <h2 style={{ color: C.white, fontSize: 20, fontWeight: 700, margin: "0 0 6px" }}>Pagamento confirmado!</h2>
              <p style={{ color: C.textMuted, fontSize: 14, margin: 0 }}>Seu acesso foi liberado. Redirecionando para o dashboard...</p>
            </div>
          ) : (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 6 }}>
                <div style={{ width: 46, height: 46, borderRadius: 12, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(245,124,0,0.12)", border: "1px solid rgba(245,124,0,0.3)", color: C.orange }}>
                  <Lock size={22} />
                </div>
                <div>
                  <h1 style={{ color: C.white, fontSize: 20, fontWeight: 700, margin: 0 }}>Sua assinatura está cancelada</h1>
                  <p style={{ color: C.textMuted, fontSize: 13.5, margin: "3px 0 0" }}>Último plano: {infoPlano(assinatura.plano).l}</p>
                </div>
              </div>
              <p style={{ color: C.textSec, fontSize: 14, lineHeight: 1.6, margin: "14px 0 20px" }}>
                Seus produtos, notas e histórico continuam salvos. Escolha um plano e confirme o pagamento para voltar a usar o Zênite de onde parou.
              </p>

              <SeletorPlano tier={tier} periodo={periodo} onTier={setTier} onPeriodo={setPeriodo} planoAtual={infoPlano(assinatura.plano).v} />

              <div style={{ borderRadius: 10, border: `1px solid ${C.border}`, background: C.cardInner, padding: "10px 14px", display: "flex", alignItems: "center", gap: 10, margin: "16px 0" }}>
                <span style={{ color: C.textMuted, display: "flex" }}><CreditCard size={14} /></span>
                <p style={{ color: C.textMuted, fontSize: 12, margin: 0 }}>Cobrança simulada neste protótipo — nenhum pagamento real é processado.</p>
              </div>

              {erro && (
                <div style={{ borderRadius: 10, border: "1px solid rgba(248,113,113,0.3)", background: "rgba(248,113,113,0.08)", padding: "9px 12px", marginBottom: 14, color: C.red, fontSize: 13 }}>
                  {erro}
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", borderTop: `1px solid ${C.border}`, paddingTop: 16 }}>
                <BtnGhost icon={<LogOut size={16} />} onClick={sair} disabled={pagando}>Sair da conta</BtnGhost>
                <BtnPrimary icon={<Check size={16} />} onClick={pagar} disabled={pagando} style={{ flex: "1 1 220px" }}>
                  {pagando ? "Processando pagamento..." : `Pagar ${brl(planoSelecionado.valor)} e reativar`}
                </BtnPrimary>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}