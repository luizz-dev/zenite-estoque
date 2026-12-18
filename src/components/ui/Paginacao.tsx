"use client";

// Destino: src/components/ui/Paginacao.tsx
// Paginação única do sistema (estoque, histórico, alertas): páginas numeradas, 20 por página.
// Mostra "Mostrando 1–20 de 87", seta anterior/próxima e reticências quando há muitas páginas.
// Só aparece se houver mais de uma página.
import type { CSSProperties } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { C } from "@/lib/constants";

export const POR_PAGINA = 5;

type Props = {
  pagina: number;
  totalPaginas: number;
  total: number;
  onChange: (pagina: number) => void;
  porPagina?: number;
  style?: CSSProperties;
};

export function Paginacao({ pagina, totalPaginas, total, onChange, porPagina = POR_PAGINA, style }: Props) {
  if (totalPaginas <= 1) return null;

  const atual = Math.min(Math.max(1, pagina), totalPaginas);
  const inicio = (atual - 1) * porPagina + 1;
  const fim = Math.min(atual * porPagina, total);
  const ir = (p: number) => onChange(Math.min(Math.max(1, p), totalPaginas));

  // 1 … 4 5 6 … 20
  const itens = Array.from({ length: totalPaginas }, (_, i) => i + 1)
    .filter((p) => p === 1 || p === totalPaginas || Math.abs(p - atual) <= 1)
    .reduce<(number | "...")[]>((acc, p, i, arr) => {
      if (i > 0 && p - (arr[i - 1] as number) > 1) acc.push("...");
      acc.push(p);
      return acc;
    }, []);

  const botaoSeta = (desligado: boolean): CSSProperties => ({
    display: "flex", alignItems: "center", justifyContent: "center", width: 36, height: 36,
    borderRadius: 8, border: `1px solid ${C.border}`, background: "rgba(255,255,255,0.02)",
    color: desligado ? C.textMuted : C.white, cursor: desligado ? "not-allowed" : "pointer", opacity: desligado ? 0.5 : 1,
  });

  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, ...style }}>
      <p style={{ color: C.textMuted, fontSize: 14, margin: 0 }}>Mostrando {inicio}–{fim} de {total}</p>

      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        <button type="button" onClick={() => ir(atual - 1)} disabled={atual === 1} style={botaoSeta(atual === 1)} aria-label="Página anterior">
          <ChevronLeft size={16} />
        </button>

        {itens.map((p, i) =>
          p === "..." ? (
            <span key={`reticencias-${i}`} style={{ color: C.textMuted, padding: "0 4px" }}>…</span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => ir(p)}
              aria-current={p === atual ? "page" : undefined}
              style={{
                minWidth: 36, height: 36, padding: "0 8px", borderRadius: 8, border: `1px solid ${C.border}`,
                fontSize: 14, fontWeight: 500, cursor: "pointer",
                background: p === atual ? C.purple1 : "rgba(255,255,255,0.02)", color: p === atual ? C.white : C.textSec,
              }}
            >
              {p}
            </button>
          )
        )}

        <button type="button" onClick={() => ir(atual + 1)} disabled={atual === totalPaginas} style={botaoSeta(atual === totalPaginas)} aria-label="Próxima página">
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}