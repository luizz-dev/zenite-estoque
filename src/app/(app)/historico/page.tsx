"use client";

import { useEffect, useMemo, useState } from "react";
import { Filter, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, FileText, Printer, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { C, STATUS_FISCAL_INFO } from "@/lib/constants";
import { FORMAS_PAGAMENTO } from "@/lib/constants";
import { brl, MOTIVO_VENDA } from "@/lib/utils";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Topbar } from "@/components/layout/Topbar";
import { useApp } from "@/context/AppContext";
import type { StatusFiscal, EventoNota, NotaFiscal } from "@/lib/types";
import { ModalEventoNota } from "@/components/notas/ModalEventoNota";
import { dentroDoPrazoDeCancelamento, limiteCancelamento } from "@/lib/notas/regras";
import { PageLoading } from "@/components/ui/Loading";
import { BtnPrimary } from "@/components/ui/Button";
import { ModalNFeMulti } from "@/components/estoque/ModalNFeMulti";
import type { Movimentacao } from "@/lib/types";

const ITENS_POR_PAGINA = 10;
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
type Periodo = { ano: number; mes: number }; // mes: 0 = janeiro ... 11 = dezembro
type FiltroStatus = "todos" | StatusFiscal;
type Sugestao = { grupo: "Notas" | "Clientes" | "Produtos"; texto: string; rotulo: string };

type Evento =
  | { tipo: "entrada" | "saida"; id: string; item: string; qtd: number; motivo?: string | null; observacao?: string | null; data: string; valor?: number | null; notaId?: string | null; mov: Movimentacao }
  | { tipo: "nfe"; id: string; numero: number; itens: { nome: string; sku: string; ncm: string; cfop: string; quantidade: number; valorUnitario: number }[]; valorTotal: number; destinatarioNome: string; destinatarioDoc: string; destinatarioUf: string; formaPagamento: string; statusFiscal: StatusFiscal; motivoRejeicao?: string | null; temDanfe?: boolean; autorizadaEm?: string | null; eventos?: EventoNota[]; emitidaEm: string; data: string };

