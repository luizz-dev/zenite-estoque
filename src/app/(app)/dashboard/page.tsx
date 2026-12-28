"use client";

// Destino: src/app/(app)/dashboard/page.tsx
import { useMemo, useState, type ReactNode } from "react";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { Coins, Boxes, FileText, AlertTriangle, ArrowUp, ArrowDown, ExternalLink, Wallet, Info } from "lucide-react";
import { C, LIMITE_ANUAL_MEI } from "@/lib/constants";
import { brl, variacaoNumerica, ehVendaSemNota, variacoesComEstoqueBaixo, calcularLucroMes, ticketPorFormaPagamento, tendenciaOperacional } from "@/lib/utils";
import { rotuloVariacao } from "@/lib/estoque/variacoes";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { BtnGhost } from "@/components/ui/Button";
import { Topbar } from "@/components/layout/Topbar";
import { useApp } from "@/context/AppContext";
import Link from "next/link";
import { PageLoading } from "@/components/ui/Loading";
import dynamic from "next/dynamic";

// O Giro e Curva ABC é pesado e fica no fim da página: só é baixado quando o Dashboard abre.
const GiroCurvaABC = dynamic(() => import("@/components/dashboard/GiroCurvaABC").then((m) => m.GiroCurvaABC), {
  ssr: false,
  loading: () => <div style={{ height: 160, marginTop: 14, borderRadius: 14, background: "rgba(255,255,255,0.03)" }} />,
});;

const BAR_COLORS = ["#7C6CF0", "#00B4D8", "#F57C00", "#A99AF5", "#4ADE80"];
const URL_GUIA_DAS = "https://www8.receita.fazenda.gov.br/SimplesNacional/aplicacoes.aspx?id=21";

function ChartTooltipTicket({ active, payload }: { active?: boolean; payload?: { payload: { forma: string; total: number; ticketMedio: number; qtd: number } }[] }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div style={{ background: C.sidebar, border: `1px solid ${C.border}`, borderRadius: 10, padding: "9px 12px", fontSize: 16, boxShadow: "0 8px 24px rgba(0,0,0,0.35)" }}>
      <p style={{ color: C.white, margin: "0 0 4px", fontWeight: 700, fontSize: 17 }}>{d.forma}</p>
      <p style={{ color: C.textSec, margin: "2px 0" }}>Total no mês: <strong style={{ color: C.white }}>{brl(d.total)}</strong></p>
      <p style={{ color: C.textSec, margin: "2px 0" }}>Ticket médio: <strong style={{ color: C.white }}>{brl(d.ticketMedio)}</strong></p>
      <p style={{ color: C.textMuted, margin: "2px 0" }}>{d.qtd} venda{d.qtd > 1 ? "s" : ""}</p>
    </div>
  );
}

