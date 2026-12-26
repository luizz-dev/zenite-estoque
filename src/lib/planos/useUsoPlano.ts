"use client";

// Destino: src/lib/planos/useUsoPlano.ts
// Busca o uso do plano (produtos e notas) no servidor. Independe do AppContext.
import { useCallback, useEffect, useState } from "react";
import type { UsoPlano } from "@/lib/planos/limites";

export function useUsoPlano() {
  const [uso, setUso] = useState<UsoPlano | null>(null);

  const recarregar = useCallback(() => {
    fetch("/api/assinatura/uso", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: UsoPlano | null) => { if (j) setUso(j); })
      .catch(() => {});
  }, []);

  useEffect(() => { recarregar(); }, [recarregar]);

  return { uso, recarregar };
}