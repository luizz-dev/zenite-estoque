"use client";

// Destino: src/components/estoque/CampoNcm.tsx
import { useEffect, useState } from "react";
import { CheckCircle2, AlertTriangle, Loader2, WifiOff, Info } from "lucide-react";
import { C } from "@/lib/constants";
import { Input } from "@/components/ui/Input";
import { NCM_TAMANHO, normalizarNcm } from "@/lib/fiscal/ncm";

type Consulta =
  | { status: "ok"; codigo: string; descricao: string; grupo: string | null; capitulo: string | null }
  | { status: "nao-encontrado" }
  | { status: "indisponivel" };

// Guarda respostas já vistas nesta sessão do navegador.
const memoria = new Map<string, Consulta>();

/** Campo de NCM: só números, máximo 8, contador e conferência do código na base oficial. */
export function CampoNcm({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const n = value.length;
  const completo = n === NCM_TAMANHO;
  const cor = n === 0 ? C.textMuted : completo ? C.green : C.amber;
  const [consulta, setConsulta] = useState<Consulta | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [detalhes, setDetalhes] = useState(false);

  useEffect(() => {
    if (!completo) { setConsulta(null); setCarregando(false); return; }
    const guardado = memoria.get(value);
    if (guardado) { setConsulta(guardado); setCarregando(false); return; }

    const ctrl = new AbortController();
    setCarregando(true);
    setConsulta(null);
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/ncm/${value}`, { signal: ctrl.signal, cache: "no-store" });
        const dados: Consulta = r.ok ? await r.json() : { status: "indisponivel" };
        if (dados.status !== "indisponivel") memoria.set(value, dados);
        setConsulta(dados);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setConsulta({ status: "indisponivel" });
      } finally {
        if (!ctrl.signal.aborted) setCarregando(false);
      }
    }, 350); // espera a pessoa parar de digitar/colar
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [value, completo]);

  return (
    <div>
      <Input
        value={value}
        onChange={(e) => onChange(normalizarNcm(e.target.value))}
        placeholder="Ex: 61044200"
        inputMode="numeric"
        maxLength={NCM_TAMANHO + 4}
        autoComplete="off"
      />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 5, gap: 8 }}>
        <span style={{ color: C.textMuted, fontSize: 14 }}>Somente números, sem ponto</span>
        <span style={{ color: cor, fontSize: 14, fontWeight: 600 }}>{n}/{NCM_TAMANHO}</span>
      </div>

      {completo && carregando && (
        <p style={{ color: C.textMuted, fontSize: 13, margin: "8px 0 0", display: "flex", alignItems: "center", gap: 6 }}>
          <Loader2 size={14} /> Conferindo NCM…
        </p>
      )}

      {completo && consulta?.status === "ok" && (
        <div
          onMouseEnter={() => setDetalhes(true)}
          onMouseLeave={() => setDetalhes(false)}
          onFocus={() => setDetalhes(true)}
          onBlur={() => setDetalhes(false)}
          tabIndex={0}
          style={{ position: "relative", marginTop: 8, padding: "9px 11px", borderRadius: 8, background: "rgba(74,222,128,0.08)", border: "1px solid rgba(74,222,128,0.25)", cursor: "help", outline: "none" }}
        >
          <p style={{ color: C.green, fontSize: 13, fontWeight: 600, margin: 0, display: "flex", alignItems: "center", gap: 6 }}>
            <CheckCircle2 size={14} /> NCM {consulta.codigo}
            {(consulta.grupo || consulta.capitulo) && (
              <span title="Passe o mouse para ver o grupo" style={{ color: C.textMuted, display: "flex", marginLeft: "auto" }}><Info size={14} /></span>
            )}
          </p>
          <p style={{ color: C.textSec, fontSize: 13, margin: "4px 0 0", lineHeight: 1.4 }}>{consulta.descricao}</p>

          {detalhes && (consulta.grupo || consulta.capitulo) && (
            <div role="tooltip" style={{
              position: "absolute", left: 0, right: 0, top: "calc(100% + 6px)", zIndex: 30,
              padding: "10px 12px", borderRadius: 8, background: C.sidebar, border: `1px solid ${C.border}`,
              boxShadow: "0 8px 24px rgba(0,0,0,0.45)",
            }}>
              {consulta.grupo && (
                <p style={{ color: C.textSec, fontSize: 12.5, margin: 0, lineHeight: 1.45 }}>
                  <strong style={{ color: C.cyanText }}>Grupo ({value.slice(0, 4)}):</strong> {consulta.grupo}
                </p>
              )}
              {consulta.capitulo && (
                <p style={{ color: C.textSec, fontSize: 12.5, margin: consulta.grupo ? "6px 0 0" : 0, lineHeight: 1.45 }}>
                  <strong style={{ color: C.cyanText }}>Capítulo ({value.slice(0, 2)}):</strong> {consulta.capitulo}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {completo && consulta?.status === "nao-encontrado" && (
        <p style={{ color: C.amber, fontSize: 13, margin: "8px 0 0", display: "flex", alignItems: "flex-start", gap: 6, lineHeight: 1.4 }}>
          <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
          Não encontramos esse NCM na tabela oficial. Confira o código antes de emitir notas com ele.
        </p>
      )}

      {completo && consulta?.status === "indisponivel" && (
        <p style={{ color: C.textMuted, fontSize: 13, margin: "8px 0 0", display: "flex", alignItems: "flex-start", gap: 6, lineHeight: 1.4 }}>
          <WifiOff size={14} style={{ flexShrink: 0, marginTop: 2 }} />
          Não foi possível conferir o NCM agora. Você pode salvar normalmente.
        </p>
      )}
    </div>
  );
}