import { C } from "@/lib/constants";

// Contador "n/total dígitos": cinza vazio, amarelo incompleto, verde completo.
export function ContadorDigitos({ atual, total, alinhar = "right" }: { atual: number; total: number; alinhar?: "left" | "right" }) {
  const cor = atual === 0 ? C.textMuted : atual === total ? C.green : "#F59E0B";
  return (
    <p style={{ color: cor, fontSize: 12.5, fontWeight: 600, margin: "5px 2px 0", textAlign: alinhar }}>
      {atual}/{total} dígitos
    </p>
  );
}