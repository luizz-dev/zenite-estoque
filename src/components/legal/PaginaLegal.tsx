// Destino: src/components/legal/PaginaLegal.tsx
// Casca visual das páginas legais (Termos de Uso e Política de Privacidade). Abre com ou sem login.
import type { ReactNode } from "react";
import Link from "next/link";
import { C } from "@/lib/constants";
import { DATA_TERMOS } from "@/lib/legal/termos";

export function PaginaLegal({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div style={{ minHeight: "100vh", background: C.bg, padding: "32px 16px" }}>
      <div style={{ maxWidth: 820, margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 8 }}>
          <Link href="/login" style={{ color: C.cyanText, textDecoration: "none", fontSize: 14 }}>← Voltar</Link>
          <div style={{ display: "flex", gap: 16, fontSize: 14 }}>
            <Link href="/termos" style={{ color: C.textSec, textDecoration: "none" }}>Termos de Uso</Link>
            <Link href="/privacidade" style={{ color: C.textSec, textDecoration: "none" }}>Política de Privacidade</Link>
          </div>
        </div>
        <article style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: "28px 32px", color: C.textSec, fontSize: 15, lineHeight: 1.7 }}>
          <h1 style={{ color: C.white, fontSize: 26, fontWeight: 700, margin: "0 0 4px" }}>{titulo}</h1>
          <p style={{ color: C.textMuted, fontSize: 13.5, margin: "0 0 24px" }}>Última atualização: {DATA_TERMOS}</p>
          {children}
        </article>
      </div>
    </div>
  );
}

export const H2 = ({ children }: { children: ReactNode }) => (
  <h2 style={{ color: C.white, fontSize: 18, fontWeight: 700, margin: "26px 0 8px" }}>{children}</h2>
);
export const P = ({ children }: { children: ReactNode }) => <p style={{ margin: "0 0 10px" }}>{children}</p>;
export const UL = ({ children }: { children: ReactNode }) => <ul style={{ margin: "0 0 10px", paddingLeft: 22 }}>{children}</ul>;