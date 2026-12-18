"use client";

// Destino: src/components/layout/StatusConexao.tsx
// Monitora (1) a internet do navegador, (2) o emissor de NF-e e (3) a SEFAZ.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { WifiOff, AlertTriangle, ServerOff, X } from "lucide-react";
import { C } from "@/lib/constants";

export type EstadoConexao = "verificando" | "sem-internet" | "emissor-fora" | "sefaz-fora" | "ok" | "simulado" | "indefinido";

type Servico = { emissor: boolean; modo: "simulado" | "real" | null; ambiente: string | null; sefaz: string; mensagem?: string };

type Valor = { estado: EstadoConexao; ambiente: string | null; mensagem?: string };

const Ctx = createContext<Valor>({ estado: "verificando", ambiente: null });
export const useConexao = () => useContext(Ctx);

const INTERVALO_MS = 60_000;

export function StatusProvider({ children }: { children: ReactNode }) {
  const [online, setOnline] = useState(true);
  const [servico, setServico] = useState<Servico | null>(null);
  const [falhouApp, setFalhouApp] = useState(false);
  const emVoo = useRef(false);

  const checar = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) { setOnline(false); return; }
    if (emVoo.current) return;
    emVoo.current = true;
    try {
      const r = await fetch("/api/status-nfe", { cache: "no-store", signal: AbortSignal.timeout(20000) });
      if (r.ok) {
        setServico(await r.json());
        setFalhouApp(false);
        setOnline(true);
      } else if (r.status !== 401) {
        setFalhouApp(true);
      }
    } catch {
      // O navegador diz que há rede, mas nem o nosso servidor respondeu: conexão ruim/instável.
      setFalhouApp(true);
      if (!navigator.onLine) setOnline(false);
    } finally {
      emVoo.current = false;
    }
  }, []);

  useEffect(() => {
    setOnline(navigator.onLine);
    const aoVoltar = () => { setOnline(true); checar(); };
    const aoCair = () => setOnline(false);
    const aoFicarVisivel = () => { if (document.visibilityState === "visible") checar(); };
    window.addEventListener("online", aoVoltar);
    window.addEventListener("offline", aoCair);
    document.addEventListener("visibilitychange", aoFicarVisivel);
    checar();
    const t = setInterval(checar, INTERVALO_MS);
    return () => {
      window.removeEventListener("online", aoVoltar);
      window.removeEventListener("offline", aoCair);
      document.removeEventListener("visibilitychange", aoFicarVisivel);
      clearInterval(t);
    };
  }, [checar]);

  const valor = useMemo<Valor>(() => {
    if (!online) return { estado: "sem-internet", ambiente: null };
    if (falhouApp) return { estado: "sem-internet", ambiente: null, mensagem: "A conexão com o servidor do Zênite está instável." };
    if (!servico) return { estado: "verificando", ambiente: null };
    if (!servico.emissor) return { estado: "emissor-fora", ambiente: null, mensagem: servico.mensagem };
    if (servico.sefaz === "offline") return { estado: "sefaz-fora", ambiente: servico.ambiente, mensagem: servico.mensagem };
    if (servico.sefaz === "simulado") return { estado: "simulado", ambiente: servico.ambiente };
    if (servico.sefaz === "online") return { estado: "ok", ambiente: servico.ambiente };
    return { estado: "indefinido", ambiente: servico.ambiente, mensagem: servico.mensagem };
  }, [online, falhouApp, servico]);

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

// Aviso de problema (null quando está tudo bem). Usado pela faixa, pelo popup do celular e pela página de Alertas.
export type AvisoConexao = { cor: string; bg: string; icone: ReactNode; titulo: string; texto: string; tone: "amber" | "red" };

export function avisoDoEstado(estado: EstadoConexao, mensagem?: string): AvisoConexao | null {
  if (estado === "sem-internet") {
    return {
      cor: C.red, bg: "rgba(248,113,113,0.14)", icone: <WifiOff size={18} />, tone: "red",
      titulo: "Sem conexão com a internet",
      texto: mensagem ?? "Verifique sua rede. Você não conseguirá emitir notas nem salvar alterações até a conexão voltar.",
    };
  }
  if (estado === "emissor-fora") {
    return {
      cor: C.amber, bg: "rgba(255,169,77,0.14)", icone: <ServerOff size={18} />, tone: "amber",
      titulo: "Emissor de notas indisponível",
      texto: "Não foi possível falar com o emissor de NF-e. Você pode continuar usando o estoque, mas a emissão de notas está pausada.",
    };
  }
  if (estado === "sefaz-fora") {
    return {
      cor: C.red, bg: "rgba(248,113,113,0.14)", icone: <AlertTriangle size={18} />, tone: "red",
      titulo: "SEFAZ fora do ar",
      texto: "Perdemos a conexão com a SEFAZ. Evite emitir notas agora; se uma nota ficar pendente, consulte-a depois para não duplicar.",
    };
  }
  return null;
}