function ChartTooltipTendencia({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: C.sidebar, border: `1px solid ${C.border}`, borderRadius: 10, padding: "9px 12px", fontSize: 16, boxShadow: "0 8px 24px rgba(0,0,0,0.35)" }}>
      <p style={{ color: C.white, margin: "0 0 6px", fontWeight: 700, fontSize: 17 }}>{label}</p>
      {payload.map((p) => (
        <p key={p.name} style={{ color: C.textSec, margin: "2px 0", display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: p.color, display: "inline-block" }} />
          {p.name}: <strong style={{ color: C.white }}>{p.value}</strong>
        </p>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const { produtos, produtosArquivados, notas, movimentacoes, contasFixas, naoLidas, carregando } = useApp();
  const [considerarContas, setConsiderarContas] = useState(true);

  // O custo de cada venda vem do cadastro do produto — inclusive dos ARQUIVADOS,
  // senão as vendas deles entrariam no lucro com custo zero.
  const produtosComCusto = useMemo(() => [...produtos, ...produtosArquivados], [produtos, produtosArquivados]);
  const { lucroBruto, totalContas, lucroLiquido } = useMemo(
    () => calcularLucroMes(notas, produtosComCusto, contasFixas, considerarContas, movimentacoes),
    [notas, produtosComCusto, contasFixas, considerarContas, movimentacoes]
  );
  const lucroExibido = considerarContas ? lucroLiquido : lucroBruto;

  const dadosTicket = useMemo(() => ticketPorFormaPagamento(notas, movimentacoes), [notas, movimentacoes]);
  const dadosTendencia = useMemo(() => tendenciaOperacional(notas, movimentacoes), [notas, movimentacoes]);

  // ---- Faturamento real, por usuário ----
  // Soma: (1) notas fiscais AUTORIZADAS + (2) vendas da baixa (motivo "Venda")
  // que ainda NÃO têm nota. Quando a nota da venda é emitida, a venda passa a
  // ter notaId e deixa de entrar em (2) — o valor passa a vir da nota (1),
  // então nada é contado duas vezes.
  const faturamento = useMemo(() => {
    const hoje = new Date();
    const mesAnteriorData = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
    const mesmoMes = (iso: string, ref: Date) => {
      const d = new Date(iso);
      return d.getMonth() === ref.getMonth() && d.getFullYear() === ref.getFullYear();
    };

    const autorizadas = notas.filter((n) => n.statusFiscal === "autorizada");
    const vendasSemNota = movimentacoes.filter(ehVendaSemNota);

    const somaNotas = (lista: typeof autorizadas) => lista.reduce((a, n) => a + n.valorTotal, 0);
    const somaVendas = (lista: typeof vendasSemNota) => lista.reduce((a, m) => a + (m.valor ?? 0), 0);

    const notasMesAtual = autorizadas.filter((n) => mesmoMes(n.emitidaEm, hoje));
    const notasMesAnterior = autorizadas.filter((n) => mesmoMes(n.emitidaEm, mesAnteriorData));
    const notasAno = autorizadas.filter((n) => new Date(n.emitidaEm).getFullYear() === hoje.getFullYear());

    const vendasMesAtual = vendasSemNota.filter((m) => mesmoMes(m.data, hoje));
    const vendasMesAnterior = vendasSemNota.filter((m) => mesmoMes(m.data, mesAnteriorData));
    const vendasAno = vendasSemNota.filter((m) => new Date(m.data).getFullYear() === hoje.getFullYear());

    return {
      mesAtual: somaNotas(notasMesAtual) + somaVendas(vendasMesAtual),
      mesAnterior: somaNotas(notasMesAnterior) + somaVendas(vendasMesAnterior),
      anualAcumulado: somaNotas(notasAno) + somaVendas(vendasAno),
      qtdMesAtual: notasMesAtual.length,
      // parcela do mês que veio só da baixa (sem nota emitida)
      vendasBaixaMes: somaVendas(vendasMesAtual),
    };
  }, [notas, movimentacoes]);

  if (carregando) return <PageLoading titulo="Dashboard" />;

  const totalUnidadesEstoque = produtos.reduce((a, p) => a + p.quantidade, 0);

  const variacaoMes = variacaoNumerica(faturamento.mesAtual, faturamento.mesAnterior);

  const metrics: { label: string; val: string; delta: string; pos?: boolean; neutral?: boolean; icon: ReactNode; glow: string; extra?: number }[] = [
    { label: "Faturamento do Mês", val: brl(faturamento.mesAtual), delta: `${variacaoMes >= 0 ? "+" : ""}${variacaoMes.toFixed(1).replace(".", ",")}% vs. mês anterior`, pos: variacaoMes >= 0, icon: <Coins size={22} />, glow: "rgba(72,55,232,0.2)", extra: faturamento.vendasBaixaMes },
    { label: "Total em Estoque", val: `${totalUnidadesEstoque} un.`, delta: `${produtos.length} produto${produtos.length !== 1 ? "s" : ""} cadastrado${produtos.length !== 1 ? "s" : ""}`, neutral: true, icon: <Boxes size={22} />, glow: "rgba(0,180,216,0.2)" },
    { label: "Notas Fiscais Emitidas", val: `${notas.length}`, delta: `${faturamento.qtdMesAtual} este mês`, pos: true, icon: <FileText size={22} />, glow: "rgba(87,57,196,0.2)" },
    { label: "Alertas Ativos", val: `${naoLidas}`, delta: naoLidas > 0 ? `${naoLidas} pendente${naoLidas > 1 ? "s" : ""}` : "Tudo em dia", pos: naoLidas === 0, icon: <AlertTriangle size={22} />, glow: "rgba(245,124,0,0.2)" },
  ];

  // MEI.limiteAnualMEI continua fixo de propósito — é o teto legal de
  // faturamento do MEI (R$ 81.000/ano), não um dado da empresa do usuário.
  const pctLimite = Math.round((faturamento.anualAcumulado / LIMITE_ANUAL_MEI) * 100);
  const toneLimite = pctLimite >= 85 ? "red" : pctLimite >= 60 ? "amber" : "purple";
  const restante = LIMITE_ANUAL_MEI - faturamento.anualAcumulado;
  // Alerta por variação (tamanho/cor): cada uma é comparada com a quantidade mínima do produto.
  const baixoEstoque = variacoesComEstoqueBaixo(produtos);

  return (
    <div className="zn-page-enter">
      <Topbar titulo="Dashboard" />

      <div className="zn-grid-metricas" style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 14 }}>
        {metrics.map((m, i) => (
          <Card key={i} style={{ position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", right: -30, top: -30, width: 100, height: 100, borderRadius: "50%", background: m.glow, filter: "blur(20px)" }} />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <p style={{ color: C.textSec, fontSize: 14, fontWeight: 500, margin: 0 }}>{m.label}</p>
              <div style={{ width: 30, height: 30, borderRadius: 8, background: "rgba(255,255,255,0.04)", display: "flex", alignItems: "center", justifyContent: "center", color: "#9D8DF1" }}>{m.icon}</div>
            </div>
            <p style={{ color: C.white, fontSize: 26, fontWeight: 700, margin: "10px 0 0" }}>{m.val}</p>
            {m.extra !== undefined && (
              <p
                title="Faturamento somente das vendas registradas na baixa de estoque que ainda não tiveram NF-e emitida. Já está incluído no valor acima; quando a nota for emitida, esse valor passa a vir da nota."
                style={{ color: C.textMuted, fontSize: 12.5, margin: "4px 0 0", display: "flex", alignItems: "center", gap: 4, cursor: "help", width: "fit-content" }}
              >
                <Info size={12} /> {brl(m.extra)} em vendas sem nota
              </p>
            )}
            <p style={{ color: m.neutral ? C.textMuted : m.pos ? C.green : C.amber, fontSize: 14.5, fontWeight: 500, margin: "7px 0 0", display: "flex", alignItems: "center", gap: 4 }}>
              {m.neutral ? <Boxes size={13} /> : m.pos ? <ArrowUp size={13.5} /> : <ArrowDown size={13.5} />} {m.delta}
            </p>
          </Card>
        ))}
      </div>

      <div className="zn-grid-duas" style={{ display: "grid", gridTemplateColumns: "1.6fr 1fr", gap: 14, marginTop: 14 }}>
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
            <div>
              <h3 style={{ color: C.white, fontSize: 20, fontWeight: 700, margin: 0 }}>Limite Anual do MEI</h3>
              <p style={{ color: C.textSec, fontSize: 16, margin: "2px 0 0" }}>Simples Nacional · Ano-calendário 2026</p>
            </div>
            <Badge tone={toneLimite}>{pctLimite}% utilizado</Badge>
          </div>
          <div style={{ marginTop: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
              <span style={{ color: C.white, fontSize: 18, fontWeight: 700 }}>{brl(faturamento.anualAcumulado)}</span>
              <span style={{ color: C.textMuted, fontSize: 16 }}>de {brl(LIMITE_ANUAL_MEI)}</span>
            </div>
            <ProgressBar pct={pctLimite} tone={toneLimite as "purple" | "amber" | "red"} />
            <p style={{ color: C.textSec, fontSize: 16, margin: "10px 0 0", lineHeight: 1.55 }}>
              Restam <strong style={{ color: C.white }}>{brl(restante)}</strong> até o teto anual permitido para o MEI.
              {pctLimite >= 85 && " Atenção: você está próximo do limite — avalie o desenquadramento para ME."}
            </p>
            <a href={URL_GUIA_DAS} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none", display: "block", marginTop: 14 }}>
              <BtnGhost icon={<ExternalLink size={18} />} style={{ width: "100%" }}>Ver Guia do DAS (PGMEI)</BtnGhost>
            </a>
          </div>
        </Card>

        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <p style={{ color: C.textSec, fontSize: 14, fontWeight: 500, margin: 0 }}>Este mês · {considerarContas ? "Lucro líquido estimado" : "Lucro bruto"}</p>
              <h3 style={{ color: C.white, fontSize: 18, fontWeight: 700, margin: "2px 0 0" }}>Lucro do Mês</h3>
            </div>
            <div style={{ width: 30, height: 30, borderRadius: 8, background: "rgba(255,255,255,0.04)", display: "flex", alignItems: "center", justifyContent: "center", color: C.cyanText, flexShrink: 0 }}>
              <Wallet size={22} />
            </div>
          </div>
          <p style={{ color: lucroExibido >= 0 ? C.white : C.red, fontSize: 26, fontWeight: 700, margin: "16px 0 0" }}>{brl(lucroExibido)}</p>
          <p style={{ color: C.textMuted, fontSize: 14, fontWeight: 500, margin: "7px 0 16px" }}>
            Estimativa: (preço de venda − preço de custo) dos itens vendidos{considerarContas ? " − contas do mês (fixas + eventuais com data neste mês)" : ""}. Não inclui impostos, a menos que estejam nas contas.
          </p>

          <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", marginBottom: 12 }}>
            <input type="checkbox" checked={considerarContas} onChange={(e) => setConsiderarContas(e.target.checked)} style={{ accentColor: C.purple1, width: 15, height: 15, cursor: "pointer" }} />
            <span style={{ color: C.textSec, fontSize: 14 }}>Considerando as contas do mês ({brl(totalContas)})</span>
          </label>

          <Link href="/contas" style={{ textDecoration: "none" }}>
            <BtnGhost icon={<FileText size={18} />} style={{ width: "100%" }}>Gerenciar Contas Fixas</BtnGhost>
          </Link>
        </Card>
      </div>

      <div className="zn-grid-duas" style={{ display: "grid", gridTemplateColumns: "1.9fr 1fr", gap: 14, marginTop: 14 }}>
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <h3 style={{ color: C.white, fontSize: 18, fontWeight: 700, margin: 0 }}>Ticket Médio por Forma de Pagamento</h3>
              <p style={{ color: C.textSec, fontSize: 16, margin: "2px 0 0" }}>Comparativo do mês atual</p>
            </div>
          </div>
          <div style={{ width: "100%", height: 210, marginTop: 10 }}>
            {dadosTicket.length === 0 ? (
              <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: C.textMuted, fontSize: 13.5 }}>
                Nenhuma venda registrada este mês ainda.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dadosTicket} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="white" strokeOpacity={0.05} />
                  <XAxis dataKey="forma" tick={{ fill: C.textMuted, fontSize: 14.5 }} axisLine={false} tickLine={false} />
                  <YAxis hide />
                  <Tooltip content={<ChartTooltipTicket />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
                  <Bar dataKey="total" radius={[8, 8, 0, 0]}>
                    {dadosTicket.map((_, i) => <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ color: C.white, fontSize: 18, fontWeight: 700, margin: 0 }}>Alertas de Estoque</h3>
            <Link href="/alertas" style={{ color: C.amber, display: "flex" }}><AlertTriangle size={22} /></Link>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 20 }}>
            {baixoEstoque.length === 0 && <p style={{ color: C.textMuted, fontSize: 14.5 }}>Nenhum item com estoque baixo agora.</p>}
            {baixoEstoque.map(({ produto: p, variacao: v, status }) => (
              <div key={v.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", border: "1px solid rgba(245,124,0,0.18)", background: "rgba(245,124,0,0.04)", borderRadius: 12, padding: "10px 12px" }}>
                <div>
                  <p style={{ color: C.white, fontSize: 15.5, fontWeight: 500, margin: 0 }}>{p.nome}{rotuloVariacao(v) ? ` · ${rotuloVariacao(v)}` : ""}</p>
                  <p style={{ color: C.textMuted, fontSize: 14, margin: "2px 0 0" }}>SKU {v.sku} · mínimo {p.quantidadeMinima} un.</p>
                </div>
                <Badge tone={status === "critico" ? "red" : "amber"}>{v.quantidade} un.</Badge>
              </div>
            ))}
          </div>
          <Link href="/alertas" style={{ display: "block", marginTop: 16, textAlign: "center", color: C.cyanText, fontSize: 14, fontWeight: 500, textDecoration: "none" }}>Ver todos os alertas →</Link>
        </Card>
      </div>

      <Card style={{ marginTop: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
          <div>
            <h3 style={{ color: C.white, fontSize: 18, fontWeight: 700, margin: 0 }}>Tendência Operacional</h3>
            <p style={{ color: C.textSec, fontSize: 16, margin: "2px 0 0" }}>Saídas de estoque vs. NF-e emitidas</p>
          </div>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 6, color: C.textSec, fontSize: 13.5 }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#7C6CF0", display: "inline-block" }} /> Saídas
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: 6, color: C.textSec, fontSize: 13.5 }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#00B4D8", display: "inline-block" }} /> NF-e
            </span>
          </div>
        </div>
        <div style={{ width: "100%", height: 260, marginTop: 14 }}>
          {dadosTendencia.every((m) => m.saidas === 0 && m.nfe === 0) ? (
            <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: C.textMuted, fontSize: 13.5 }}>
              Ainda não há movimentações ou notas emitidas para mostrar aqui.
            </div>
          ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={dadosTendencia} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="gradSaidas" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7C6CF0" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#7C6CF0" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradNfe" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00B4D8" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#00B4D8" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="white" strokeOpacity={0.05} />
              <XAxis dataKey="mes" tick={{ fill: C.textMuted, fontSize: 13.5 }} axisLine={false} tickLine={false} />
              <YAxis hide />
              <Tooltip content={<ChartTooltipTendencia />} cursor={{ stroke: C.border, strokeWidth: 1 }} />
              <Area type="monotone" name="Saídas" dataKey="saidas" stroke="#7C6CF0" strokeWidth={2.5} fill="url(#gradSaidas)" dot={{ r: 3.5, fill: "#7C6CF0", strokeWidth: 0 }} activeDot={{ r: 5 }} />
              <Area type="monotone" name="NF-e" dataKey="nfe" stroke="#00B4D8" strokeWidth={2.5} fill="url(#gradNfe)" dot={{ r: 3.5, fill: "#00B4D8", strokeWidth: 0 }} activeDot={{ r: 5 }} />
            </AreaChart>
          </ResponsiveContainer>
          )}
        </div>
      </Card>

      {/* Giro e Curva ABC: só plano Zênite (no Lite aparece um convite para conhecer o plano) */}
      <GiroCurvaABC />
    </div>
  );
}