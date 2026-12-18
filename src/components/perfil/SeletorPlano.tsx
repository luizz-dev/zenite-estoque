"use client";

import { C, PLANOS_ASSINATURA, PLANO_TIERS, DESCONTO_ANUAL_PCT, type PeriodoPlano } from "@/lib/constants";
import { brl } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";

// Escolha de plano: alternador Mensal/Anual + cards do Zênite Lite e do Zênite.
// Usado no modal "Sua Assinatura" (Perfil) e na tela de assinatura cancelada.
export function SeletorPlano({ tier, periodo, onTier, onPeriodo, planoAtual }: {
  tier: string;
  periodo: PeriodoPlano;
  onTier: (t: string) => void;
  onPeriodo: (p: PeriodoPlano) => void;
  planoAtual?: string; // código do plano atual: ganha a marca "Atual"
}) {
  return (
    <>
      <div style={{ display: "flex", gap: 4, padding: 4, borderRadius: 12, background: C.cardInner, border: `1px solid ${C.border}`, marginBottom: 14 }}>
        {([["mensal", "Mensal"], ["anual", "Anual"]] as const).map(([v, l]) => {
          const ativo = periodo === v;
          return (
            <button key={v} type="button" onClick={() => onPeriodo(v)} style={{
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

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
        {PLANO_TIERS.map((t) => {
          const p = PLANOS_ASSINATURA.find((x) => x.tier === t.id && x.periodo === periodo)!;
          const ativo = tier === t.id;
          const isAtual = p.v === planoAtual;
          return (
            <button key={t.id} type="button" onClick={() => onTier(t.id)} style={{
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
    </>
  );
}