// Faixa no topo da área de conteúdo (computador). Só aparece quando há problema.
export function FaixaStatus() {
  const { estado, mensagem } = useConexao();
  const aviso = avisoDoEstado(estado, mensagem);
  if (!aviso) return null;

  return (
    <div role="alert" style={{
      position: "sticky", top: -28, zIndex: 50, margin: "-28px -32px 20px", padding: "12px 32px",
      background: aviso.bg, borderBottom: `1px solid ${aviso.cor}`, backdropFilter: "blur(6px)",
      display: "flex", alignItems: "center", gap: 12,
    }}>
      <span style={{ color: aviso.cor, display: "flex" }}>{aviso.icone}</span>
      <div>
        <p style={{ color: aviso.cor, fontSize: 14.5, fontWeight: 700, margin: 0 }}>{aviso.titulo}</p>
        <p style={{ color: C.textSec, fontSize: 13, margin: "2px 0 0" }}>{aviso.texto}</p>
      </div>
    </div>
  );
}

// Popup do celular: aparece quando há problema e pode ser fechado.
// Depois de fechado, não volta enquanto o MESMO problema continuar; se a conexão normalizar e cair de novo (ou mudar o tipo de problema), avisa outra vez.
export function AvisoEmissorPopup() {
  const { estado, mensagem } = useConexao();
  const aviso = avisoDoEstado(estado, mensagem);
  const temAviso = aviso !== null;
  const [fechadoPara, setFechadoPara] = useState<EstadoConexao | null>(null);

  useEffect(() => { if (!temAviso) setFechadoPara(null); }, [temAviso]);

  if (!aviso || fechadoPara === estado) return null;

  return (
    <div role="alert" style={{
      position: "fixed", left: 12, right: 12, bottom: 16, zIndex: 65,
      background: C.sidebar, border: `1px solid ${aviso.cor}`, borderRadius: 14, padding: "14px 14px 12px",
      boxShadow: "0 12px 40px rgba(0,0,0,0.55)",
    }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
        <span style={{ color: aviso.cor, display: "flex", marginTop: 1 }}>{aviso.icone}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ color: aviso.cor, fontSize: 15, fontWeight: 700, margin: 0 }}>{aviso.titulo}</p>
          <p style={{ color: C.textSec, fontSize: 13.5, lineHeight: 1.5, margin: "4px 0 0" }}>{aviso.texto}</p>
        </div>
        <button
          type="button"
          onClick={() => setFechadoPara(estado)}
          aria-label="Fechar aviso"
          style={{ background: "transparent", border: "none", color: C.textMuted, cursor: "pointer", display: "flex", padding: 4 }}
        >
          <X size={18} />
        </button>
      </div>
      <button
        type="button"
        onClick={() => setFechadoPara(estado)}
        style={{ width: "100%", marginTop: 12, padding: "10px 12px", borderRadius: 10, border: `1px solid ${C.border}`, background: "rgba(255,255,255,0.04)", color: C.white, fontSize: 14, fontWeight: 600, cursor: "pointer" }}
      >
        Entendi
      </button>
    </div>
  );
}

// Conteúdo do card do Sidebar.
export function cardStatus(estado: EstadoConexao, ambiente: string | null): { cor: string; titulo: string; texto: string } {
  switch (estado) {
    case "sem-internet": return { cor: C.red, titulo: "Sem internet", texto: "Verifique sua conexão com a rede." };
    case "emissor-fora": return { cor: C.amber, titulo: "Emissor indisponível", texto: "Não foi possível falar com o emissor de NF-e." };
    case "sefaz-fora": return { cor: C.red, titulo: "SEFAZ offline", texto: "Sem conexão com a SEFAZ. A emissão está instável." };
    case "simulado": return { cor: C.cyan, titulo: "Emissor em teste", texto: "Modo simulado: as notas não vão para a SEFAZ." };
    case "ok": return { cor: C.green, titulo: "SEFAZ Online", texto: ambiente === "producao" ? "Produção conectada e operante." : "Homologação conectada e operante." };
    case "indefinido": return { cor: C.textMuted, titulo: "SEFAZ sem verificação", texto: "Configure os dados fiscais para monitorar a SEFAZ." };
    default: return { cor: C.textMuted, titulo: "Verificando…", texto: "Checando a conexão com a SEFAZ." };
  }
}