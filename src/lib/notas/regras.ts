// Destino: src/lib/notas/regras.ts
// Regras de cancelamento e carta de correção (CC-e). Sem acesso ao banco: serve ao servidor e às telas.

/** Prazo geral da SEFAZ para cancelar uma NF-e, contado da autorização. */
export const PRAZO_CANCELAMENTO_HORAS = 24;
export const JUSTIFICATIVA_MIN = 15;
export const JUSTIFICATIVA_MAX = 255;
export const CCE_MIN = 15;
export const CCE_MAX = 1000;
export const CCE_MAX_POR_NOTA = 20;

type DataNota = { autorizadaEm?: string | Date | null; emitidaEm: string | Date };

/** Limpa o texto digitado: tira caracteres de controle e espaços repetidos. */
export const normalizarTexto = (s: string): string =>
  s.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();

/** Até quando a nota pode ser cancelada (24h depois da autorização; notas antigas usam a data de emissão). */
export const limiteCancelamento = (nota: DataNota): Date =>
  new Date(new Date(nota.autorizadaEm ?? nota.emitidaEm).getTime() + PRAZO_CANCELAMENTO_HORAS * 3600 * 1000);

export const dentroDoPrazoDeCancelamento = (nota: DataNota, agora: Date = new Date()): boolean =>
  agora.getTime() <= limiteCancelamento(nota).getTime();