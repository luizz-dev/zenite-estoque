"use client";

// Destino: src/components/dashboard/GiroCurvaABC.tsx
import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer, Cell } from "recharts";
import { BarChart3, ChevronDown, Lock, TrendingUp, AlertTriangle, Wallet, Clock, Info } from "lucide-react";
import { C, infoPlano } from "@/lib/constants";
import { brl } from "@/lib/utils";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { BtnGhost } from "@/components/ui/Button";
import { useApp } from "@/context/AppContext";
import { analisarGiroABC, COBERTURA_ALVO_DIAS, COBERTURA_REPOR_DIAS, type ClasseABC, type LinhaABC, type SituacaoGiro } from "@/lib/dashboard/giro-abc";

const PERIODOS = [30, 60, 90, 180] as const;
const COR_CLASSE: Record<ClasseABC, string> = { A: "#7C6CF0", B: "#00B4D8", C: "#64748B" };
const DESC_CLASSE: Record<ClasseABC, string> = {
  A: "Seus campeões: juntos fazem cerca de 80% da receita. Não podem faltar.",
  B: "Importantes: cerca de 15% da receita. Mantenha o estoque saudável.",
  C: "Cauda longa: cerca de 5% da receita. Compre pouco e evite excesso.",
};
const SITUACAO: Record<SituacaoGiro, { label: string; tone: "green" | "amber" | "red" | "purple" | "muted"; cor: string }> = {
  esgotado: { label: "Esgotado", tone: "red", cor: C.red },
  repor: { label: "Repor", tone: "amber", cor: C.amber },
  saudavel: { label: "Saudável", tone: "green", cor: C.green },
  excesso: { label: "Excesso", tone: "purple", cor: "#A99AF5" },
  arquivado: { label: "Arquivado", tone: "muted", cor: C.textMuted },
};
const ORDEM_SITUACAO: Record<SituacaoGiro, number> = { esgotado: 0, repor: 1, saudavel: 2, excesso: 3, arquivado: 4 };

const pct = (v: number) => `${v.toFixed(1).replace(".", ",")}%`;
const curto = (s: string, n = 12) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const dec = (v: number) => v.toFixed(1).replace(".", ",");

interface PontoPareto { curto: string; nome: string; receita: number; acumulado: number; pctReceita: number; classe: ClasseABC }

function TooltipPareto({ active, payload }: { active?: boolean; payload?: { payload: PontoPareto }[] }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div style={{ background: C.sidebar, border: `1px solid ${C.border}`, borderRadius: 10, padding: "9px 12px", fontSize: 15, boxShadow: "0 8px 24px rgba(0,0,0,0.35)" }}>
      <p style={{ color: C.white, margin: "0 0 4px", fontWeight: 700 }}>{d.nome}</p>
      <p style={{ color: C.textSec, margin: "2px 0" }}>Classe <strong style={{ color: COR_CLASSE[d.classe] }}>{d.classe}</strong> · {brl(d.receita)}</p>
      <p style={{ color: C.textSec, margin: "2px 0" }}>{pct(d.pctReceita)} da receita · acumulado <strong style={{ color: C.white }}>{pct(d.acumulado)}</strong></p>
    </div>
  );
}

