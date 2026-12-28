"use client";

// Destino: src/app/(app)/estoque/page.tsx
import { Fragment, useMemo, useState, type ReactNode } from "react";
import { Filter, Info, Package, BarChart3, AlertTriangle, Trash2, Tag, ArrowUp, FileText, Pencil, ArrowUpDown, ChevronDown, Archive, ArchiveRestore, FileUp, MoreVertical, X } from "lucide-react";
import { C, infoPlano } from "@/lib/constants";
import { brl, pctMargem, statusProduto, statusVariacao, variacoesComEstoqueBaixo } from "@/lib/utils";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Select } from "@/components/ui/Input";
import { BtnPrimary, BtnGhost, BtnIcon } from "@/components/ui/Button";
import { Paginacao, POR_PAGINA } from "@/components/ui/Paginacao";
import { Topbar } from "@/components/layout/Topbar";
import { useApp } from "@/context/AppContext";
import { ModalNFeMulti, type ItemInicialNfe } from "@/components/estoque/ModalNFeMulti";
import { rotuloVariacao } from "@/lib/estoque/variacoes";
import { ModalEditProduto } from "@/components/estoque/ModalEditProduto";
import { ModalExcluir } from "@/components/estoque/ModalExcluir";
import { ModalMovimentacao } from "@/components/estoque/ModalMovimentacao";
import { ModalImportarXml } from "@/components/estoque/ModalImportarXml";
import type { Produto, StatusEstoque } from "@/lib/types";
import { useRouter } from "next/navigation";
import { PageLoading } from "@/components/ui/Loading";

const TONE_STATUS: Record<StatusEstoque, "green" | "amber" | "red" | "muted"> = { ativo: "green", alerta: "amber", critico: "red", esgotado: "muted" };
const LABEL_STATUS: Record<StatusEstoque, string> = { ativo: "Ativo", alerta: "Alerta", critico: "Crítico", esgotado: "Esgotado" };

type VariacaoProduto = NonNullable<Produto["variacoes"]>[number];

