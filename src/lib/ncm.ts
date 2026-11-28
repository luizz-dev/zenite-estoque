// Destino: src/lib/ncm.ts
// NCM (Nomenclatura Comum do Mercosul): exatamente 8 dígitos, sem ponto.
export const NCM_TAMANHO = 8;

/** Mantém só números e corta em 8 (aceita "6104.4200" colado e vira "61044200"). */
export const normalizarNcm = (valor: string): string => (valor ?? "").replace(/\D/g, "").slice(0, NCM_TAMANHO);

export const ncmValido = (valor: string): boolean => normalizarNcm(valor).length === NCM_TAMANHO && (valor ?? "").replace(/\D/g, "").length === NCM_TAMANHO;

export const MSG_NCM_INVALIDO = `O NCM precisa ter exatamente ${NCM_TAMANHO} dígitos.`;