function Kpi({ rotulo, valor, sub, cor, icone }: { rotulo: string; valor: string; sub: string; cor?: string; icone: ReactNode }) {
  return (
    <div style={{ background: C.cardInner, border: `1px solid ${C.border}`, borderRadius: 12, padding: "12px 14px", minWidth: 0 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <span style={{ color: C.textSec, fontSize: 13.5, fontWeight: 500 }}>{rotulo}</span>
        <span style={{ color: cor ?? "#9D8DF1", display: "flex" }}>{icone}</span>
      </div>
      <p style={{ color: cor ?? C.white, fontSize: 22, fontWeight: 700, margin: "6px 0 0", wordBreak: "break-word" }}>{valor}</p>
      <p style={{ color: C.textMuted, fontSize: 13, margin: "2px 0 0" }}>{sub}</p>
    </div>
  );
}

function BadgeClasse({ classe }: { classe: ClasseABC }) {
  return (
    <span style={{ width: 28, height: 28, borderRadius: 8, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 14, color: "#fff", background: COR_CLASSE[classe] }}>{classe}</span>
  );
}

function Barra({ valor, cor }: { valor: number; cor: string }) {
  return (
    <div style={{ height: 6, borderRadius: 99, background: "rgba(255,255,255,0.07)", overflow: "hidden" }}>
      <div style={{ height: "100%", width: `${Math.max(0, Math.min(100, valor))}%`, background: cor, borderRadius: 99 }} />
    </div>
  );
}

function Variacoes({ linha }: { linha: LinhaABC }) {
  const max = Math.max(1, ...linha.variacoes.map((v) => v.unidades));
  const campea = linha.variacoes.find((v) => v.unidades > 0);
  if (linha.variacoes.length === 0) return null;
  return (
    <div style={{ marginTop: 12 }}>
      <p style={{ color: C.textMuted, fontSize: 12.5, margin: "0 0 8px", textTransform: "uppercase", letterSpacing: "0.04em" }}>
        Por tamanho/cor{campea ? <> · mais vendida: <strong style={{ color: C.white, textTransform: "none" }}>{campea.rotulo}</strong></> : null}
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {linha.variacoes.map((v) => (
          <div key={v.id} style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", background: C.cardInner, borderRadius: 8, padding: "8px 10px" }}>
            <span style={{ color: C.white, fontSize: 14.5, flex: "1 1 130px", minWidth: 0 }}>{v.rotulo}</span>
            <div style={{ flex: "1 1 120px", minWidth: 80 }}><Barra valor={(v.unidades / max) * 100} cor={COR_CLASSE[linha.classe]} /></div>
            <span style={{ color: C.textSec, fontSize: 13.5, minWidth: 64, textAlign: "right" }}>{v.unidades} vendida{v.unidades === 1 ? "" : "s"}</span>
            <span style={{ color: v.repor ? C.amber : C.textMuted, fontSize: 13.5, minWidth: 92, textAlign: "right" }}>
              {v.estoque === null ? "—" : `${v.estoque} em estoque`}
            </span>
            {v.repor && <Badge tone="amber">Repor</Badge>}
          </div>
        ))}
      </div>
    </div>
  );
}

function LinhaProduto({ linha, posicao, aberto, onToggle, modo }: { linha: LinhaABC; posicao: number; aberto: boolean; onToggle: () => void; modo: "abc" | "giro" }) {
  const sit = SITUACAO[linha.situacao];
  const cobertura = linha.coberturaDias;
  const corCobertura = cobertura === null ? C.textMuted : cobertura <= COBERTURA_REPOR_DIAS ? C.amber : cobertura > 150 ? "#A99AF5" : C.green;
  return (
    <div style={{ border: `1px solid ${aberto ? "rgba(72,55,232,0.45)" : C.border}`, borderRadius: 12, background: aberto ? "rgba(72,55,232,0.05)" : "rgba(255,255,255,0.015)", overflow: "hidden" }}>
      <button type="button" onClick={onToggle} aria-expanded={aberto} style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", background: "transparent", border: "none", cursor: "pointer", textAlign: "left", flexWrap: "wrap" }}>
        <span style={{ color: C.textMuted, fontSize: 13, width: 22, textAlign: "right", flexShrink: 0 }}>{posicao}º</span>
        <BadgeClasse classe={linha.classe} />
        <span style={{ flex: "1 1 170px", minWidth: 0 }}>
          <span style={{ display: "block", color: C.white, fontSize: 15.5, fontWeight: 600, wordBreak: "break-word" }}>{linha.nome}</span>
          <span style={{ display: "block", color: C.textMuted, fontSize: 12.5, marginTop: 1 }}>{linha.sku ? `SKU ${linha.sku} · ` : ""}{linha.unidades} un. vendidas</span>
        </span>

        {modo === "abc" ? (
          <span style={{ flex: "1 1 210px", minWidth: 0 }}>
            <span style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 5 }}>
              <strong style={{ color: C.white, fontSize: 15 }}>{brl(linha.receita)}</strong>
              <span style={{ color: C.textMuted, fontSize: 13 }}>{pct(linha.pctReceita)} · acum. {pct(linha.pctAcumulado)}</span>
            </span>
            <Barra valor={linha.pctAcumulado} cor={COR_CLASSE[linha.classe]} />
          </span>
        ) : (
          <span style={{ flex: "1 1 260px", minWidth: 0, display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ minWidth: 70 }}><span style={{ display: "block", color: C.textMuted, fontSize: 11.5, textTransform: "uppercase" }}>Estoque</span><strong style={{ color: C.white, fontSize: 15 }}>{linha.estoque} un.</strong></span>
            <span style={{ minWidth: 80 }}><span style={{ display: "block", color: C.textMuted, fontSize: 11.5, textTransform: "uppercase" }}>Vende/semana</span><strong style={{ color: C.white, fontSize: 15 }}>{dec(linha.vendaPorDia * 7)} un.</strong></span>
            <span style={{ minWidth: 88 }}>
              <span style={{ display: "block", color: C.textMuted, fontSize: 11.5, textTransform: "uppercase" }}>Dura</span>
              <strong style={{ color: corCobertura, fontSize: 15 }}>{cobertura === null ? "—" : cobertura > 365 ? "+1 ano" : `${Math.round(cobertura)} dias`}</strong>
            </span>
          </span>
        )}

        <span style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
          <Badge tone={sit.tone}>{sit.label}</Badge>
          <span style={{ color: C.textMuted, display: "flex", transform: aberto ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}><ChevronDown size={17} /></span>
        </span>
      </button>

      {modo === "giro" && linha.sugestaoCompra > 0 && (
        <div style={{ margin: "0 14px 12px", padding: "8px 12px", borderRadius: 9, background: "rgba(245,124,0,0.08)", border: "1px solid rgba(245,124,0,0.25)", color: C.amber, fontSize: 14, display: "flex", gap: 8, alignItems: "center" }}>
          <TrendingUp size={15} style={{ flexShrink: 0 }} /> Sugestão: comprar cerca de <strong style={{ color: C.white }}>{linha.sugestaoCompra} un.</strong> para cobrir {COBERTURA_ALVO_DIAS} dias de venda.
        </div>
      )}

      {aberto && (
        <div style={{ padding: "0 14px 14px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 8 }}>
            {[
              ["Receita", brl(linha.receita)],
              ["Lucro bruto", brl(linha.lucro)],
              ["Estoque atual", `${linha.estoque} un.`],
              ["Ritmo", `${dec(linha.vendaPorDia * 7)} un./semana`],
            ].map(([r, v]) => (
              <div key={r} style={{ background: C.cardInner, borderRadius: 8, padding: "8px 10px" }}>
                <span style={{ display: "block", color: C.textMuted, fontSize: 11.5, textTransform: "uppercase" }}>{r}</span>
                <strong style={{ color: C.white, fontSize: 14.5 }}>{v}</strong>
              </div>
            ))}
          </div>
          <Variacoes linha={linha} />
        </div>
      )}
    </div>
  );
}

const POR_PAGINA = 10;

/** Páginas numeradas (1 … 4 5 6 … 50) para a lista não ficar enorme com muitos produtos. */
function PaginacaoABC({ pagina, totalPaginas, total, onChange }: { pagina: number; totalPaginas: number; total: number; onChange: (p: number) => void }) {
  if (totalPaginas <= 1) return null;
  const numeros: (number | "…")[] = [];
  for (let n = 1; n <= totalPaginas; n++) {
    if (n === 1 || n === totalPaginas || Math.abs(n - pagina) <= 1) numeros.push(n);
    else if (numeros[numeros.length - 1] !== "…") numeros.push("…");
  }
  const botao = (ativo: boolean, desabilitado = false) => ({
    minWidth: 36, height: 36, padding: "0 10px", borderRadius: 9, fontSize: 14.5, fontWeight: 500,
    cursor: desabilitado ? "default" : "pointer", opacity: desabilitado ? 0.4 : 1,
    border: `1px solid ${ativo ? C.purple1 : C.border}`, background: ativo ? C.purple1 : "rgba(255,255,255,0.03)", color: ativo ? C.white : C.textSec,
  }) as const;
  const inicio = (pagina - 1) * POR_PAGINA + 1;
  const fim = Math.min(total, pagina * POR_PAGINA);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, marginTop: 14 }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center", alignItems: "center" }}>
        <button type="button" aria-label="Página anterior" disabled={pagina === 1} onClick={() => onChange(pagina - 1)} style={botao(false, pagina === 1)}>‹</button>
        {numeros.map((n, i) => n === "…"
          ? <span key={`e${i}`} style={{ color: C.textMuted, padding: "0 4px" }}>…</span>
          : <button key={n} type="button" aria-label={`Página ${n}`} aria-current={n === pagina ? "page" : undefined} onClick={() => onChange(n)} style={botao(n === pagina)}>{n}</button>)}
        <button type="button" aria-label="Próxima página" disabled={pagina === totalPaginas} onClick={() => onChange(pagina + 1)} style={botao(false, pagina === totalPaginas)}>›</button>
      </div>
      <span style={{ color: C.textMuted, fontSize: 13 }}>{inicio}–{fim} de {total} produtos</span>
    </div>
  );
}

export function GiroCurvaABC() {
  const { notas, movimentacoes, produtos, produtosArquivados, assinatura } = useApp();
  const ehZenite = infoPlano(assinatura?.plano).tier === "zenite";
  const [dias, setDias] = useState<number>(90);
  const [aba, setAba] = useState<"abc" | "giro" | "parados">("abc");
  const [abertos, setAbertos] = useState<Set<string>>(new Set());
  const [pag, setPag] = useState(1);

  const r = useMemo(
    () => (ehZenite ? analisarGiroABC({ notas, movimentacoes, produtos, produtosArquivados, dias }) : null),
    [ehZenite, notas, movimentacoes, produtos, produtosArquivados, dias]
  );

  // ---------------------------------------------------------------- Plano Lite
  if (!ehZenite) {
    return (
      <Card style={{ marginTop: 14, position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", right: -40, top: -40, width: 160, height: 160, borderRadius: "50%", background: "rgba(72,55,232,0.2)", filter: "blur(30px)" }} />
        <div style={{ position: "relative", display: "flex", gap: 14, alignItems: "flex-start", flexWrap: "wrap" }}>
          <span style={{ width: 42, height: 42, borderRadius: 11, background: "rgba(72,55,232,0.18)", display: "flex", alignItems: "center", justifyContent: "center", color: C.purpleText, flexShrink: 0 }}><Lock size={20} /></span>
          <div style={{ flex: "1 1 260px", minWidth: 0 }}>
            <h3 style={{ color: C.white, fontSize: 18, fontWeight: 700, margin: 0 }}>Giro e Curva ABC</h3>
            <p style={{ color: C.textSec, fontSize: 15, lineHeight: 1.6, margin: "6px 0 14px" }}>
              Descubra quais produtos fazem a maior parte da sua receita, o que precisa ser reposto antes de acabar e quanto dinheiro está parado em estoque. Disponível no plano <strong style={{ color: C.white }}>Zênite</strong>.
            </p>
            <Link href="/perfil" style={{ textDecoration: "none" }}><BtnGhost icon={<TrendingUp size={16} />}>Conhecer o plano Zênite</BtnGhost></Link>
          </div>
        </div>
      </Card>
    );
  }
  if (!r) return null;

  const alternar = (id: string) => setAbertos((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const mudarAba = (a: "abc" | "giro" | "parados") => { setAba(a); setPag(1); };

  const linhasGiro = [...r.linhas].sort((a, b) => ORDEM_SITUACAO[a.situacao] - ORDEM_SITUACAO[b.situacao] || (a.coberturaDias ?? 9999) - (b.coberturaDias ?? 9999));
  const lista = aba === "abc" ? r.linhas : linhasGiro;
  const totalPaginas = Math.max(1, Math.ceil((aba === "parados" ? r.parados.length : lista.length) / POR_PAGINA));
  const paginaAtual = Math.min(pag, totalPaginas);
  const inicio = (paginaAtual - 1) * POR_PAGINA;
  const exibidas = lista.slice(inicio, inicio + POR_PAGINA);
  const paradosPagina = r.parados.slice(inicio, inicio + POR_PAGINA);

  const pareto: PontoPareto[] = r.linhas.slice(0, 12).map((l) => ({ curto: curto(l.nome), nome: l.nome, receita: l.receita, acumulado: l.pctAcumulado, pctReceita: l.pctReceita, classe: l.classe }));
  const semDados = r.linhas.length === 0;

  const precisamRepor = linhasGiro.filter((l) => l.situacao === "esgotado" || l.situacao === "repor");
  const destaques: { cor: string; texto: ReactNode }[] = [];
  if (!semDados) {
    destaques.push({ cor: COR_CLASSE.A, texto: <><strong style={{ color: C.white }}>{r.classes.A.produtos} produto{r.classes.A.produtos === 1 ? "" : "s"}</strong> (classe A) {r.classes.A.produtos === 1 ? "gera" : "geram"} {pct(r.classes.A.pctReceita)} da sua receita.</> });
    if (precisamRepor.length > 0) {
      destaques.push({ cor: C.amber, texto: <><strong style={{ color: C.white }}>{precisamRepor.length} produto{precisamRepor.length === 1 ? "" : "s"}</strong> {precisamRepor.length === 1 ? "precisa" : "precisam"} de reposição: {precisamRepor.slice(0, 2).map((l) => l.nome).join(", ")}{precisamRepor.length > 2 ? "…" : ""}.</> });
    } else {
      destaques.push({ cor: C.green, texto: <>Nenhum produto que vende está perto de acabar. Estoque em dia.</> });
    }
  }
  if (r.resumo.parados > 0) destaques.push({ cor: "#A99AF5", texto: <><strong style={{ color: C.white }}>{brl(r.resumo.capitalParado)}</strong> parados em {r.resumo.parados} produto{r.resumo.parados === 1 ? "" : "s"} sem vendas nos últimos {dias} dias.</> });

  return (
    <Card style={{ marginTop: 14 }}>
      {/* Cabeçalho */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ width: 40, height: 40, borderRadius: 11, background: "linear-gradient(135deg,rgba(87,57,196,0.35),rgba(0,180,216,0.18))", display: "flex", alignItems: "center", justifyContent: "center", color: C.purpleText, flexShrink: 0 }}><BarChart3 size={21} /></span>
          <div>
            <h3 style={{ color: C.white, fontSize: 19, fontWeight: 700, margin: 0 }}>Giro e Curva ABC</h3>
            <p style={{ color: C.textSec, fontSize: 15, margin: "2px 0 0" }}>O que vende, o que repor e o que está parado</p>
          </div>
        </div>
        <div role="group" aria-label="Período da análise" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {PERIODOS.map((p) => (
            <button key={p} type="button" onClick={() => { setDias(p); setPag(1); }} style={{
              padding: "6px 13px", borderRadius: 9, border: `1px solid ${dias === p ? C.purple1 : C.border}`, fontSize: 14, fontWeight: 500, cursor: "pointer",
              background: dias === p ? "rgba(72,55,232,0.25)" : "rgba(255,255,255,0.02)", color: dias === p ? C.white : C.textSec,
            }}>{p} dias</button>
          ))}
        </div>
      </div>

      {semDados && r.parados.length === 0 ? (
        <div style={{ textAlign: "center", padding: "40px 16px", color: C.textMuted, fontSize: 15 }}>
          Ainda não há vendas nos últimos {dias} dias para analisar. Registre vendas na baixa de estoque ou emita notas fiscais e a análise aparece aqui.
        </div>
      ) : (
        <>
          {/* Destaques */}
          {destaques.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, margin: "16px 0 14px" }}>
              {destaques.map((d, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 15, color: C.textSec, lineHeight: 1.5 }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: d.cor, flexShrink: 0 }} />
                  <span>{d.texto}</span>
                </div>
              ))}
            </div>
          )}

          {/* Indicadores */}
          <div className="zn-grid-metricas" style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10 }}>
            <Kpi rotulo="Receita no período" valor={brl(r.totalReceita)} sub={`${r.totalUnidades} un. vendidas`} icone={<TrendingUp size={18} />} />
            <Kpi rotulo="Lucro bruto" valor={brl(r.totalLucro)} sub="Venda menos custo" cor={r.totalLucro >= 0 ? C.green : C.red} icone={<Wallet size={18} />} />
            <Kpi rotulo="Precisam repor" valor={`${r.resumo.aRepor}`} sub={`duram até ${COBERTURA_REPOR_DIAS} dias`} cor={r.resumo.aRepor > 0 ? C.amber : C.white} icone={<AlertTriangle size={18} />} />
            <Kpi rotulo="Capital parado" valor={brl(r.resumo.capitalParado)} sub={`${r.resumo.parados} produto${r.resumo.parados === 1 ? "" : "s"} sem venda`} cor={r.resumo.capitalParado > 0 ? "#A99AF5" : C.white} icone={<Clock size={18} />} />
          </div>

          {/* Classes A/B/C */}
          {!semDados && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 10, marginTop: 14 }}>
              {(["A", "B", "C"] as const).map((c) => (
                <div key={c} style={{ background: C.cardInner, borderRadius: 12, padding: "12px 14px", borderLeft: `4px solid ${COR_CLASSE[c]}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                    <strong style={{ color: C.white, fontSize: 16 }}>Classe {c}</strong>
                    <span style={{ color: COR_CLASSE[c], fontWeight: 700, fontSize: 18 }}>{pct(r.classes[c].pctReceita)}</span>
                  </div>
                  <p style={{ color: C.textMuted, fontSize: 13, margin: "3px 0 6px" }}>{r.classes[c].produtos} produto{r.classes[c].produtos === 1 ? "" : "s"} · {brl(r.classes[c].receita)}</p>
                  <p style={{ color: C.textSec, fontSize: 13.5, margin: 0, lineHeight: 1.45 }}>{DESC_CLASSE[c]}</p>
                </div>
              ))}
            </div>
          )}

          {/* Gráfico de Pareto */}
          {!semDados && (
            <div style={{ marginTop: 16 }}>
              <p style={{ color: C.textSec, fontSize: 14.5, fontWeight: 500, margin: "0 0 4px" }}>Curva ABC · top {pareto.length} produtos por faturamento</p>
              <div style={{ width: "100%", height: 290 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={pareto} margin={{ top: 8, right: 4, left: -14, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="white" strokeOpacity={0.05} />
                    <XAxis dataKey="curto" interval={0} angle={-30} textAnchor="end" height={62} tick={{ fill: C.textMuted, fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis yAxisId="receita" hide />
                    <YAxis yAxisId="pct" orientation="right" domain={[0, 100]} ticks={[0, 25, 50, 80, 95, 100]} tickFormatter={(v) => `${v}%`} tick={{ fill: C.textMuted, fontSize: 12 }} axisLine={false} tickLine={false} width={44} />
                    <Tooltip content={<TooltipPareto />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
                    <ReferenceLine yAxisId="pct" y={80} stroke="#7C6CF0" strokeDasharray="4 4" strokeOpacity={0.7} />
                    <ReferenceLine yAxisId="pct" y={95} stroke="#00B4D8" strokeDasharray="4 4" strokeOpacity={0.7} />
                    <Bar yAxisId="receita" dataKey="receita" radius={[6, 6, 0, 0]}>
                      {pareto.map((p, i) => <Cell key={i} fill={COR_CLASSE[p.classe]} />)}
                    </Bar>
                    <Line yAxisId="pct" type="monotone" dataKey="acumulado" stroke="#F57C00" strokeWidth={2.5} dot={{ r: 3, fill: "#F57C00", strokeWidth: 0 }} activeDot={{ r: 5 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 2 }}>
                {(["A", "B", "C"] as const).map((c) => (
                  <span key={c} style={{ display: "flex", alignItems: "center", gap: 6, color: C.textSec, fontSize: 13 }}><span style={{ width: 9, height: 9, borderRadius: 3, background: COR_CLASSE[c], display: "inline-block" }} /> Classe {c}</span>
                ))}
                <span style={{ display: "flex", alignItems: "center", gap: 6, color: C.textSec, fontSize: 13 }}><span style={{ width: 14, height: 3, borderRadius: 2, background: "#F57C00", display: "inline-block" }} /> % acumulado da receita</span>
              </div>
            </div>
          )}

          {/* Abas */}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "20px 0 12px", paddingTop: 16, borderTop: `1px solid ${C.border}` }}>
            {([["abc", "Ranking ABC"], ["giro", "Giro e reposição"], ["parados", `Sem vendas (${r.resumo.parados})`]] as const).map(([k, l]) => (
              <button key={k} type="button" onClick={() => mudarAba(k)} style={{
                padding: "8px 16px", borderRadius: 9, border: `1px solid ${aba === k ? C.purple1 : C.border}`, fontSize: 14.5, fontWeight: 500, cursor: "pointer",
                background: aba === k ? C.purple1 : "rgba(255,255,255,0.02)", color: aba === k ? C.white : C.textSec,
              }}>{l}</button>
            ))}
          </div>

          {aba === "giro" && (
            <p style={{ color: C.textMuted, fontSize: 13.5, margin: "0 0 10px", display: "flex", gap: 6, alignItems: "flex-start", lineHeight: 1.5 }}>
              <Info size={14} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>&quot;Dura&quot; é quantos dias o estoque atual aguenta no ritmo de venda dos últimos {dias} dias. Até {COBERTURA_REPOR_DIAS} dias pede reposição; a sugestão repõe para {COBERTURA_ALVO_DIAS} dias. É uma estimativa: leve em conta o prazo do seu fornecedor e a sazonalidade.</span>
            </p>
          )}

          {aba !== "parados" ? (
            semDados ? (
              <p style={{ color: C.textMuted, fontSize: 15, textAlign: "center", padding: "24px 0", margin: 0 }}>Sem vendas no período.</p>
            ) : (
              <>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {exibidas.map((l) => (
                    <LinhaProduto key={l.produtoId} linha={l} posicao={r.linhas.indexOf(l) + 1} aberto={abertos.has(`${aba}-${l.produtoId}`)} onToggle={() => alternar(`${aba}-${l.produtoId}`)} modo={aba} />
                  ))}
                </div>
                <PaginacaoABC pagina={paginaAtual} totalPaginas={totalPaginas} total={lista.length} onChange={setPag} />
              </>
            )
          ) : r.parados.length === 0 ? (
            <p style={{ color: C.textMuted, fontSize: 15, textAlign: "center", padding: "24px 0", margin: 0 }}>Todos os produtos com estoque tiveram vendas nos últimos {dias} dias. Ótimo giro!</p>
          ) : (
            <>
              <p style={{ color: C.textMuted, fontSize: 13.5, margin: "0 0 10px", lineHeight: 1.5 }}>
                Produtos com estoque que não venderam nos últimos {dias} dias (produtos recém-cadastrados também aparecem aqui). Uma promoção ou um combo pode transformar esse estoque em caixa.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {paradosPagina.map((p) => (
                  <div key={p.produtoId} style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", border: `1px solid ${C.border}`, borderRadius: 12, padding: "11px 14px", background: "rgba(255,255,255,0.015)" }}>
                    <span style={{ flex: "1 1 180px", minWidth: 0 }}>
                      <span style={{ display: "block", color: C.white, fontSize: 15.5, fontWeight: 600, wordBreak: "break-word" }}>{p.nome}</span>
                      <span style={{ display: "block", color: C.textMuted, fontSize: 12.5 }}>SKU {p.sku}</span>
                    </span>
                    <span style={{ minWidth: 80 }}><span style={{ display: "block", color: C.textMuted, fontSize: 11.5, textTransform: "uppercase" }}>Estoque</span><strong style={{ color: C.white, fontSize: 15 }}>{p.estoque} un.</strong></span>
                    <span style={{ minWidth: 110 }}><span style={{ display: "block", color: C.textMuted, fontSize: 11.5, textTransform: "uppercase" }}>Dinheiro parado</span><strong style={{ color: "#A99AF5", fontSize: 15 }}>{brl(p.capitalParado)}</strong></span>
                    <span style={{ minWidth: 120 }}><span style={{ display: "block", color: C.textMuted, fontSize: 11.5, textTransform: "uppercase" }}>Última venda</span><strong style={{ color: C.white, fontSize: 15 }}>{p.diasSemVender === null ? "Nunca vendeu" : p.diasSemVender === 0 ? "Hoje" : `há ${p.diasSemVender} dia${p.diasSemVender === 1 ? "" : "s"}`}</strong></span>
                  </div>
                ))}
              </div>
              <PaginacaoABC pagina={paginaAtual} totalPaginas={totalPaginas} total={r.parados.length} onChange={setPag} />
            </>
          )}
        </>
      )}
    </Card>
  );
}