// Estoque por variação (tamanho/cor): usado tanto na tabela (computador) quanto no cartão (celular).
function PainelVariacoes({ produto, verArquivados, onMovimentar, onEmitir }: {
  produto: Produto;
  verArquivados: boolean;
  onMovimentar: (v: VariacaoProduto) => void;
  onEmitir: (v: VariacaoProduto) => void;
}) {
  const variacoes = produto.variacoes ?? [];
  return (
    <>
      <p style={{ color: C.textMuted, fontSize: 13, margin: "10px 0 6px", textTransform: "uppercase", letterSpacing: "0.04em" }}>Estoque por variação</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {variacoes.map((v) => {
          const st = statusVariacao(v, produto);
          return (
            <div key={v.id} className="zn-var-linha" style={{ display: "grid", gridTemplateColumns: "1.3fr 1.3fr 90px 90px auto", gap: 10, alignItems: "center", padding: "8px 12px", borderRadius: 8, background: C.cardInner }}>
              <span style={{ color: C.white, fontSize: 15 }}>{rotuloVariacao(v) || "Única (sem tamanho/cor)"}</span>
              <span style={{ color: C.textMuted, fontSize: 13.5 }}>SKU {v.sku}</span>
              <span style={{ color: st === "esgotado" || st === "critico" ? C.red : st === "alerta" ? C.amber : "#E2E8F5", fontWeight: 500 }}>{v.quantidade} un.</span>
              <Badge tone={TONE_STATUS[st]}>{LABEL_STATUS[st]}</Badge>
              <div style={{ display: "flex", gap: 2 }}>
                {!verArquivados && (
                  <>
                    <BtnIcon tone="cyan" onClick={() => onMovimentar(v)}><ArrowUpDown size={15} /></BtnIcon>
                    <BtnIcon tone="cyan" onClick={() => onEmitir(v)}><FileText size={15} /></BtnIcon>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

// ---------- CELULAR: botão de ação grande, fácil de tocar ----------
function AcaoMobile({ rotulo, onClick, destaque = false, children }: { rotulo: string; onClick: () => void; destaque?: boolean; children: ReactNode }) {
  return (
    <button
      type="button" aria-label={rotulo} title={rotulo} onClick={onClick}
      style={{
        width: 42, height: 42, borderRadius: 11, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0,
        border: `1px solid ${destaque ? "rgba(0,180,216,0.3)" : C.border}`,
        background: destaque ? "rgba(0,180,216,0.1)" : "rgba(255,255,255,0.04)",
        color: destaque ? C.cyanText : C.textSec,
      }}
    >{children}</button>
  );
}

// ---------- CELULAR: cartão de produto ----------
function CartaoProdutoMobile({ p, verArquivados, selecionado, aberto, menuAberto, desarquivando, onSel, onExpandir, onMenu, onMovimentar, onNfe, onEditar, onExcluir, onDesarquivar, onMovimentarVar, onEmitirVar }: {
  p: Produto;
  verArquivados: boolean;
  selecionado: boolean;
  aberto: boolean;
  menuAberto: boolean;
  desarquivando: boolean;
  onSel: () => void;
  onExpandir: () => void;
  onMenu: () => void;
  onMovimentar: () => void;
  onNfe: () => void;
  onEditar: () => void;
  onExcluir: () => void;
  onDesarquivar: () => void;
  onMovimentarVar: (v: VariacaoProduto) => void;
  onEmitirVar: (v: VariacaoProduto) => void;
}) {
  const status = statusProduto(p);
  const margem = pctMargem(p.precoCusto, p.precoVenda);
  const variacoes = p.variacoes ?? [];
  const corStatus = verArquivados ? C.textMuted : status === "esgotado" || status === "critico" ? C.red : status === "alerta" ? C.amber : C.green;
  const corQtd = status === "esgotado" || status === "critico" ? C.red : status === "alerta" ? C.amber : "#E2E8F5";
  const corMargem = +margem >= 40 ? C.green : +margem >= 25 ? C.amber : C.red;
  const qtdPct = Math.min(100, (p.quantidade / 80) * 100);
  const emAlerta = variacoes.filter((v) => { const s = statusVariacao(v, p); return s === "alerta" || s === "critico" || s === "esgotado"; }).length;

  const rotuloCelula = { color: C.textMuted, fontSize: 11.5, margin: 0, textTransform: "uppercase" as const, letterSpacing: "0.04em" };

  return (
    <div style={{ position: "relative", borderRadius: 14, border: `1px solid ${selecionado ? "rgba(72,55,232,0.55)" : C.border}`, background: selecionado ? "rgba(72,55,232,0.09)" : "rgba(255,255,255,0.02)", padding: "14px 14px 12px 18px" }}>
      <span aria-hidden style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: corStatus, borderRadius: "14px 0 0 14px" }} />

      {/* Cabeçalho: seleção, nome e status */}
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
        {!verArquivados && (
          <label style={{ display: "flex", padding: "2px 2px 2px 0", cursor: "pointer" }}>
            <input type="checkbox" checked={selecionado} onChange={onSel} aria-label={`Selecionar ${p.nome}`} style={{ accentColor: C.purple1, width: 20, height: 20, margin: 0, flexShrink: 0 }} />
          </label>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ color: C.white, fontWeight: 600, margin: 0, fontSize: 16, lineHeight: 1.3, wordBreak: "break-word" }}>{p.nome}</p>
          <p style={{ color: C.textMuted, fontSize: 13, margin: "3px 0 0", wordBreak: "break-word" }}>SKU {p.sku} · {p.categoria}</p>
        </div>
        {verArquivados ? <Badge tone="muted">Arquivado</Badge> : <Badge tone={TONE_STATUS[status]}>{LABEL_STATUS[status]}</Badge>}
      </div>

      {/* Números principais */}
      <div style={{ display: "grid", gridTemplateColumns: "1.15fr 1fr 0.85fr", gap: 8, margin: "12px 0" }}>
        <div style={{ background: C.cardInner, borderRadius: 10, padding: "8px 10px", minWidth: 0 }}>
          <p style={rotuloCelula}>Estoque</p>
          <p style={{ color: corQtd, fontSize: 16, fontWeight: 700, margin: "2px 0 6px" }}>{p.quantidade} un.</p>
          <div style={{ height: 4, borderRadius: 99, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${qtdPct}%`, background: corStatus, borderRadius: 99 }} />
          </div>
        </div>
        <div style={{ background: C.cardInner, borderRadius: 10, padding: "8px 10px", minWidth: 0 }}>
          <p style={rotuloCelula}>Preço</p>
          <p style={{ color: "#E2E8F5", fontSize: 15, fontWeight: 700, margin: "2px 0 0", whiteSpace: "nowrap" }}>{brl(p.precoVenda)}</p>
        </div>
        <div style={{ background: C.cardInner, borderRadius: 10, padding: "8px 10px", minWidth: 0 }}>
          <p style={rotuloCelula}>Margem</p>
          <p style={{ color: corMargem, fontSize: 15, fontWeight: 700, margin: "2px 0 0", display: "flex", alignItems: "center", gap: 2 }}><ArrowUp size={13} />{margem}%</p>
        </div>
      </div>

      {/* Rodapé: variações e ações */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, borderTop: `1px solid ${C.border}`, paddingTop: 10 }}>
        <button
          type="button" onClick={onExpandir} aria-expanded={aberto}
          style={{ background: "none", border: "none", cursor: "pointer", color: C.cyanText, fontSize: 14, fontWeight: 500, display: "flex", alignItems: "center", gap: 4, padding: "8px 0", textAlign: "left", minWidth: 0 }}
        >
          <span>
            {variacoes.length} variaç{variacoes.length === 1 ? "ão" : "ões"}
            {emAlerta > 0 && !verArquivados && <span style={{ color: C.amber }}> · {emAlerta} em alerta</span>}
          </span>
          <span style={{ display: "flex", transform: aberto ? "rotate(180deg)" : "none", transition: "transform 0.2s", flexShrink: 0 }}><ChevronDown size={16} /></span>
        </button>

        <div style={{ display: "flex", gap: 6, position: "relative" }}>
          {verArquivados ? (
            <BtnGhost icon={<ArchiveRestore size={15} />} onClick={onDesarquivar} disabled={desarquivando}>
              {desarquivando ? "Desarquivando..." : "Desarquivar"}
            </BtnGhost>
          ) : (
            <>
              <AcaoMobile rotulo="Movimentar estoque" destaque onClick={onMovimentar}><ArrowUpDown size={18} /></AcaoMobile>
              <AcaoMobile rotulo="Emitir NF-e" destaque onClick={onNfe}><FileText size={18} /></AcaoMobile>
              <AcaoMobile rotulo="Editar produto" onClick={onEditar}><Pencil size={18} /></AcaoMobile>
              <AcaoMobile rotulo="Mais opções" onClick={onMenu}><MoreVertical size={18} /></AcaoMobile>
              {menuAberto && (
                <>
                  <div onClick={onMenu} style={{ position: "fixed", inset: 0, zIndex: 40 }} />
                  <div role="menu" style={{ position: "absolute", right: 0, bottom: 50, zIndex: 41, minWidth: 210, background: C.sidebar, border: `1px solid ${C.border}`, borderRadius: 12, padding: 6, boxShadow: "0 12px 32px rgba(0,0,0,0.5)" }}>
                    <button
                      type="button" role="menuitem" onClick={() => { onMenu(); onExcluir(); }}
                      style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "12px 12px", background: "transparent", border: "none", borderRadius: 8, cursor: "pointer", color: C.red, fontSize: 15, textAlign: "left" }}
                    >
                      <Trash2 size={17} /> Excluir ou arquivar
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {aberto && <PainelVariacoes produto={p} verArquivados={verArquivados} onMovimentar={onMovimentarVar} onEmitir={onEmitirVar} />}
    </div>
  );
}

export default function EstoquePage() {
  const { produtos, produtosArquivados, desarquivarProduto, empresa, assinatura, carregando } = useApp();
  const router = useRouter();

  const [catFiltro, setCatFiltro] = useState("Todas");
  const [stFiltro, setStFiltro] = useState<"todos" | "arquivados" | StatusEstoque>("todos");
  const [sortCol, setSortCol] = useState<keyof Produto>("nome");
  const [sortDir, setSortDir] = useState<1 | -1>(1);
  const [pagina, setPagina] = useState(1);

  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [produtoAtivo, setProdutoAtivo] = useState<Produto | null>(null);
  const [modal, setModal] = useState<"nfe" | "edit" | "del" | "mov" | "xml" | null>(null);
  const [itensNfe, setItensNfe] = useState<ItemInicialNfe[]>([]);
  const [buscaNfe, setBuscaNfe] = useState("");
  const [variacaoAtivaId, setVariacaoAtivaId] = useState("");
  const [expandidos, setExpandidos] = useState<Set<string>>(new Set());
  const [desarquivando, setDesarquivando] = useState("");
  const [erroArquivo, setErroArquivo] = useState("");
  const [menuAberto, setMenuAberto] = useState<string | null>(null);

  // "Arquivados" mostra só os produtos arquivados; os demais filtros mostram só os ativos.
  const verArquivados = stFiltro === "arquivados";
  const lista = verArquivados ? produtosArquivados : produtos;

  const categorias = useMemo(() => ["Todas", ...new Set(lista.map((p) => p.categoria))], [lista]);

  const filtrados = useMemo(() => {
    const r = lista.filter((p) => {
      const catOk = catFiltro === "Todas" || p.categoria === catFiltro;
      const stOk = stFiltro === "todos" || stFiltro === "arquivados" || statusProduto(p) === stFiltro;
      return catOk && stOk;
    });
    return [...r].sort((a, b) => {
      const va = a[sortCol], vb = b[sortCol];
      const cmp = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb));
      return cmp * sortDir;
    });
  }, [lista, catFiltro, stFiltro, sortCol, sortDir]);

  if (carregando) return <PageLoading titulo="Visualização do Estoque" />;

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const exibidos = filtrados.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA);

  const ordenarPor = (col: keyof Produto) => {
    if (sortCol === col) setSortDir((d) => (d * -1) as 1 | -1);
    else { setSortCol(col); setSortDir(1); }
  };

  const toggleSel = (id: string) => setSelecionados((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const todosVisiveisSelecionados = exibidos.length > 0 && exibidos.every((p) => selecionados.has(p.id));
  const toggleSelAll = () => setSelecionados((prev) => {
    const n = new Set(prev);
    exibidos.forEach((p) => (todosVisiveisSelecionados ? n.delete(p.id) : n.add(p.id)));
    return n;
  });

  const desarquivar = async (p: Produto) => {
    setErroArquivo("");
    setDesarquivando(p.id);
    try {
      await desarquivarProduto(p.id);
      setPagina(1);
    } catch (e) {
      setErroArquivo(e instanceof Error ? e.message : "Não foi possível desarquivar o produto.");
    } finally {
      setDesarquivando("");
    }
  };

  const toggleExpandir = (id: string) => setExpandidos((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  // A nota é por VARIAÇÃO (tamanho/cor): itens = linhas da nota; busca = texto já digitado na busca do modal.
  const abrirNfe = (itens: ItemInicialNfe[], busca = "") => {
    if (!empresa?.configurada) { router.push("/perfil/dados-fiscais?motivo=nfe"); return; }
    setItensNfe(itens);
    setBuscaNfe(busca);
    setModal("nfe");
  };

  // Botão NF-e da linha do produto: se só uma variação tem estoque, ela já entra na nota;
  // se houver várias, o modal abre com a busca preenchida para escolher tamanho/cor.
  const abrirNfeDoProduto = (p: Produto) => {
    const comEstoque = (p.variacoes ?? []).filter((v) => v.quantidade > 0);
    if (comEstoque.length === 1) abrirNfe([{ produto: p, variacao: comEstoque[0] }]);
    else abrirNfe([], p.nome);
  };

  // Botão "Emitir NF-e (n itens)": produtos marcados entram com todas as variações que têm estoque.
  const abrirNfeSelecionados = () =>
    abrirNfe(produtos.filter((p) => selecionados.has(p.id)).flatMap((p) => (p.variacoes ?? []).filter((v) => v.quantidade > 0).map((v) => ({ produto: p, variacao: v }))));

  const movimentarProduto = (p: Produto) => { setProdutoAtivo(p); setVariacaoAtivaId(""); setModal("mov"); };
  const movimentarVariacao = (p: Produto, v: VariacaoProduto) => { setProdutoAtivo(p); setVariacaoAtivaId(v.id); setModal("mov"); };
  const emitirVariacao = (p: Produto, v: VariacaoProduto) => { if (v.quantidade > 0) abrirNfe([{ produto: p, variacao: v }]); };
  const abrirMovimentacaoGeral = () => { setProdutoAtivo(null); setVariacaoAtivaId(""); setModal("mov"); };

  const totalUn = produtos.reduce((a, p) => a + p.quantidade, 0);
  const valorTotal = produtos.reduce((a, p) => a + p.precoVenda * p.quantidade, 0);
  // Alerta por variação: conta os produtos com ao menos uma variação (tamanho/cor) em alerta ou crítica.
  const alertasVar = variacoesComEstoqueBaixo(produtos);
  const alertas = new Set(alertasVar.map((a) => a.produto.id)).size;
  const esgotados = produtos.filter((p) => p.quantidade === 0).length;

  const metricCards = [
    { l: "Unidades em Estoque", v: `${totalUn.toLocaleString("pt-BR")} un.`, sub: "Total de produtos ativos", icon: <Package size={22} />, glow: "rgba(72,55,232,0.18)" },
    { l: "Valor Total do Estoque", v: brl(valorTotal), sub: "Soma preço × quantidade", icon: <BarChart3 size={22} />, glow: "rgba(0,180,216,0.18)" },
    { l: "Itens com Alerta", v: `${alertas} produtos`, sub: `${alertasVar.length} variaç${alertasVar.length === 1 ? "ão" : "ões"} abaixo do mínimo`, icon: <AlertTriangle size={22} />, glow: "rgba(245,124,0,0.18)" },
    { l: "Itens Esgotados", v: `${esgotados} produtos`, sub: "Quantidade = 0 no estoque", icon: <Trash2 size={22} />, glow: "rgba(248,113,113,0.18)" },
  ];

  const msgVazio = verArquivados ? "Nenhum produto arquivado." : "Nenhum produto encontrado com esses filtros.";

  const seletorStatus = (largura: number | string) => (
    <Select value={stFiltro} onChange={(e) => { setStFiltro(e.target.value as typeof stFiltro); setPagina(1); }} style={{ width: largura }}>
      <option value="todos">Todos os status</option>
      <option value="ativo">Ativo</option>
      <option value="alerta">Alerta</option>
      <option value="critico">Crítico</option>
      <option value="esgotado">Esgotado</option>
      <option value="arquivados">Arquivados ({produtosArquivados.length})</option>
    </Select>
  );

  return (
    <div>
      <Topbar titulo="Visualização do Estoque" sub="Estoque › Visualização" />

      {!empresa?.configurada && (
        <div style={{ borderRadius: 12, border: "1px solid rgba(255,169,77,0.3)", background: "rgba(255,169,77,0.08)", padding: "12px 16px", marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <p style={{ color: C.amber, fontSize: 15.5, margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
            <AlertTriangle size={15} /> Configure os dados fiscais da sua empresa para poder emitir notas fiscais.
          </p>
          <BtnGhost onClick={() => router.push("/perfil/dados-fiscais")}>Configurar agora</BtnGhost>
        </div>
      )}

      <div className="zn-grid-metricas zn-est-metricas" style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 16 }}>
        {metricCards.map((m, i) => (
          <Card key={i} style={{ position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", right: -30, top: -30, width: 100, height: 100, borderRadius: "50%", background: m.glow, filter: "blur(20px)" }} />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <p style={{ color: C.textSec, fontSize: 14, fontWeight: 500, margin: 0 }}>{m.l}</p>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: "rgba(255,255,255,0.04)", display: "flex", alignItems: "center", justifyContent: "center", color: "#9D8DF1" }}>{m.icon}</div>
            </div>
            <p className="zn-est-valor" style={{ color: C.white, fontSize: 22, fontWeight: 700, margin: "10px 0 2px" }}>{m.v}</p>
            <p className="zn-est-sub" style={{ color: C.textMuted, fontSize: 15.5, margin: 0 }}>{m.sub}</p>
          </Card>
        ))}
      </div>

      <Card style={{ padding: 0 }}>
        <div style={{ padding: "18px 20px 0", display: "flex", flexDirection: "column", gap: 12 }}>
          {/* COMPUTADOR: barra de ações */}
          <div className="zn-desktop-only" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 200 }}>
              {seletorStatus(160)}
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              {!verArquivados && selecionados.size > 0 && <Badge tone="purple">{selecionados.size} selecionado{selecionados.size > 1 ? "s" : ""}</Badge>}
              <BtnGhost icon={<ArrowUpDown size={14} />} onClick={abrirMovimentacaoGeral}>Movimentar Estoque</BtnGhost>
              <BtnGhost icon={<FileUp size={14} />} onClick={() => setModal("xml")}>Importar XML</BtnGhost>
              <BtnPrimary icon={<FileText size={15} />} onClick={abrirNfeSelecionados}>
                {selecionados.size > 0 ? `Emitir NF-e (${selecionados.size} itens)` : "Emitir Nota Fiscal"}
              </BtnPrimary>
            </div>
          </div>

          {/* CELULAR: barra de ações enxuta */}
          <div className="zn-mobile-only">
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {seletorStatus("100%")}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <BtnGhost icon={<ArrowUpDown size={15} />} onClick={abrirMovimentacaoGeral}>Movimentar</BtnGhost>
                <BtnPrimary icon={<FileText size={15} />} onClick={abrirNfeSelecionados}>Emitir NF-e</BtnPrimary>
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
            <span style={{ color: C.textMuted, fontSize: 15, whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 5 }}><Filter size={16} /> Categoria:</span>
            {categorias.map((c) => {
              const active = catFiltro === c;
              return (
                <button key={c} onClick={() => { setCatFiltro(c); setPagina(1); }} style={{
                  padding: "5px 14px", borderRadius: 8, border: `1px solid ${active ? "#4837E8" : C.border}`, fontSize: 14, fontWeight: 500, cursor: "pointer",
                  whiteSpace: "nowrap", background: active ? "rgba(72,55,232,0.2)" : "rgba(255,255,255,0.02)", color: active ? C.purpleText : C.textSec,
                }}>{c}</button>
              );
            })}
          </div>
          {verArquivados && (
            <div style={{ borderRadius: 12, border: "1px solid rgba(245,124,0,0.25)", background: "rgba(245,124,0,0.07)", padding: "10px 14px", color: C.amber, fontSize: 14.5, display: "flex", alignItems: "center", gap: 8 }}>
              <Archive size={15} style={{ flexShrink: 0 }} /> Você está vendo os produtos arquivados. Eles não aparecem no estoque, nas baixas nem nas novas notas. Clique em Desarquivar para devolver um produto ao estoque.
            </div>
          )}
          {erroArquivo && <p style={{ color: C.red, fontSize: 14.5, margin: 0 }}>{erroArquivo}</p>}
          <p className="zn-desktop-only" style={{ color: C.textMuted, fontSize: 14.5, margin: 0, display: "flex", alignItems: "center", gap: 5 }}>
            <Info size={15} /> Marque várias peças e clique em &quot;Emitir NF-e&quot; para gerar uma única nota — produtos com várias variações entram com todas elas (remova as que não for vender). Toque na seta de um produto para ver o estoque de cada tamanho/cor.
          </p>
          <p className="zn-mobile-only" style={{ color: C.textMuted, fontSize: 13.5, margin: 0, lineHeight: 1.5 }}>
            Marque os produtos para emitir uma nota única. Toque em &quot;variações&quot; para ver cada tamanho/cor.
          </p>
        </div>
        <div style={{ height: 1, background: C.border, margin: "14px 0 0" }} />

        {/* COMPUTADOR: tabela */}
        <div className="zn-desktop-only" style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", fontSize: 16, borderCollapse: "collapse", minWidth: 900 }}>
            <thead>
              <tr style={{ background: C.cardInner }}>
                <th style={{ padding: "12px 10px 12px 16px", width: 18 }}>
                  {!verArquivados && <input type="checkbox" checked={todosVisiveisSelecionados} onChange={toggleSelAll} style={{ accentColor: C.purple1 }} />}
                </th>
                {([["nome", "Produto"], ["categoria", "Categoria"], ["quantidade", "Qtd. Estoque"], ["precoVenda", "Preço Venda"]] as const).map(([col, label]) => (
                  <th key={col} style={{ textAlign: "left", padding: "12px 10px" }}>
                    <button onClick={() => ordenarPor(col)} style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 4, fontSize: 15, textTransform: "uppercase", letterSpacing: "0.04em", color: sortCol === col ? C.purpleText : C.textMuted }}>
                      {label}{sortCol === col && <span style={{ fontSize: 12 }}>{sortDir === 1 ? "▲" : "▼"}</span>}
                    </button>
                  </th>
                ))}
                <th style={{ textAlign: "left", padding: "12px 10px", fontSize: 14, textTransform: "uppercase", color: C.textMuted }}>Margem</th>
                <th style={{ textAlign: "left", padding: "12px 10px", fontSize: 14, textTransform: "uppercase", color: C.textMuted }}>Status</th>
                <th style={{ padding: "12px 16px 12px 10px", textAlign: "right", fontSize: 14, textTransform: "uppercase", color: C.textMuted }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {exibidos.length === 0 ? (
                <tr><td colSpan={8} style={{ padding: 40, textAlign: "center", color: C.textMuted }}>{msgVazio}</td></tr>
              ) : exibidos.map((p) => {
                const status = statusProduto(p);
                const isChecked = selecionados.has(p.id);
                const margem = pctMargem(p.precoCusto, p.precoVenda);
                const qtdPct = Math.min(100, (p.quantidade / 80) * 100);
                const qtdColor = status === "esgotado" || status === "critico" ? C.red : status === "alerta" ? C.amber : "#E2E8F5";
                const barColor = status === "esgotado" || status === "critico" ? C.red : status === "alerta" ? C.amber : C.green;
                const variacoes = p.variacoes ?? [];
                const aberto = expandidos.has(p.id);
                return (
                  <Fragment key={p.id}>
                  <tr style={{ borderTop: `1px solid ${C.border}`, background: isChecked ? "rgba(72,55,232,0.08)" : "transparent" }}>
                    <td style={{ padding: "11px 10px 11px 16px" }}>
                      {!verArquivados && <input type="checkbox" checked={isChecked} onChange={() => toggleSel(p.id)} style={{ accentColor: C.purple1 }} />}
                    </td>
                    <td style={{ padding: "11px 10px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <button
                          type="button"
                          onClick={() => toggleExpandir(p.id)}
                          aria-label={aberto ? "Recolher variações" : "Ver variações"}
                          style={{ background: "none", border: "none", cursor: "pointer", color: C.textMuted, display: "flex", padding: 2, transform: aberto ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}
                        ><ChevronDown size={16} /></button>
                        <div style={{ width: 36, height: 36, borderRadius: 8, background: "rgba(72,55,232,0.15)", display: "flex", alignItems: "center", justifyContent: "center", color: C.purpleText, flexShrink: 0 }}><Tag size={16} /></div>
                        <div>
                          <p style={{ color: C.white, fontWeight: 500, margin: 0, fontSize: 16 }}>{p.nome}</p>
                          <p style={{ color: C.textMuted, fontSize: 14, margin: "1px 0 0" }}>SKU: {p.sku} · NCM {p.ncm} · {variacoes.length} variaç{variacoes.length === 1 ? "ão" : "ões"}</p>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: "11px 10px", color: C.textSec }}>{p.categoria}</td>
                    <td style={{ padding: "11px 10px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div style={{ width: 44, height: 4, borderRadius: 99, background: "rgba(255,255,255,0.07)", overflow: "hidden", flexShrink: 0 }}>
                          <div style={{ height: "100%", width: `${qtdPct}%`, background: barColor, borderRadius: 99 }} />
                        </div>
                        <span style={{ color: qtdColor, fontWeight: 500 }}>{p.quantidade} un.</span>
                      </div>
                    </td>
                    <td style={{ padding: "11px 10px", color: "#E2E8F5", fontWeight: 500 }}>{brl(p.precoVenda)}</td>
                    <td style={{ padding: "11px 10px" }}>
                      <span style={{ color: +margem >= 40 ? C.green : +margem >= 25 ? C.amber : C.red, fontWeight: 500, fontSize: 14, display: "flex", alignItems: "center", gap: 3 }}>
                        <ArrowUp size={16} />{margem}%
                      </span>
                    </td>
                    <td style={{ padding: "11px 10px" }}>{verArquivados ? <Badge tone="muted">Arquivado</Badge> : <Badge tone={TONE_STATUS[status]}>{LABEL_STATUS[status]}</Badge>}</td>
                    <td style={{ padding: "11px 16px 11px 10px" }}>
                      <div style={{ display: "flex", justifyContent: "flex-end", gap: 2 }}>
                        {verArquivados ? (
                          <BtnGhost icon={<ArchiveRestore size={15} />} onClick={() => desarquivar(p)} disabled={desarquivando === p.id}>
                            {desarquivando === p.id ? "Desarquivando..." : "Desarquivar"}
                          </BtnGhost>
                        ) : (
                          <>
                            <BtnIcon tone="cyan" onClick={() => movimentarProduto(p)}><ArrowUpDown size={16} /></BtnIcon>
                            <BtnIcon tone="cyan" onClick={() => abrirNfeDoProduto(p)}><FileText size={16} /></BtnIcon>
                            <BtnIcon onClick={() => { setProdutoAtivo(p); setModal("edit"); }}><Pencil size={16} /></BtnIcon>
                            <BtnIcon tone="danger" onClick={() => { setProdutoAtivo(p); setModal("del"); }}><Trash2 size={16} /></BtnIcon>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                  {aberto && (
                    <tr>
                      <td colSpan={8} style={{ padding: "0 16px 14px 56px", background: "rgba(255,255,255,0.015)" }}>
                        <PainelVariacoes produto={p} verArquivados={verArquivados} onMovimentar={(v) => movimentarVariacao(p, v)} onEmitir={(v) => emitirVariacao(p, v)} />
                      </td>
                    </tr>
                  )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* CELULAR: um cartão por produto */}
        <div className="zn-mobile-only">
          <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: 14 }}>
            {exibidos.length === 0 && <p style={{ padding: "26px 0", textAlign: "center", color: C.textMuted, margin: 0 }}>{msgVazio}</p>}
            {exibidos.map((p) => (
              <CartaoProdutoMobile
                key={p.id}
                p={p}
                verArquivados={verArquivados}
                selecionado={selecionados.has(p.id)}
                aberto={expandidos.has(p.id)}
                menuAberto={menuAberto === p.id}
                desarquivando={desarquivando === p.id}
                onSel={() => toggleSel(p.id)}
                onExpandir={() => toggleExpandir(p.id)}
                onMenu={() => setMenuAberto((m) => (m === p.id ? null : p.id))}
                onMovimentar={() => movimentarProduto(p)}
                onNfe={() => abrirNfeDoProduto(p)}
                onEditar={() => { setProdutoAtivo(p); setModal("edit"); }}
                onExcluir={() => { setProdutoAtivo(p); setModal("del"); }}
                onDesarquivar={() => desarquivar(p)}
                onMovimentarVar={(v) => movimentarVariacao(p, v)}
                onEmitirVar={(v) => emitirVariacao(p, v)}
              />
            ))}
          </div>
        </div>

        <Paginacao
          pagina={paginaAtual}
          totalPaginas={totalPaginas}
          total={filtrados.length}
          onChange={setPagina}
          style={{ padding: "14px 20px", borderTop: `1px solid ${C.border}` }}
        />
      </Card>

      {/* CELULAR: barra fixa que aparece quando há produtos marcados */}
      {!verArquivados && selecionados.size > 0 && (
        <div className="zn-mobile-only" style={{ position: "sticky", bottom: 12, zIndex: 60, marginTop: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 14, background: C.sidebar, border: "1px solid rgba(72,55,232,0.5)", boxShadow: "0 10px 30px rgba(0,0,0,0.5)" }}>
            <button type="button" aria-label="Limpar seleção" onClick={() => setSelecionados(new Set())} style={{ width: 38, height: 38, borderRadius: 10, border: `1px solid ${C.border}`, background: "rgba(255,255,255,0.04)", color: C.textSec, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
              <X size={17} />
            </button>
            <span style={{ flex: 1, color: C.white, fontSize: 15, fontWeight: 600 }}>
              {selecionados.size} selecionado{selecionados.size > 1 ? "s" : ""}
            </span>
            <BtnPrimary icon={<FileText size={15} />} onClick={abrirNfeSelecionados}>Emitir NF-e</BtnPrimary>
          </div>
        </div>
      )}

      {modal === "nfe" && <ModalNFeMulti itensIniciais={itensNfe} buscaInicial={buscaNfe} onClose={() => { setModal(null); setSelecionados(new Set()); }} />}
      {modal === "edit" && produtoAtivo && <ModalEditProduto produto={produtoAtivo} onClose={() => setModal(null)} />}
      {modal === "del" && produtoAtivo && <ModalExcluir produto={produtoAtivo} onClose={() => setModal(null)} />}
      {modal === "mov" && <ModalMovimentacao produtoInicial={produtoAtivo} variacaoInicialId={variacaoAtivaId} onClose={() => setModal(null)} />}
      {modal === "xml" && <ModalImportarXml tier={infoPlano(assinatura?.plano).tier} onClose={() => setModal(null)} />}
    </div>
  );
}