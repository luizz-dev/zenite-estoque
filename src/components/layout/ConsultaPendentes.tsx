"use client";

// Destino: src/components/layout/ConsultaPendentes.tsx
// Não desenha nada na tela. Enquanto houver NF-e pendente, consulta a SEFAZ ao abrir o app e a
// cada 3 minutos (só com a aba visível e com internet) e recarrega os dados quando algo muda.
import { useEffect, useRef } from "react";
import { useApp } from "@/context/AppContext";

const INTERVALO_MS = 3 * 60 * 1000;

export function ConsultaPendentes() {
  const { notas, recarregarTudo } = useApp();
  const temPendente = notas.some((n) => n.statusFiscal === "pendente");
  const recarregar = useRef(recarregarTudo);
  recarregar.current = recarregarTudo;

  useEffect(() => {
    if (!temPendente) return;
    let ativo = true;

    const rodar = async () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      try {
        const r = await fetch("/api/notas/consultar-pendentes", { method: "POST" });
        if (!r.ok) return;
        const j = await r.json();
        if (ativo && j.atualizadas > 0) await recarregar.current();
      } catch {
        /* sem rede ou emissor fora: tenta de novo no próximo ciclo */
      }
    };

    rodar();
    const t = setInterval(rodar, INTERVALO_MS);
    return () => { ativo = false; clearInterval(t); };
  }, [temPendente]);

  return null;
}