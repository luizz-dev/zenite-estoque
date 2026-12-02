"use client";

import { useState } from "react";
import { X, Check, AlertTriangle, CreditCard } from "lucide-react";
import { C, PLANOS_ASSINATURA, PLANO_TIERS, DESCONTO_ANUAL_PCT, infoPlano, type PeriodoPlano } from "@/lib/constants";
import { brl } from "@/lib/utils";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { BtnPrimary, BtnGhost, BtnIcon } from "@/components/ui/Button";
import { ModalCentralizado } from "@/components/ui/ModalCentralizado";
import { useApp } from "@/context/AppContext";

export function ModalAssinatura({ onClose, modoInicial = "plano" }: { onClose: () => void; modoInicial?: "plano" | "cancelar" }) {
  const { assinatura, trocarPlano, cancelarAssinatura, reativarAssinatura } = useApp();
  const atual = infoPlano(assinatura?.plano);
  const [confirmandoCancelamento, setConfirmandoCancelamento] = useState(modoInicial === "cancelar");
  const [tier, setTier] = useState<string>(atual.tier);
  const [periodo, setPeriodo] = useState<PeriodoPlano>(atual.periodo);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  const planoSelecionado = PLANOS_ASSINATURA.find((p) => p.tier === tier && p.periodo === periodo)!;
  const mudou = planoSelecionado.v !== atual.v;

  const trocarDePlano = async () => {
    setErro(""); setSalvando(true);
    const r = await trocarPlano(planoSelecionado.v);
    setSalvando(false);
    if (!r.ok) setErro(r.erro || "Erro ao trocar de plano.");
    else onClose();
  };

  const confirmarCancelamento = async () => {
    setErro(""); setSalvando(true);
    const r = await cancelarAssinatura();
    setSalvando(false);
    if (!r.ok) setErro(r.erro || "Erro ao cancelar a assinatura.");
    else onClose();
  };

  const reativar = async () => {
    setErro(""); setSalvando(true);
    const r = await reativarAssinatura();
    setSalvando(false);
    if (!r.ok) setErro(r.erro || "Erro ao reativar a assinatura.");
    else onClose();
  };

  if (confirmandoCancelamento) {
    return (
      <ModalCentralizado onClose={onClose} maxWidth={420}>
        <Card>
          <div style={{ width: 52, height: 52, borderRadius: 14, background: "rgba(248,113,113,0.12)", border: "1px solid rgba(248,113,113,0.25)", display: "flex", alignItems: "center", justifyContent: "center", color: C.red, marginBottom: 16 }}>
            <AlertTriangle size={22} />
          </div>
          <h3 style={{ color: C.white, fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Cancelar assinatura?</h3>
          <p style={{ color: C.textSec, fontSize: 13, lineHeight: 1.6, margin: "0 0 20px" }}>
            Você perde acesso às funcionalidades do Zênite ao fim do período já pago. Seus dados continuam salvos e você pode reativar quando quiser.
          </p>
          {erro && <p style={{ color: C.red, fontSize: 12.5, margin: "0 0 14px" }}>{erro}</p>}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <BtnGhost onClick={() => setConfirmandoCancelamento(false)}>Voltar</BtnGhost>
            <BtnPrimary style={{ background: C.red, boxShadow: "0 4px 16px rgba(248,113,113,0.28)" }} onClick={confirmarCancelamento} disabled={salvando}>
              {salvando ? "Cancelando..." : "Confirmar Cancelamento"}
            </BtnPrimary>
          </div>
        </Card>
      </ModalCentralizado>
    );
  }

  return (
    <ModalCentralizado onClose={onClose} maxWidth={540}>
      <Card>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
          <h3 style={{ color: C.white, fontSize: 16, fontWeight: 700, margin: 0 }}>Sua Assinatura</h3>
          <BtnIcon onClick={onClose}><X size={16} /></BtnIcon>
        </div>
        <p style={{ color: C.textMuted, fontSize: 12.5, margin: "0 0 18px" }}>
          Plano atual: <strong style={{ color: C.white }}>{atual.l}</strong>{" "}
          {assinatura?.status === "cancelada" ? <Badge tone="red">Cancelada</Badge> : <Badge tone="green">Ativa</Badge>}
        </p>

        {/* Mensal / Anual */}
        <div style={{ display: "flex", gap: 4, padding: 4, borderRadius: 12, background: C.cardInner, border: `1px solid ${C.border}`, marginBottom: 14 }}>
          {([["mensal", "Mensal"], ["anual", "Anual"]] as const).map(([v, l]) => {
            const ativo = periodo === v;
            return (
              <button key={v} type="button" onClick={() => setPeriodo(v)} style={{
                flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "9px 12px", borderRadius: 9, border: "none", cursor: "pointer",
                fontSize: 14, fontWeight: 600, background: ativo ? C.purple1 : "transparent", color: ativo ? C.white : C.textSec,
              }}>
                {l}
                {v === "anual" && (
                  <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 7px", borderRadius: 20, background: "rgba(74,222,128,0.15)", color: C.green, border: "1px solid rgba(74,222,128,0.3)" }}>
                    −{DESCONTO_ANUAL_PCT}%
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Zênite Lite / Zênite */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
          {PLANO_TIERS.map((t) => {
            const p = PLANOS_ASSINATURA.find((x) => x.tier === t.id && x.periodo === periodo)!;
            const ativo = tier === t.id;
            const isAtual = p.v === atual.v;
            return (
              <button key={t.id} type="button" onClick={() => setTier(t.id)} style={{
                textAlign: "left", padding: 16, borderRadius: 14, cursor: "pointer", display: "flex", flexDirection: "column", gap: 6,
                border: `1.5px solid ${ativo ? C.purple1 : C.border}`,
                background: ativo ? "rgba(72,55,232,0.12)" : "rgba(255,255,255,0.02)",
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <span style={{ color: ativo ? C.purpleText : C.white, fontSize: 14.5, fontWeight: 700 }}>{t.nome}</span>
                  {isAtual && <Badge tone="cyan">Atual</Badge>}
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
                  <span style={{ color: C.white, fontSize: 22, fontWeight: 700 }}>{brl(p.valor)}</span>
                  <span style={{ color: C.textMuted, fontSize: 12.5 }}>{periodo === "anual" ? "/ano" : "/mês"}</span>
                </div>
                <span style={{ color: periodo === "anual" ? C.green : C.textMuted, fontSize: 12, lineHeight: 1.5 }}>{p.sub}</span>
              </button>
            );
          })}
        </div>

        <div style={{ borderRadius: 10, border: `1px solid ${C.border}`, background: C.cardInner, padding: "10px 14px", display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}>
          <span style={{ color: C.textMuted, display: "flex" }}><CreditCard size={14} /></span>
          <p style={{ color: C.textMuted, fontSize: 11.5, margin: 0 }}>Cobrança simulada neste protótipo — nenhum pagamento real é processado.</p>
        </div>

        {erro && <p style={{ color: C.red, fontSize: 12.5, margin: "0 0 14px" }}>{erro}</p>}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, borderTop: `1px solid ${C.border}`, paddingTop: 16 }}>
          {assinatura?.status === "cancelada" ? (
            <BtnGhost onClick={reativar} disabled={salvando}>{salvando ? "Reativando..." : "Reativar assinatura"}</BtnGhost>
          ) : (
            <BtnGhost style={{ color: C.red }} onClick={() => setConfirmandoCancelamento(true)}>Cancelar assinatura</BtnGhost>
          )}
          <BtnPrimary icon={<Check size={15} />} onClick={trocarDePlano} disabled={salvando || !mudou}>
            {salvando ? "Salvando..." : mudou ? `Confirmar ${planoSelecionado.l}` : "Confirmar Plano"}
          </BtnPrimary>
        </div>
      </Card>
    </ModalCentralizado>
  );
}