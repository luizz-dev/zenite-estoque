"use client";

// Destino: src/components/perfil/UsoDoPlano.tsx
import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, BarChart3, ChevronRight, Package, X } from "lucide-react";
import { C } from "@/lib/constants";
import { Card } from "@/components/ui/Card";
import { BtnGhost, BtnIcon, BtnPrimary } from "@/components/ui/Button";
import { ModalCentralizado } from "@/components/ui/ModalCentralizado";
import { useUsoPlano } from "@/lib/planos/useUsoPlano";
import type { UsoPlano, Metrica } from "@/lib/planos/limites";

const corDoUso = ({ usado, limite }: Metrica) => (usado >= limite ? C.red : usado / limite >= 0.8 ? C.amber : C.green);

function situacao(uso: UsoPlano) {
  const pior = Math.max(...[uso.produtos, uso.notasReais, uso.notasTeste].map((m) => m.usado / m.limite));
  if (pior >= 1) return { texto: "Limite atingido", cor: C.red };
  if (pior >= 0.8) return { texto: "Perto do limite", cor: C.amber };
  return { texto: "Dentro do limite", cor: C.green };
}

function Barra({ rotulo, dica, m }: { rotulo: string; dica?: string; m: Metrica }) {
  const pct = Math.min(100, Math.round((m.usado / m.limite) * 100));
  const cor = corDoUso(m);
  return (
    <div style={{ marginBottom: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, flexWrap: "wrap", marginBottom: 6 }}>
        <span style={{ color: C.white, fontSize: 14.5, fontWeight: 500 }}>{rotulo}</span>
        <span style={{ color: cor, fontSize: 14.5, fontWeight: 700 }}>{m.usado} de {m.limite}</span>
      </div>
      <div style={{ height: 8, borderRadius: 99, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
        <div style={{ width: `${pct}%`, height: "100%", borderRadius: 99, background: cor, transition: "width 0.3s" }} />
      </div>
      {dica && <p style={{ color: C.textMuted, fontSize: 13, margin: "5px 0 0" }}>{dica}</p>}
    </div>
  );
}

// Linha compacta (dentro do cartão Assinatura do Perfil) + janela com os detalhes.
export function UsoDoPlano({ aoMudarPlano }: { aoMudarPlano?: () => void }) {
  const { uso } = useUsoPlano();
  const [aberto, setAberto] = useState(false);
  const [hov, setHov] = useState(false);
  if (!uso) return null;

  const estado = situacao(uso);
  const renova = new Date(uso.renovaEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        onMouseEnter={() => setHov(true)}
        onMouseLeave={() => setHov(false)}
        style={{
          width: "100%", marginTop: 14, padding: "12px 14px", borderRadius: 12, cursor: "pointer", textAlign: "left",
          display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap",
          border: `1px solid ${hov ? "rgba(72,55,232,0.5)" : C.border}`, background: hov ? "rgba(72,55,232,0.08)" : C.cardInner,
          transition: "all 0.15s",
        }}
      >
        <span style={{ width: 36, height: 36, borderRadius: 9, background: "rgba(72,55,232,0.15)", display: "flex", alignItems: "center", justifyContent: "center", color: C.purpleText, flexShrink: 0 }}>
          <BarChart3 size={18} />
        </span>
        <span style={{ flex: 1, minWidth: 160 }}>
          <span style={{ display: "block", color: C.white, fontSize: 15, fontWeight: 600 }}>Uso do plano</span>
          <span style={{ display: "block", color: C.textMuted, fontSize: 13.5, marginTop: 2 }}>
            {uso.produtos.usado} de {uso.produtos.limite} produtos · {uso.notasReais.usado + uso.notasTeste.usado} notas no mês
          </span>
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: estado.cor, fontSize: 13.5, fontWeight: 600 }}>
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: estado.cor }} />
          {estado.texto}
        </span>
        <span style={{ color: C.textMuted, display: "flex" }}><ChevronRight size={18} /></span>
      </button>

      {aberto && (
        <ModalCentralizado onClose={() => setAberto(false)} maxWidth={480}>
          <Card>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 18 }}>
              <div>
                <h3 style={{ color: C.white, fontSize: 17, fontWeight: 700, margin: 0 }}>Uso do plano</h3>
                <p style={{ color: C.textMuted, fontSize: 14, margin: "3px 0 0" }}>
                  Plano <strong style={{ color: C.orange }}>{uso.nomePlano}</strong>
                </p>
              </div>
              <BtnIcon onClick={() => setAberto(false)}><X size={16} /></BtnIcon>
            </div>

            <Barra rotulo="Produtos cadastrados" dica="Produtos arquivados não contam." m={uso.produtos} />
            <Barra rotulo="NF-e reais neste mês" m={uso.notasReais} />
            <Barra rotulo="NF-e de teste neste mês" m={uso.notasTeste} />

            <p style={{ color: C.textMuted, fontSize: 13.5, lineHeight: 1.6, margin: "0 0 18px" }}>
              As cotas de notas renovam em <strong style={{ color: C.textSec }}>{renova}</strong>. Notas rejeitadas não gastam cota.
            </p>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, flexWrap: "wrap", borderTop: `1px solid ${C.border}`, paddingTop: 16 }}>
              <BtnGhost onClick={() => setAberto(false)}>Fechar</BtnGhost>
              {aoMudarPlano && (
                <BtnPrimary onClick={() => { setAberto(false); aoMudarPlano(); }}>Mudar de plano</BtnPrimary>
              )}
            </div>
          </Card>
        </ModalCentralizado>
      )}
    </>
  );
}

// Faixa da tela de cadastro de produto: sempre mostra "X de N produtos"; fica amarela a partir de 80% e vermelha no limite.
export function FaixaLimiteProdutos({ uso }: { uso: UsoPlano | null }) {
  if (!uso) return null;
  const m = uso.produtos;
  const cor = corDoUso(m);
  const atingiu = m.usado >= m.limite;
  const alerta = m.usado / m.limite >= 0.8;
  return (
    <div style={{
      borderRadius: 12, padding: "10px 14px", marginBottom: 16, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap",
      border: `1px solid ${alerta ? cor : C.border}`, background: alerta ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.02)",
    }}>
      <span style={{ color: alerta ? cor : C.textMuted, display: "flex" }}>{alerta ? <AlertTriangle size={16} /> : <Package size={16} />}</span>
      <span style={{ color: alerta ? cor : C.textSec, fontSize: 14.5, fontWeight: alerta ? 600 : 400, flex: 1, minWidth: 180 }}>
        {atingiu
          ? `Limite de ${m.limite} produtos do plano ${uso.nomePlano} atingido. Arquive produtos que não usa mais ou faça upgrade para cadastrar novos.`
          : `Produtos cadastrados: ${m.usado} de ${m.limite} (plano ${uso.nomePlano})`}
      </span>
      {atingiu && <Link href="/perfil" style={{ color: C.cyanText, fontSize: 14, fontWeight: 600, textDecoration: "none" }}>Ver planos →</Link>}
    </div>
  );
}