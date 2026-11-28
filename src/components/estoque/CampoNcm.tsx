"use client";

// Destino: src/components/estoque/CampoNcm.tsx
import { C } from "@/lib/constants";
import { Input } from "@/components/ui/Input";
import { NCM_TAMANHO, normalizarNcm } from "@/lib/ncm";

/** Campo de NCM: só números, máximo 8, com contador de caracteres. */
export function CampoNcm({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const n = value.length;
  const cor = n === 0 ? C.textMuted : n === NCM_TAMANHO ? C.green : C.amber;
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
    </div>
  );
}