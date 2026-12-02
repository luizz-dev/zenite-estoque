// ============================================================================
// CONSTANTES — cores do design system, dados fixos da empresa e tabelas
// de domínio (formas de pagamento, CSOSN, UFs). Nada aqui vem do banco:
// são "regras de negócio"/visual fixas do app.
// ============================================================================

export const C = {
  bg: "#0A1628",
  sidebar: "#0E1B30",
  card: "#1B263B",
  cardInner: "#131F35",
  border: "rgba(255,255,255,0.07)",
  purple1: "#4837E8",
  purple2: "#5739C4",
  cyan: "#00B4D8",
  orange: "#F57C00",
  orangeHov: "#FF8C1A",
  white: "#FFFFFF",
  textSec: "#A8B5D1",
  textMuted: "#5C6D90",
  green: "#4ADE80",
  amber: "#FFA94D",
  red: "#F87171",
  purpleText: "#A99AF5",
  cyanText: "#5FD3EC",
} as const;

export type Tone = "green" | "amber" | "cyan" | "purple" | "red" | "muted";

export const TONE: Record<Tone, { bg: string; color: string; border: string }> = {
  green:  { bg: "rgba(74,222,128,0.12)",  color: C.green,      border: "rgba(74,222,128,0.25)" },
  amber:  { bg: "rgba(255,169,77,0.12)",  color: C.amber,      border: "rgba(255,169,77,0.25)" },
  cyan:   { bg: "rgba(0,180,216,0.12)",   color: C.cyanText,   border: "rgba(0,180,216,0.25)" },
  purple: { bg: "rgba(72,55,232,0.15)",   color: C.purpleText, border: "rgba(72,55,232,0.25)" },
  red:    { bg: "rgba(248,113,113,0.12)", color: C.red,        border: "rgba(248,113,113,0.25)" },
  muted:  { bg: "rgba(92,109,144,0.12)",  color: C.textMuted,  border: "rgba(92,109,144,0.25)" },
};

export const UFS = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];

export const FORMAS_PAGAMENTO = [
  { v: "01", l: "Dinheiro" },
  { v: "03", l: "Cartão de Crédito" },
  { v: "04", l: "Cartão de Débito" },
  { v: "17", l: "PIX" },
  { v: "15", l: "Boleto Bancário" },
];

export const CSOSN_OPTS = [
  { v: "102", l: "102 — Simples Nacional, sem permissão de crédito", nota: "Alíquota de ICMS não destacada na nota (regra geral do MEI/Simples)." },
  { v: "101", l: "101 — Simples Nacional, com permissão de crédito",  nota: "Permite ao destinatário aproveitar crédito de ICMS, se aplicável." },
  { v: "500", l: "500 — ICMS cobrado anteriormente (Subst. Tributária)", nota: "Use quando o imposto já foi recolhido antes, na cadeia." },
];

export const UNIDADES: [string, string][] = [["UN","Unidade"],["PC","Peça"],["CX","Caixa"],["KG","Quilograma"]];

export const STATUS_FISCAL_INFO: Record<string, { label: string; tone: Tone }> = {
  autorizada: { label: "Autorizada", tone: "green" },
  pendente:   { label: "Pendente",   tone: "amber" },
  rejeitada:  { label: "Rejeitada",  tone: "red" },
  cancelada:  { label: "Cancelada",  tone: "muted" },
};

export const CATEGORIAS_CONTA = ["Estrutura", "Serviços", "Materiais", "Impostos", "Marketing", "Outros"];

// ----------------------------------------------------------------------------
// PLANOS DE ASSINATURA
// Dois planos (Zênite Lite e Zênite), cada um mensal ou anual. O anual é 12
// meses com 10% de desconto. O código do plano (v) é "<plano>-<periodo>" e é o
// que fica salvo em Assinatura.plano no banco.
//   Lite:   mensal 29,90 | anual 29,90 × 12 − 10% = 322,92 (26,91/mês)
//   Zênite: mensal 79,90 | anual 79,90 × 12 − 10% = 862,92 (71,91/mês)
// ----------------------------------------------------------------------------
export const DESCONTO_ANUAL_PCT = 10;

export const PLANO_TIERS = [
  { id: "lite", nome: "Zênite Lite" },
  { id: "zenite", nome: "Zênite" },
] as const;

export const PLANOS_ASSINATURA = [
  { v: "lite-mensal",   tier: "lite",   periodo: "mensal", nome: "Zênite Lite", l: "Zênite Lite · Mensal", valor: 29.9,   sub: "Cobrado todo mês" },
  { v: "lite-anual",    tier: "lite",   periodo: "anual",  nome: "Zênite Lite", l: "Zênite Lite · Anual",  valor: 322.92, sub: "Equivale a R$ 26,91/mês — 10% de desconto" },
  { v: "zenite-mensal", tier: "zenite", periodo: "mensal", nome: "Zênite",      l: "Zênite · Mensal",      valor: 79.9,   sub: "Cobrado todo mês" },
  { v: "zenite-anual",  tier: "zenite", periodo: "anual",  nome: "Zênite",      l: "Zênite · Anual",       valor: 862.92, sub: "Equivale a R$ 71,91/mês — 10% de desconto" },
] as const;

export type PlanoCodigo = (typeof PLANOS_ASSINATURA)[number]["v"];
export type PeriodoPlano = (typeof PLANOS_ASSINATURA)[number]["periodo"];

export const PLANO_PADRAO: PlanoCodigo = "zenite-mensal";

// Assinaturas criadas antes dos planos novos guardavam só "mensal" ou "anual".
// Todas foram migradas para o plano Zênite (completo).
const PLANO_LEGADO: Record<string, PlanoCodigo> = { mensal: "zenite-mensal", anual: "zenite-anual" };

export function normalizarPlano(v?: string | null): PlanoCodigo {
  const codigo = v ? (PLANO_LEGADO[v] ?? v) : PLANO_PADRAO;
  return (PLANOS_ASSINATURA.some((p) => p.v === codigo) ? codigo : PLANO_PADRAO) as PlanoCodigo;
}

// Dados do plano a partir do código salvo (aceita os códigos antigos).
export function infoPlano(v?: string | null) {
  const codigo = normalizarPlano(v);
  return PLANOS_ASSINATURA.find((p) => p.v === codigo)!;
}

export const LIMITE_ANUAL_MEI = 81000;