export default function HistoricoPage() {
  const { movimentacoes, notas, produtos, empresa, carregando, recarregarTudo } = useApp();
  const router = useRouter();
  const [vendaParaNota, setVendaParaNota] = useState<Movimentacao | null>(null);
  const [filtro, setFiltro] = useState<"todos" | "entrada" | "saida" | "nfe">("todos");
  const [expandido, setExpandido] = useState<Set<string>>(new Set());
  const [pagina, setPagina] = useState(1);
  // Consulta da situação de notas pendentes na SEFAZ
  const [consultando, setConsultando] = useState<string | null>(null);
  const [avisoConsulta, setAvisoConsulta] = useState<{ id: string; texto: string } | null>(null);
  // Cancelamento e carta de correção
  const [modalEvento, setModalEvento] = useState<{ modo: "cancelar" | "cce"; id: string; numero: number } | null>(null);
  const [avisoEvento, setAvisoEvento] = useState<{ id: string; texto: string } | null>(null);
  const hoje = new Date();
  // Abre no mês atual. null = todos os períodos.
  const [periodo, setPeriodo] = useState<Periodo | null>({ ano: hoje.getFullYear(), mes: hoje.getMonth() });

  // Pesquisa de notas (feita no servidor): texto digitado, texto já aplicado (após uma pausa) e status.
  const [busca, setBusca] = useState("");
  const [buscaAplicada, setBuscaAplicada] = useState("");
  const [statusNota, setStatusNota] = useState<FiltroStatus>("todos");
  const [resultadoBusca, setResultadoBusca] = useState<NotaFiscal[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [erroBusca, setErroBusca] = useState(false);
  const buscaAtiva = buscaAplicada.length > 0 || statusNota !== "todos";

  // Autocomplete da pesquisa
  const [sugestoes, setSugestoes] = useState<Sugestao[]>([]);
  const [sugestoesAbertas, setSugestoesAbertas] = useState(false);
  const [indiceSugestao, setIndiceSugestao] = useState(-1);

  const mudarPeriodo = (p: Periodo | null) => {
    setPeriodo(p);
    setPagina(1);
  };

  // Espera o usuário parar de digitar antes de consultar o servidor.
  useEffect(() => {
    const t = setTimeout(() => {
      setBuscaAplicada(busca.trim());
      setPagina(1);
    }, 350);
    return () => clearTimeout(t);
  }, [busca]);

  // Busca sugestões (notas, clientes, produtos) enquanto o usuário digita.
  useEffect(() => {
    const termo = busca.trim();
    if (termo.length < 2) { setSugestoes([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/notas/sugestoes?q=${encodeURIComponent(termo)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (!j) return;
          const lista: Sugestao[] = [
            ...(j.notas as { numero: number; cliente: string }[]).map((n) => {
              const num = `#${String(n.numero).padStart(5, "0")}`;
              return { grupo: "Notas" as const, texto: num, rotulo: `NF-e ${num} · ${n.cliente}` };
            }),
            ...(j.clientes as string[]).map((c) => ({ grupo: "Clientes" as const, texto: c, rotulo: c })),
            ...(j.produtos as string[]).map((p) => ({ grupo: "Produtos" as const, texto: p, rotulo: p })),
          ];
          setSugestoes(lista);
          setIndiceSugestao(-1);
        })
        .catch(() => {});
    }, 250);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [busca]);

  // Consulta o servidor quando há texto ou status escolhido. Refaz a consulta se o mês mudar
  // ou se as notas do sistema forem recarregadas (ex.: depois de cancelar uma nota).
  useEffect(() => {
    if (!buscaAtiva) {
      setResultadoBusca(null);
      setErroBusca(false);
      setBuscando(false);
      return;
    }
    const ctrl = new AbortController();
    setBuscando(true);
    setErroBusca(false);
    const params = new URLSearchParams();
    if (buscaAplicada) params.set("q", buscaAplicada);
    if (statusNota !== "todos") params.set("status", statusNota);
    if (periodo) {
      params.set("de", new Date(periodo.ano, periodo.mes, 1).toISOString());
      params.set("ate", new Date(periodo.ano, periodo.mes + 1, 1).toISOString());
    }
    fetch(`/api/notas?${params.toString()}`, { signal: ctrl.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error("falha");
        setResultadoBusca(await r.json());
      })
      .catch((e) => {
        if (e?.name !== "AbortError") setErroBusca(true);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setBuscando(false);
      });
    return () => ctrl.abort();
  }, [buscaAtiva, buscaAplicada, statusNota, periodo, notas]);

  const limparBusca = () => {
    setBusca("");
    setBuscaAplicada("");
    setStatusNota("todos");
    setSugestoes([]);
    setSugestoesAbertas(false);
    setPagina(1);
  };

  // Escolher uma sugestão aplica a pesquisa na hora.
  const escolherSugestao = (s: Sugestao) => {
    setBusca(s.texto);
    setBuscaAplicada(s.texto);
    setSugestoes([]);
    setSugestoesAbertas(false);
    setIndiceSugestao(-1);
    setPagina(1);
    if (filtro === "entrada" || filtro === "saida") setFiltro("nfe");
  };

  const consultarNota = async (id: string) => {
    setConsultando(id);
    setAvisoConsulta(null);
    try {
      const r = await fetch(`/api/notas/${id}/consultar`, { method: "POST" });
      const j = await r.json().catch(() => ({}));
      setAvisoConsulta({ id, texto: j.mensagem || j.erro || "Não foi possível consultar agora." });
      if (r.ok && ["autorizada", "rejeitada", "cancelada"].includes(j.resultado)) await recarregarTudo();
    } catch {
      setAvisoConsulta({ id, texto: "Sem conexão com o servidor. Tente novamente." });
    } finally {
      setConsultando(null);
    }
  };
  const toggleExpandir = (id: string) => setExpandido((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const handleFiltro = (novo: "todos" | "entrada" | "saida" | "nfe") => {
    setFiltro(novo);
    setPagina(1); // volta pra primeira página sempre que o filtro muda
    // A pesquisa é só de notas fiscais: ao olhar entradas ou saídas, ela é limpa.
    if (novo === "entrada" || novo === "saida") limparBusca();
  };

  const eventos: Evento[] = useMemo(() => {
    // Com pesquisa ativa, a lista mostra só as notas devolvidas pelo servidor.
    const movs: Evento[] = buscaAtiva ? [] : movimentacoes.map((m) => ({ tipo: m.tipo, id: m.id, item: m.item, qtd: m.quantidade, motivo: m.motivo, observacao: m.observacao, data: m.data, valor: m.valor, notaId: m.notaId, mov: m }));
    const fonteNotas: NotaFiscal[] = buscaAtiva ? (resultadoBusca ?? []) : notas;
    const nfes: Evento[] = fonteNotas.map((n) => ({
      tipo: "nfe", id: n.id, numero: n.numero, itens: n.itens, valorTotal: n.valorTotal,
      destinatarioNome: n.destinatarioNome, destinatarioDoc: n.destinatarioDoc, destinatarioUf: n.destinatarioUf,
      formaPagamento: n.formaPagamento, statusFiscal: n.statusFiscal, motivoRejeicao: n.motivoRejeicao, temDanfe: n.temDanfe, autorizadaEm: n.autorizadaEm, eventos: n.eventos, emitidaEm: n.emitidaEm, data: n.emitidaEm,
    }));
    return [...movs, ...nfes].sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
  }, [movimentacoes, notas, buscaAtiva, resultadoBusca]);

  // Anos disponíveis no seletor: do ano do evento mais antigo até o ano atual.
  const anosDisponiveis = useMemo(() => {
    const atual = new Date().getFullYear();
    const menor = eventos.reduce((m, e) => Math.min(m, new Date(e.data).getFullYear()), atual);
    return Array.from({ length: atual - menor + 1 }, (_, i) => atual - i);
  }, [eventos]);

  if (carregando) return <PageLoading titulo="Histórico de Movimentações" />;

  const porTipo = filtro === "todos" ? eventos : eventos.filter((e) => e.tipo === filtro);
  const exibidos = periodo
    ? porTipo.filter((e) => { const d = new Date(e.data); return d.getFullYear() === periodo.ano && d.getMonth() === periodo.mes; })
    : porTipo;

  const mesExibido: Periodo = periodo ?? { ano: hoje.getFullYear(), mes: hoje.getMonth() };
  const irMes = (delta: number) => {
    const d = new Date(mesExibido.ano, mesExibido.mes + delta, 1);
    mudarPeriodo({ ano: d.getFullYear(), mes: d.getMonth() });
  };
  const noMaisRecente = mesExibido.ano === hoje.getFullYear() && mesExibido.mes === hoje.getMonth();
  const noMaisAntigo = mesExibido.ano <= anosDisponiveis[anosDisponiveis.length - 1] && mesExibido.mes === 0;
  const estiloSeletor = { background: C.cardInner, border: `1px solid ${C.border}`, borderRadius: 9, padding: "7px 10px", fontSize: 14.5, color: C.white, cursor: "pointer", opacity: periodo ? 1 : 0.55 } as const;
  const estiloSeta = (off: boolean) => ({ display: "flex", alignItems: "center", justifyContent: "center", width: 34, height: 34, borderRadius: 8, border: `1px solid ${C.border}`, background: "rgba(255,255,255,0.02)", color: off ? C.textMuted : C.white, cursor: off ? "not-allowed" : "pointer", opacity: off ? 0.5 : 1 }) as const;

  const totalPaginas = Math.max(1, Math.ceil(exibidos.length / ITENS_POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const inicio = (paginaAtual - 1) * ITENS_POR_PAGINA;
  const exibidosPagina = exibidos.slice(inicio, inicio + ITENS_POR_PAGINA);

  // Abre a emissão de NF-e para uma venda da baixa (o estoque não é alterado).
  const emitirNotaDaVenda = (mov: Movimentacao) => {
    if (!empresa?.configurada) { router.push("/perfil/dados-fiscais?motivo=nfe"); return; }
    setVendaParaNota(mov);
  };
  // A nota da venda é da variação (tamanho/cor) vendida; vendas antigas sem variação só
  // podem emitir se o produto tiver uma única variação.
  const acharItemDaVenda = (mov: Movimentacao) => {
    const produto = produtos.find((p) => p.id === mov.produtoId);
    if (!produto) return undefined;
    const variacoes = produto.variacoes ?? [];
    const variacao = variacoes.find((v) => v.id === mov.variacaoId) ?? (variacoes.length === 1 ? variacoes[0] : undefined);
    return variacao ? { produto, variacao } : undefined;
  };
  const itemDaVenda = vendaParaNota ? acharItemDaVenda(vendaParaNota) : undefined;

  const irParaPagina = (p: number) => setPagina(Math.min(Math.max(1, p), totalPaginas));

  const infoTipo = { entrada: { label: "Entrada de Item", color: C.green, dot: "#4ADE80" }, saida: { label: "Saída de Item", color: C.cyanText, dot: C.cyan }, nfe: { label: "NF-e Emitida", color: C.purpleText, dot: C.purple1 } };

  const statusOpcoes: [FiltroStatus, string][] = [["todos", "Todos os status"], ["autorizada", "Autorizada"], ["pendente", "Pendente"], ["rejeitada", "Rejeitada"], ["cancelada", "Cancelada"]];

  return (
    <div>
      <Topbar titulo="Histórico de Movimentações" />
      <Card>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: C.textSec, fontSize: 18 }}><Filter size={18} /> Filtrar por tipo</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {([["todos", "Todos"], ["entrada", "Entradas"], ["saida", "Saídas"], ["nfe", "Notas Fiscais"]] as const).map(([k, l]) => (
              <button key={k} onClick={() => handleFiltro(k)} style={{
                padding: "7px 14px", borderRadius: 9, border: `1px solid ${C.border}`, fontSize: 14.5, fontWeight: 500, cursor: "pointer",
                background: filtro === k ? C.purple1 : "rgba(255,255,255,0.02)", color: filtro === k ? C.white : C.textSec,
              }}>{l}</button>
            ))}
          </div>
        </div>

        {/* Pesquisa de notas fiscais: número, cliente, CPF/CNPJ, produto ou chave de acesso. */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 14 }}>
          <div style={{ position: "relative", flex: "1 1 260px", minWidth: 0 }}>
            <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: C.textMuted, display: "flex", pointerEvents: "none" }}><Search size={17} /></span>
            <input
              type="text"
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value);
                setSugestoesAbertas(true);
                if (e.target.value.trim() && (filtro === "entrada" || filtro === "saida")) setFiltro("nfe");
              }}
              onFocus={() => setSugestoesAbertas(true)}
              onBlur={() => setSugestoesAbertas(false)}
              onKeyDown={(e) => {
                const aberta = sugestoesAbertas && sugestoes.length > 0;
                if (e.key === "ArrowDown" && aberta) { e.preventDefault(); setIndiceSugestao((i) => (i + 1) % sugestoes.length); }
                else if (e.key === "ArrowUp" && aberta) { e.preventDefault(); setIndiceSugestao((i) => (i <= 0 ? sugestoes.length - 1 : i - 1)); }
                else if (e.key === "Enter") {
                  e.preventDefault();
                  if (aberta && indiceSugestao >= 0) escolherSugestao(sugestoes[indiceSugestao]);
                  else { setBuscaAplicada(busca.trim()); setSugestoesAbertas(false); setPagina(1); }
                }
                else if (e.key === "Escape") setSugestoesAbertas(false);
              }}
              placeholder="Pesquisar nota: número, cliente, CPF/CNPJ, produto ou chave"
              aria-label="Pesquisar notas fiscais"
              aria-autocomplete="list"
              autoComplete="off"
              maxLength={100}
              style={{
                width: "100%", boxSizing: "border-box", background: C.cardInner, border: `1px solid ${C.border}`, borderRadius: 9,
                padding: "9px 36px 9px 38px", fontSize: 14.5, color: C.white, outline: "none",
              }}
            />
            {busca && (
              <button type="button" onClick={limparBusca} aria-label="Limpar pesquisa" style={{
                position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", background: "none", border: "none",
                color: C.textMuted, cursor: "pointer", display: "flex", padding: 4,
              }}><X size={16} /></button>
            )}

            {sugestoesAbertas && sugestoes.length > 0 && busca.trim().length >= 2 && (
              <div role="listbox" style={{
                position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0, zIndex: 30, background: C.card,
                border: `1px solid ${C.border}`, borderRadius: 10, boxShadow: "0 12px 30px rgba(0,0,0,0.45)",
                padding: 6, maxHeight: 320, overflowY: "auto",
              }}>
                {sugestoes.map((s, i) => (
                  <div key={`${s.grupo}-${s.texto}`}>
                    {(i === 0 || sugestoes[i - 1].grupo !== s.grupo) && (
                      <p style={{ color: C.textMuted, fontSize: 12, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", margin: i === 0 ? "4px 8px 4px" : "10px 8px 4px" }}>{s.grupo}</p>
                    )}
                    <div
                      role="option"
                      aria-selected={i === indiceSugestao}
                      onMouseDown={(e) => { e.preventDefault(); escolherSugestao(s); }}
                      onMouseEnter={() => setIndiceSugestao(i)}
                      style={{
                        padding: "8px 10px", borderRadius: 8, cursor: "pointer", fontSize: 14.5, color: C.white,
                        background: i === indiceSugestao ? "rgba(72,55,232,0.25)" : "transparent",
                        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                      }}
                    >{s.rotulo}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <select
            value={statusNota}
            onChange={(e) => { setStatusNota(e.target.value as FiltroStatus); setPagina(1); if (e.target.value !== "todos" && (filtro === "entrada" || filtro === "saida")) setFiltro("nfe"); }}
            style={{ ...estiloSeletor, opacity: 1, padding: "9px 10px" }}
            aria-label="Filtrar notas por status"
          >
            {statusOpcoes.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        {buscaAtiva && (
          <p style={{ color: C.textMuted, fontSize: 13.5, margin: "-4px 0 14px" }}>
            {buscando && resultadoBusca === null
              ? "Buscando notas…"
              : erroBusca
                ? "Não foi possível pesquisar agora. Tente novamente."
                : `${exibidos.length} nota${exibidos.length === 1 ? "" : "s"} encontrada${exibidos.length === 1 ? "" : "s"}${periodo ? ` em ${MESES[periodo.mes]} de ${periodo.ano}` : " em todos os períodos"}. A pesquisa mostra só notas fiscais.`}
          </p>
        )}

        {/* Filtro por mês/ano: o ano faz parte do filtro, então o mesmo mês de anos diferentes não se mistura. */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 22 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: C.textSec, fontSize: 18 }}><CalendarDays size={18} /> Filtrar por mês</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <button type="button" onClick={() => irMes(-1)} disabled={noMaisAntigo} style={estiloSeta(noMaisAntigo)} aria-label="Mês anterior"><ChevronLeft size={16} /></button>
            <select value={mesExibido.mes} onChange={(e) => mudarPeriodo({ ano: mesExibido.ano, mes: Number(e.target.value) })} style={estiloSeletor} aria-label="Mês">
              {MESES.map((m, i) => <option key={m} value={i}>{m}</option>)}
            </select>
            <select value={mesExibido.ano} onChange={(e) => mudarPeriodo({ ano: Number(e.target.value), mes: mesExibido.mes })} style={estiloSeletor} aria-label="Ano">
              {anosDisponiveis.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
            <button type="button" onClick={() => irMes(1)} disabled={noMaisRecente} style={estiloSeta(noMaisRecente)} aria-label="Próximo mês"><ChevronRight size={16} /></button>
            <button type="button" onClick={() => mudarPeriodo(periodo ? null : { ano: hoje.getFullYear(), mes: hoje.getMonth() })} style={{
              padding: "7px 14px", borderRadius: 9, border: `1px solid ${C.border}`, fontSize: 14.5, fontWeight: 500, cursor: "pointer",
              background: periodo ? "rgba(255,255,255,0.02)" : C.purple1, color: periodo ? C.textSec : C.white,
            }}>Todos os períodos</button>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          {exibidosPagina.length === 0 && (
            <p style={{ color: C.textMuted, fontSize: 15, textAlign: "center", padding: "30px 0" }}>
              {buscaAtiva
                ? (buscando ? "Buscando notas…" : `Nenhuma nota fiscal encontrada${buscaAplicada ? ` para ${"\u201C"}${buscaAplicada}${"\u201D"}` : ""}${periodo ? ` em ${MESES[periodo.mes]} de ${periodo.ano}` : ""}.`)
                : periodo ? `Nenhuma movimentação em ${MESES[periodo.mes]} de ${periodo.ano}${filtro !== "todos" ? " para esse filtro" : ""}.` : "Nenhuma movimentação para esse filtro."}
              {buscaAtiva && !buscando && <> <button type="button" onClick={limparBusca} style={{ background: "none", border: "none", color: C.purpleText, cursor: "pointer", fontSize: 15, textDecoration: "underline" }}>Limpar pesquisa</button></>}
              {periodo && <> <button type="button" onClick={() => mudarPeriodo(null)} style={{ background: "none", border: "none", color: C.purpleText, cursor: "pointer", fontSize: 15, textDecoration: "underline" }}>Ver todos os períodos</button></>}
            </p>
          )}
          {exibidosPagina.map((ev, idx) => {
            const info = infoTipo[ev.tipo];
            const isNfe = ev.tipo === "nfe";
            const isOpen = expandido.has(ev.id);
            const qtdTotal = isNfe ? ev.itens.reduce((a, i) => a + i.quantidade, 0) : ev.qtd;
            return (
              <div key={ev.id} style={{ display: "flex", gap: 14, paddingBottom: idx < exibidosPagina.length - 1 ? 18 : 0 }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
                  <span style={{ width: 12, height: 12, borderRadius: "50%", background: info.dot, marginTop: 14, boxShadow: `0 0 0 3px ${C.card}` }} />
                  {idx < exibidosPagina.length - 1 && <span style={{ flex: 1, width: 1, background: C.border, marginTop: 4 }} />}
                </div>
                <div style={{ flex: 1, background: "rgba(255,255,255,0.015)", border: `1px solid ${C.border}`, borderRadius: 12, padding: "11px 14px", cursor: isNfe ? "pointer" : "default" }}
                  onClick={() => isNfe && toggleExpandir(ev.id)}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <div>
                      <p style={{ color: C.white, fontSize: 16.5, fontWeight: 500, margin: 0, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        {isNfe ? `NF-e #${String(ev.numero).padStart(5, "0")}` : ev.item}
                        {qtdTotal != null && <span style={{ color: C.textSec, fontWeight: 400 }}> ({qtdTotal} un.)</span>}
                        {isNfe && <Badge tone="purple">{ev.itens.length} produto{ev.itens.length > 1 ? "s" : ""}</Badge>}
                        {isNfe && <Badge tone={(STATUS_FISCAL_INFO[ev.statusFiscal] ?? STATUS_FISCAL_INFO.autorizada).tone}>{(STATUS_FISCAL_INFO[ev.statusFiscal] ?? STATUS_FISCAL_INFO.autorizada).label}</Badge>}
                      </p>
                      <p style={{ color: info.color, fontSize: 14.5, fontWeight: 500, margin: "2px 0 0" }}>
                        {info.label}{isNfe && ` · ${brl(ev.valorTotal)}`}{!isNfe && ev.motivo && ` · ${ev.motivo}`}
                      </p>
                      {isNfe && buscaAtiva && (
                        <p style={{ color: C.textSec, fontSize: 13.5, margin: "3px 0 0" }}>{ev.destinatarioNome}</p>
                      )}
                      {!isNfe && ev.motivo === MOTIVO_VENDA && ev.valor != null && (
                        <p style={{ color: C.textSec, fontSize: 13.5, margin: "3px 0 0", display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          Valor da venda: <strong style={{ color: C.white }}>{brl(ev.valor)}</strong>
                          {ev.notaId
                            ? <Badge tone="green">NF-e emitida</Badge>
                            : <Badge tone="amber">Sem nota fiscal</Badge>}
                        </p>
                      )}
                      {!isNfe && ev.observacao && <p style={{ color: C.textMuted, fontSize: 13, margin: "3px 0 0" }}>{ev.observacao}</p>}
                      {isNfe && ev.statusFiscal === "rejeitada" && ev.motivoRejeicao && (
                        <p style={{ color: C.red, fontSize: 13, margin: "3px 0 0" }}>{ev.motivoRejeicao}</p>
                      )}
                      {isNfe && ev.statusFiscal === "pendente" && (
                        <p style={{ color: C.amber, fontSize: 13, margin: "3px 0 0" }}>
                          {avisoConsulta?.id === ev.id ? avisoConsulta.texto : "Aguardando confirmação da SEFAZ. O sistema consulta sozinho de tempos em tempos."}
                        </p>
                      )}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                      {!isNfe && ev.tipo === "saida" && ev.motivo === MOTIVO_VENDA && !ev.notaId && (
                        <BtnPrimary
                          icon={<FileText size={14} />}
                          disabled={!acharItemDaVenda(ev.mov)}
                          onClick={() => emitirNotaDaVenda(ev.mov)}
                        >
                          Emitir NF-e
                        </BtnPrimary>
                      )}
                      {isNfe && ev.statusFiscal === "pendente" && (
                        <button
                          type="button"
                          disabled={consultando === ev.id}
                          onClick={(e) => { e.stopPropagation(); consultarNota(ev.id); }}
                          style={{
                            padding: "7px 14px", borderRadius: 8, border: `1px solid ${C.amber}`, background: "transparent",
                            color: C.amber, fontSize: 14, fontWeight: 600, cursor: consultando === ev.id ? "default" : "pointer",
                            opacity: consultando === ev.id ? 0.6 : 1,
                          }}
                        >
                          {consultando === ev.id ? "Consultando..." : "Consultar situação"}
                        </button>
                      )}
                      <p style={{ color: C.textMuted, fontSize: 16, margin: 0 }}>{new Date(ev.data).toLocaleString("pt-BR")}</p>
                      {isNfe && <span style={{ color: C.textMuted, display: "flex", transform: isOpen ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}><ChevronDown size={16} /></span>}
                    </div>
                  </div>

                  {isNfe && isOpen && (
                    <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${C.border}` }} onClick={(e) => e.stopPropagation()}>
                      <div className="zn-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12, fontSize: 16 }}>
                        <div><span style={{ color: C.textMuted }}>Destinatário: </span><span style={{ color: C.white }}>{ev.destinatarioNome}</span></div>
                        <div><span style={{ color: C.textMuted }}>Doc.: </span><span style={{ color: C.white }}>{ev.destinatarioDoc}</span></div>
                        <div><span style={{ color: C.textMuted }}>UF destino: </span><span style={{ color: C.white }}>{ev.destinatarioUf}</span></div>
                        <div><span style={{ color: C.textMuted }}>Pagamento: </span><span style={{ color: C.white }}>{FORMAS_PAGAMENTO.find((f) => f.v === ev.formaPagamento)?.l || "—"}</span></div>
                      </div>

                      {/* Botão imprimir: canto direito, acima do valor total.
                          Nota com XML guardado abre o DANFE em PDF; as antigas abrem a página de impressão. */}
                      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
                        <button
                          type="button"
                          onClick={() => window.open(ev.temDanfe ? `/api/notas/${ev.id}/danfe` : `/imprimir/nota/${ev.id}`, "_blank")}
                          style={{
                            display: "flex", alignItems: "center", gap: 6,
                            padding: "7px 14px", borderRadius: 8, border: "none",
                            background: C.orange, color: C.white,
                            fontSize: 14, fontWeight: 600, cursor: "pointer",
                          }}
                        >
                          <Printer size={15} /> Imprimir
                        </button>
                      </div>

                      {ev.statusFiscal === "autorizada" && ((nota) => {
                        const noPrazo = dentroDoPrazoDeCancelamento(nota);
                        return (
                          <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
                            {!noPrazo && (
                              <span style={{ color: C.textMuted, fontSize: 13 }}>
                                Prazo de cancelamento encerrado em {limiteCancelamento(nota).toLocaleString("pt-BR")}. Procure seu contador.
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setModalEvento({ modo: "cce", id: nota.id, numero: nota.numero })}
                              style={{ padding: "7px 14px", borderRadius: 8, border: `1px solid ${C.border}`, background: "transparent", color: C.white, fontSize: 14, fontWeight: 600, cursor: "pointer" }}
                            >
                              Carta de correção
                            </button>
                            <button
                              type="button"
                              disabled={!noPrazo}
                              onClick={() => setModalEvento({ modo: "cancelar", id: nota.id, numero: nota.numero })}
                              style={{ padding: "7px 14px", borderRadius: 8, border: `1px solid ${C.red}`, background: "transparent", color: C.red, fontSize: 14, fontWeight: 600, cursor: noPrazo ? "pointer" : "not-allowed", opacity: noPrazo ? 1 : 0.4 }}
                            >
                              Cancelar NF-e
                            </button>
                          </div>
                        );
                      })(ev)}

                      {avisoEvento?.id === ev.id && (
                        <p style={{ color: C.green, fontSize: 14, margin: "0 0 10px", textAlign: "right" }}>{avisoEvento.texto}</p>
                      )}

                      {ev.eventos && ev.eventos.length > 0 && (
                        <div style={{ marginBottom: 12 }}>
                          <p style={{ color: C.textMuted, fontSize: 13, margin: "0 0 6px", fontWeight: 600 }}>Eventos da nota</p>
                          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            {ev.eventos.map((e) => (
                              <div key={e.id} style={{ fontSize: 14, padding: "9px 10px", background: C.cardInner, borderRadius: 8 }}>
                                <span style={{ color: e.tipo === "cancelamento" ? C.red : C.cyanText, fontWeight: 600 }}>
                                  {e.tipo === "cancelamento" ? "Cancelamento" : `Carta de correção nº ${e.sequencia}`}
                                </span>
                                <span style={{ color: C.textMuted }}> · {new Date(e.criadoEm).toLocaleString("pt-BR")}{e.protocolo ? ` · Prot. ${e.protocolo}` : ""}</span>
                                <p style={{ color: C.textSec, margin: "4px 0 0", wordBreak: "break-word" }}>{e.texto}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        {ev.itens.map((it, i) => (
                          <div key={i} className="zn-nota-item" style={{ display: "grid", gridTemplateColumns: "1.6fr 60px 90px 90px", gap: 8, fontSize: 15, padding: "10px 10px", background: C.cardInner, borderRadius: 8 }}>
                            <span style={{ color: C.white }}>{it.nome} <span style={{ color: C.textMuted, fontSize: 14.5 }}>NCM {it.ncm} · CFOP {it.cfop}</span></span>
                            <span style={{ color: C.textSec, textAlign: "center" }}>{it.quantidade} un.</span>
                            <span style={{ color: C.textSec, textAlign: "right" }}>{brl(it.valorUnitario)}</span>
                            <span style={{ color: C.white, fontWeight: 600, textAlign: "right" }}>{brl(it.quantidade * it.valorUnitario)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Paginação — só aparece se houver mais de uma página */}
        {totalPaginas > 1 && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginTop: 24, paddingTop: 18, borderTop: `1px solid ${C.border}` }}>
            <p style={{ color: C.textMuted, fontSize: 14, margin: 0 }}>
              Mostrando {inicio + 1}–{Math.min(inicio + ITENS_POR_PAGINA, exibidos.length)} de {exibidos.length}
            </p>

            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button
                onClick={() => irParaPagina(paginaAtual - 1)}
                disabled={paginaAtual === 1}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "center", width: 34, height: 34,
                  borderRadius: 8, border: `1px solid ${C.border}`, background: "rgba(255,255,255,0.02)",
                  color: paginaAtual === 1 ? C.textMuted : C.white, cursor: paginaAtual === 1 ? "not-allowed" : "pointer",
                  opacity: paginaAtual === 1 ? 0.5 : 1,
                }}
                aria-label="Página anterior"
              >
                <ChevronLeft size={16} />
              </button>

              {Array.from({ length: totalPaginas }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === totalPaginas || Math.abs(p - paginaAtual) <= 1)
                .reduce<(number | "...")[]>((acc, p, i, arr) => {
                  if (i > 0 && p - (arr[i - 1] as number) > 1) acc.push("...");
                  acc.push(p);
                  return acc;
                }, [])
                .map((p, i) =>
                  p === "..." ? (
                    <span key={`ellipsis-${i}`} style={{ color: C.textMuted, padding: "0 4px" }}>…</span>
                  ) : (
                    <button
                      key={p}
                      onClick={() => irParaPagina(p)}
                      style={{
                        minWidth: 34, height: 34, padding: "0 8px", borderRadius: 8,
                        border: `1px solid ${C.border}`, fontSize: 14, fontWeight: 500, cursor: "pointer",
                        background: p === paginaAtual ? C.purple1 : "rgba(255,255,255,0.02)",
                        color: p === paginaAtual ? C.white : C.textSec,
                      }}
                    >
                      {p}
                    </button>
                  )
                )}

              <button
                onClick={() => irParaPagina(paginaAtual + 1)}
                disabled={paginaAtual === totalPaginas}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "center", width: 34, height: 34,
                  borderRadius: 8, border: `1px solid ${C.border}`, background: "rgba(255,255,255,0.02)",
                  color: paginaAtual === totalPaginas ? C.textMuted : C.white, cursor: paginaAtual === totalPaginas ? "not-allowed" : "pointer",
                  opacity: paginaAtual === totalPaginas ? 0.5 : 1,
                }}
                aria-label="Próxima página"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </Card>

      {vendaParaNota && itemDaVenda && (
        <ModalNFeMulti itensIniciais={[itemDaVenda]} vendaOrigem={vendaParaNota} onClose={() => setVendaParaNota(null)} />
      )}

      {modalEvento && (
        <ModalEventoNota
          modo={modalEvento.modo}
          notaId={modalEvento.id}
          numero={modalEvento.numero}
          onClose={() => setModalEvento(null)}
          onConcluido={async (texto) => {
            setAvisoEvento({ id: modalEvento.id, texto });
            setModalEvento(null);
            await recarregarTudo();
          }}
        />
      )}
    </div>
  );
}