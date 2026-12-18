"use client";

// Destino: src/components/layout/AppShell.tsx
// Casca das páginas internas. No computador: menu lateral fixo à esquerda.
// No celular (até 768px): barra no topo com a logo e o nome da página à esquerda e, à direita,
// o sino de notificações e o botão ☰; o menu abre por cima, deslizando da esquerda.
// Quem esconde/mostra cada parte é o CSS (globals.css, bloco "Responsivo"), então não há "piscada" na tela.
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Menu } from "lucide-react";
import { C } from "@/lib/constants";
import { useApp } from "@/context/AppContext";
import { Sidebar } from "@/components/layout/Sidebar";

// Nome curto da página para a barra do celular.
function tituloDaPagina(pathname: string): string {
  if (pathname.startsWith("/dashboard")) return "Dashboard";
  if (pathname.startsWith("/estoque/cadastro")) return "Cadastrar Itens";
  if (pathname.startsWith("/estoque")) return "Estoque";
  if (pathname.startsWith("/alertas")) return "Alertas";
  if (pathname.startsWith("/contas")) return "Contas Fixas";
  if (pathname.startsWith("/historico")) return "Histórico";
  if (pathname.startsWith("/ajuda")) return "Como Utilizar";
  if (pathname.startsWith("/perfil/dados-fiscais")) return "Dados Fiscais";
  if (pathname.startsWith("/perfil")) return "Perfil";
  return "";
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { naoLidas } = useApp();
  const [aberto, setAberto] = useState(false);

  // Trocou de página: fecha o menu.
  useEffect(() => { setAberto(false); }, [pathname]);

  // Esc fecha o menu.
  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (e: KeyboardEvent) => { if (e.key === "Escape") setAberto(false); };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [aberto]);

  const botaoQuadrado = {
    width: 42, height: 42, borderRadius: 10, border: `1px solid ${C.border}`, background: C.card, color: C.white,
    display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0,
  } as const;

  return (
    <div className="zn-shell" style={{ background: C.bg }}>
      <header className="zn-mobile-bar" style={{ background: C.sidebar, borderBottom: `1px solid ${C.border}`, justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <div style={{ width: 48, height: 44, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, overflow: "hidden" }}>
            <img
              src="/img-icon/logo_principal_branco_zenite.png"
              alt="Logo Zênite"
              style={{ width: "200%", height: "100%", objectFit: "contain" }}
            />
          </div>
          <span style={{ color: C.white, fontSize: 17, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>
            {tituloDaPagina(pathname)}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
          <Link href="/alertas" aria-label="Alertas" style={{ ...botaoQuadrado, color: C.textSec, position: "relative", textDecoration: "none" }}>
            <Bell size={20} />
            {naoLidas > 0 && (
              <span style={{
                position: "absolute", top: -5, right: -5, minWidth: 18, height: 18, borderRadius: 999, background: C.orange,
                color: C.white, fontSize: 10.5, fontWeight: 600, padding: "0 5px", display: "flex", alignItems: "center",
                justifyContent: "center", border: `2px solid ${C.sidebar}`,
              }}>{naoLidas > 9 ? "9+" : naoLidas}</span>
            )}
          </Link>
          <button type="button" onClick={() => setAberto(true)} aria-label="Abrir menu" aria-expanded={aberto} style={botaoQuadrado}>
            <Menu size={20} />
          </button>
        </div>
      </header>

      <div className="zn-sidebar-wrap" data-aberto={aberto}>
        <Sidebar aoNavegar={() => setAberto(false)} />
      </div>
      {aberto && <div className="zn-menu-backdrop" onClick={() => setAberto(false)} aria-hidden="true" />}

      <main className="zn-main" style={{ flex: 1, overflowY: "auto", padding: "28px 32px", minWidth: 0 }}>
        {children}
      </main>
    </div>
  );
}