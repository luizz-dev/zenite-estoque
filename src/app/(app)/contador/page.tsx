"use client";

// Destino: src/app/(app)/contador/page.tsx
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FileArchive, FileSpreadsheet, FileText, Download, ChevronLeft, ChevronRight, Monitor, Lock, AlertTriangle, ClipboardList } from "lucide-react";
import { C, infoPlano } from "@/lib/constants";
import { Card } from "@/components/ui/Card";
import { BtnPrimary, BtnGhost } from "@/components/ui/Button";
import { Topbar } from "@/components/layout/Topbar";
import { PageLoading } from "@/components/ui/Loading";
import { useApp } from "@/context/AppContext";

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

type Resumo = { xml: number; notas: number; autorizadas: number; canceladas: number; vendas: number };
type Periodo = { ano: number; mes: number }; // mes: 0 = janeiro ... 11 = dezembro

export default function ContadorPage() {
  const { assinatura, notas, carregando } = useApp();
  const hoje = new Date();
  const [periodo, setPeriodo] = useState<Periodo>({ ano: hoje.getFullYear(), mes: hoje.getMonth() });
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [lendo, setLendo] = useState(false);
  const [baixando, setBaixando] = useState<string | null>(null);
  const [erro, setErro] = useState("");

  const ehZenite = infoPlano(assinatura?.plano).tier === "zenite";

  const anosDisponiveis = useMemo(() => {
    const atual = new Date().getFullYear();
    const menor = (notas ?? []).reduce((m, n) => Math.min(m, new Date(n.emitidaEm).getFullYear()), atual);
    return Array.from({ length: atual - menor + 1 }, (_, i) => atual - i);
  }, [notas]);

  useEffect(() => {
    if (!ehZenite) return;
    let cancelado = false;
    setLendo(true);
    setResumo(null);
    setErro("");
    fetch(`/api/contador/resumo?ano=${periodo.ano}&mes=${periodo.mes + 1}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: Resumo | null) => { if (!cancelado) setResumo(j); })
      .catch(() => {})
      .finally(() => { if (!cancelado) setLendo(false); });
    return () => { cancelado = true; };
  }, [periodo, ehZenite]);

  if (carregando) return <PageLoading titulo="Contador" sub="Exportar documentos do mês" />;

  const noMaisRecente = periodo.ano === hoje.getFullYear() && periodo.mes === hoje.getMonth();
  const noMaisAntigo = periodo.ano <= anosDisponiveis[anosDisponiveis.length - 1] && periodo.mes === 0;
  const irMes = (delta: number) => {
    const d = new Date(periodo.ano, periodo.mes + delta, 1);
    setPeriodo({ ano: d.getFullYear(), mes: d.getMonth() });
  };
  const estiloSeletor = { background: C.cardInner, border: `1px solid ${C.border}`, borderRadius: 9, padding: "7px 10px", fontSize: 14.5, color: C.white, cursor: "pointer" } as const;
  const estiloSeta = (off: boolean) => ({ display: "flex", alignItems: "center", justifyContent: "center", width: 34, height: 34, borderRadius: 8, border: `1px solid ${C.border}`, background: "rgba(255,255,255,0.02)", color: off ? C.textMuted : C.white, cursor: off ? "not-allowed" : "pointer", opacity: off ? 0.5 : 1 }) as const;

  const baixar = async (tipo: string) => {
    setErro("");
    setBaixando(tipo);
    try {
      const r = await fetch(`/api/contador/${tipo}?ano=${periodo.ano}&mes=${periodo.mes + 1}`);
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        setErro(j.erro || "Não foi possível gerar o arquivo.");
        return;
      }
      const blob = await r.blob();
      const nome = /filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") || "")?.[1] ?? `zenite-${tipo}`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nome;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setErro("Sem conexão com o servidor. Tente novamente.");
    } finally {
      setBaixando(null);
    }
  };

  const cartoes = [
    {
      tipo: "xml", icone: <FileArchive size={22} />, titulo: "XMLs das notas autorizadas",
      descricao: "Arquivo .zip com o XML de cada nota autorizada no mês. As notas canceladas vão numa pasta separada.",
      info: resumo ? `${resumo.autorizadas} autorizada(s)${resumo.canceladas ? ` e ${resumo.canceladas} cancelada(s)` : ""}` : "",
      vazio: !!resumo && resumo.xml === 0, motivoVazio: "Nenhuma nota autorizada neste mês.", botao: "Baixar .zip",
    },
    {
      tipo: "notas", icone: <FileSpreadsheet size={22} />, titulo: "Relatório de notas emitidas",
      descricao: "Planilha (CSV) com todas as notas do mês: número, data, destinatário, valor, situação e chave de acesso.",
      info: resumo ? `${resumo.notas} nota(s) no mês` : "",
      vazio: !!resumo && resumo.notas === 0, motivoVazio: "Nenhuma nota emitida neste mês.", botao: "Baixar CSV",
    },
    {
      tipo: "vendas-estoque", icone: <ClipboardList size={22} />, titulo: "Vendas e estoque",
      descricao: "Planilha (CSV) com as vendas do mês e a posição atual do estoque, por produto, tamanho e cor.",
      info: resumo ? `${resumo.vendas} venda(s) no mês` : "",
      vazio: false, motivoVazio: "", botao: "Baixar CSV",
    },
    {
      tipo: "pdf", icone: <FileText size={22} />, titulo: "Resumo do mês (PDF)",
      descricao: "Faturamento, quantidade e lista de notas, contas do mês e posição do estoque, em um relatório para imprimir ou enviar.",
      info: "", vazio: false, motivoVazio: "", botao: "Baixar PDF",
    },
  ];

  return (
    <div className="zn-page-enter">
      <Topbar titulo="Exportar para o Contador" sub="Documentos e relatórios do mês" />

      {/* Celular: disponível só no computador */}
      <div className="zn-mobile-only">
        <Card>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 12, padding: "10px 0" }}>
            <div style={{ width: 52, height: 52, borderRadius: 14, background: "rgba(72,55,232,0.15)", display: "flex", alignItems: "center", justifyContent: "center", color: C.purpleText }}>
              <Monitor size={24} />
            </div>
            <h3 style={{ color: C.white, fontSize: 17, fontWeight: 700, margin: 0 }}>Disponível no computador</h3>
            <p style={{ color: C.textSec, fontSize: 14.5, lineHeight: 1.6, margin: 0 }}>
              A exportação para o contador só pode ser feita pelo computador. Abra o Zênite em um computador para baixar os arquivos.
            </p>
          </div>
        </Card>
      </div>

      <div className="zn-desktop-only">
        {!ehZenite ? (
          <Card>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 12, padding: "16px 0" }}>
              <div style={{ width: 52, height: 52, borderRadius: 14, background: "rgba(245,124,0,0.12)", border: "1px solid rgba(245,124,0,0.3)", display: "flex", alignItems: "center", justifyContent: "center", color: C.orange }}>
                <Lock size={24} />
              </div>
              <h3 style={{ color: C.white, fontSize: 17, fontWeight: 700, margin: 0 }}>Recurso do plano Zênite</h3>
              <p style={{ color: C.textSec, fontSize: 14.5, lineHeight: 1.6, margin: 0, maxWidth: 460 }}>
                A exportação para o contador (XMLs, relatórios e resumo em PDF) está disponível no plano Zênite. Faça o upgrade para liberar.
              </p>
              <Link href="/perfil" style={{ textDecoration: "none" }}><BtnPrimary>Ver planos</BtnPrimary></Link>
            </div>
          </Card>
        ) : (
          <>
            <Card style={{ marginBottom: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                <div>
                  <p style={{ color: C.white, fontSize: 16.5, fontWeight: 600, margin: 0 }}>{MESES[periodo.mes]} de {periodo.ano}</p>
                  <p style={{ color: C.textMuted, fontSize: 14, margin: "2px 0 0" }}>Escolha o mês que o contador pediu.</p>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                  <button type="button" onClick={() => irMes(-1)} disabled={noMaisAntigo} style={estiloSeta(noMaisAntigo)} aria-label="Mês anterior"><ChevronLeft size={16} /></button>
                  <select value={periodo.mes} onChange={(e) => setPeriodo({ ano: periodo.ano, mes: Number(e.target.value) })} style={estiloSeletor} aria-label="Mês">
                    {MESES.map((m, i) => <option key={m} value={i}>{m}</option>)}
                  </select>
                  <select value={periodo.ano} onChange={(e) => setPeriodo({ ano: Number(e.target.value), mes: periodo.mes })} style={estiloSeletor} aria-label="Ano">
                    {anosDisponiveis.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                  <button type="button" onClick={() => irMes(1)} disabled={noMaisRecente} style={estiloSeta(noMaisRecente)} aria-label="Próximo mês"><ChevronRight size={16} /></button>
                  <BtnGhost onClick={() => setPeriodo({ ano: hoje.getFullYear(), mes: hoje.getMonth() })} disabled={noMaisRecente}>Mês atual</BtnGhost>
                </div>
              </div>
            </Card>

            {erro && (
              <div style={{ borderRadius: 10, border: "1px solid rgba(248,113,113,0.3)", background: "rgba(248,113,113,0.08)", padding: "10px 14px", marginBottom: 16, color: C.red, fontSize: 14.5, display: "flex", alignItems: "center", gap: 8 }}>
                <AlertTriangle size={16} style={{ flexShrink: 0 }} /> {erro}
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14 }}>
              {cartoes.map((c) => {
                const desativado = lendo || c.vazio || baixando !== null;
                return (
                  <Card key={c.tipo}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 10, height: "100%" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <div style={{ width: 44, height: 44, borderRadius: 12, background: "rgba(72,55,232,0.15)", display: "flex", alignItems: "center", justifyContent: "center", color: C.purpleText, flexShrink: 0 }}>{c.icone}</div>
                        <h3 style={{ color: C.white, fontSize: 16, fontWeight: 700, margin: 0 }}>{c.titulo}</h3>
                      </div>
                      <p style={{ color: C.textSec, fontSize: 14, lineHeight: 1.55, margin: 0, flex: 1 }}>{c.descricao}</p>
                      <p style={{ color: c.vazio ? C.amber : C.textMuted, fontSize: 13.5, margin: 0, minHeight: 18 }}>
                        {lendo ? "Consultando..." : c.vazio ? c.motivoVazio : c.info}
                      </p>
                      <BtnPrimary icon={<Download size={16} />} disabled={desativado} onClick={() => baixar(c.tipo)} style={{ width: "100%" }}>
                        {baixando === c.tipo ? "Gerando..." : c.botao}
                      </BtnPrimary>
                    </div>
                  </Card>
                );
              })}
            </div>

            <p style={{ color: C.textMuted, fontSize: 13.5, lineHeight: 1.6, margin: "16px 2px 0" }}>
              O estoque nos relatórios mostra a posição no dia em que o arquivo é gerado. Notas emitidas em ambiente de teste não têm valor fiscal.
            </p>
          </>
        )}
      </div>
    </div>
  );
}