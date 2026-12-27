"use client";

// Destino: src/components/estoque/ModalImportarXml.tsx
import { useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { FileUp, X, AlertTriangle, CheckCircle2 } from "lucide-react";
import { C } from "@/lib/constants";
import { brl } from "@/lib/utils";
import { BtnPrimary, BtnGhost } from "@/components/ui/Button";
import { ModalCentralizado } from "@/components/ui/ModalCentralizado";
import { useApp } from "@/context/AppContext";
import { rotuloVariacao, TAMANHO_UNICO, COR_UNICA } from "@/lib/estoque/variacoes";
import type { Produto } from "@/lib/types";

const NOVA = "__nova";
const num = (v: string) => Number(String(v).replace(",", "."));

interface ItemApi {
  numero: number; codigo: string; nome: string; ncm: string; ncmValido: boolean; cfop: string; unidade: string;
  quantidade: number; valorUnitario: number; valorTotal: number;
  sugestao: { produtoId: string; variacaoId: string | null; motivo: "sku" | "nome" } | null;
  skuSugerido: string;
}
interface NotaApi {
  chave: string; numero: string; serie: string; emissao: string | null; fornecedorNome: string; fornecedorDoc: string;
  valorTotal: number; jaImportada: boolean; cnpjDiferente: boolean; itens: ItemApi[];
}
interface Decisao {
  modo: "vincular" | "novo" | "ignorar";
  produtoId: string; variacaoId: string; novaTamanho: string; novaCor: string;
  quantidade: string; atualizarCusto: boolean;
  nome: string; sku: string; categoria: string; ncm: string; precoVenda: string; tamanho: string; cor: string;
}
interface Resumo { entradas: number; unidades: number; produtosCriados: number; variacoesCriadas: number; ignorados: number }

function decisaoInicial(it: ItemApi, produtos: Produto[]): Decisao {
  const base: Decisao = {
    modo: "novo", produtoId: "", variacaoId: "", novaTamanho: TAMANHO_UNICO, novaCor: COR_UNICA,
    quantidade: String(Math.round(it.quantidade)), atualizarCusto: false,
    nome: it.nome, sku: it.skuSugerido, categoria: "", ncm: it.ncm,
    precoVenda: String(Math.round(it.valorUnitario * 2 * 100) / 100), // sugestão: 100% sobre o custo (edite à vontade)
    tamanho: TAMANHO_UNICO, cor: COR_UNICA,
  };
  if (it.sugestao) {
    const p = produtos.find((x) => x.id === it.sugestao!.produtoId);
    if (p) return { ...base, modo: "vincular", produtoId: p.id, variacaoId: it.sugestao.variacaoId ?? (p.variacoes.length === 1 ? p.variacoes[0].id : "") };
  }
  return base;
}

function erroDoItem(d: Decisao): string {
  if (d.modo === "ignorar") return "";
  const q = num(d.quantidade);
  if (!Number.isInteger(q) || q <= 0) return "Informe uma quantidade inteira maior que zero.";
  if (d.modo === "vincular") {
    if (!d.produtoId) return "Escolha o produto.";
    if (!d.variacaoId) return "Escolha a variação (tamanho/cor).";
    if (d.variacaoId === NOVA && (!d.novaTamanho.trim() || !d.novaCor.trim())) return "Informe o tamanho e a cor da nova variação.";
    return "";
  }
  if (!d.nome.trim()) return "Informe o nome do produto.";
  if (!d.sku.trim()) return "Informe o SKU.";
  if (d.ncm.replace(/\D/g, "").length !== 8) return "O NCM precisa ter 8 dígitos.";
  if (!(num(d.precoVenda) > 0)) return "Informe o preço de venda.";
  if (!d.tamanho.trim() || !d.cor.trim()) return "Informe o tamanho e a cor.";
  return "";
}

const estiloInput = {
  width: "100%", boxSizing: "border-box", background: C.cardInner, border: `1px solid ${C.border}`, borderRadius: 8,
  padding: "8px 10px", fontSize: 14, color: C.white, outline: "none",
} as const;

function Campo({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
      <span style={{ color: C.textMuted, fontSize: 12, textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</span>
      {children}
    </label>
  );
}

export function ModalImportarXml({ tier, onClose }: { tier: string; onClose: () => void }) {
  const { produtos, recarregarEstoque } = useApp();
  const router = useRouter();
  const [passo, setPasso] = useState<"arquivo" | "revisao" | "pronto">("arquivo");
  const [nomeArquivo, setNomeArquivo] = useState("");
  const [lendo, setLendo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [nota, setNota] = useState<NotaApi | null>(null);
  const [decisoes, setDecisoes] = useState<Decisao[]>([]);
  const [resumo, setResumo] = useState<Resumo | null>(null);

  const produtosOrdenados = useMemo(() => [...produtos].sort((a, b) => a.nome.localeCompare(b.nome)), [produtos]);
  const categorias = useMemo(() => [...new Set(produtos.map((p) => p.categoria))], [produtos]);

  const mudar = (i: number, parcial: Partial<Decisao>) =>
    setDecisoes((ds) => ds.map((d, idx) => (idx === i ? { ...d, ...parcial } : d)));

  const escolherArquivo = async (arquivo: File | undefined) => {
    if (!arquivo) return;
    setErro("");
    if (!/\.xml$/i.test(arquivo.name)) { setErro("Escolha um arquivo com extensão .xml."); return; }
    if (arquivo.size > 2_000_000) { setErro("Arquivo muito grande (máximo 2 MB)."); return; }
    setLendo(true);
    setNomeArquivo(arquivo.name);
    try {
      const xml = await arquivo.text();
      const r = await fetch("/api/estoque/importar-xml", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ acao: "analisar", xml }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.erro || "Não foi possível ler o XML.");
      setNota(j);
      setDecisoes((j as NotaApi).itens.map((it) => decisaoInicial(it, produtos)));
      setPasso("revisao");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível ler o XML.");
    } finally {
      setLendo(false);
    }
  };

  const erros = decisoes.map(erroDoItem);
  const ativos = decisoes.filter((d) => d.modo !== "ignorar");
  const unidades = ativos.reduce((a, d) => a + (Number.isInteger(num(d.quantidade)) ? num(d.quantidade) : 0), 0);
  const podeConfirmar = Boolean(nota) && !nota!.jaImportada && ativos.length > 0 && erros.every((e) => !e) && !enviando;

  const confirmar = async () => {
    if (!nota) return;
    setErro("");
    setEnviando(true);
    try {
      const itens = nota.itens.map((it, i) => {
        const d = decisoes[i];
        if (d.modo === "ignorar") return { acao: "ignorar" };
        const quantidade = num(d.quantidade);
        if (d.modo === "vincular") {
          return {
            acao: "vincular", produtoId: d.produtoId,
            ...(d.variacaoId === NOVA ? { novaVariacao: { tamanho: d.novaTamanho.trim(), cor: d.novaCor.trim() } } : { variacaoId: d.variacaoId }),
            quantidade, atualizarCusto: d.atualizarCusto, custo: it.valorUnitario,
          };
        }
        return {
          acao: "novo", nome: d.nome.trim(), sku: d.sku.trim(), categoria: d.categoria.trim(), ncm: d.ncm,
          precoCusto: it.valorUnitario, precoVenda: num(d.precoVenda), tamanho: d.tamanho.trim(), cor: d.cor.trim(), quantidade,
        };
      });
      const r = await fetch("/api/estoque/importar-xml", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "confirmar", chave: nota.chave, numero: nota.numero, fornecedor: nota.fornecedorNome, itens }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.erro || "Não foi possível importar.");
      await recarregarEstoque();
      setResumo(j.resumo);
      setPasso("pronto");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível importar.");
    } finally {
      setEnviando(false);
    }
  };

  const titulo = passo === "pronto" ? "Entrada concluída" : "Importar XML do fornecedor";

  return (
    <ModalCentralizado onClose={onClose} maxWidth={900} protegido={enviando}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14 }}>
        <h3 style={{ color: C.white, fontSize: 20, fontWeight: 700, margin: 0, display: "flex", alignItems: "center", gap: 8 }}><FileUp size={20} /> {titulo}</h3>
        <button type="button" onClick={onClose} disabled={enviando} aria-label="Fechar" style={{ background: "none", border: "none", color: C.textMuted, cursor: enviando ? "not-allowed" : "pointer", display: "flex", padding: 4 }}><X size={20} /></button>
      </div>

      {/* Plano Lite: função exclusiva do Zênite */}
      {tier !== "zenite" && (
        <div>
          <p style={{ color: C.textSec, fontSize: 15.5, lineHeight: 1.6, margin: "0 0 16px" }}>
            Importar o XML da nota do fornecedor dá entrada no estoque sozinho (produtos, quantidades, NCM e custo). Essa função é exclusiva do plano <strong style={{ color: C.white }}>Zênite</strong>.
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <BtnGhost onClick={onClose}>Fechar</BtnGhost>
            <BtnPrimary onClick={() => router.push("/perfil")}>Ver planos</BtnPrimary>
          </div>
        </div>
      )}

      {tier === "zenite" && passo === "arquivo" && (
        <div>
          <p style={{ color: C.textSec, fontSize: 15, lineHeight: 1.6, margin: "0 0 14px" }}>
            Escolha o arquivo <strong style={{ color: C.white }}>.xml</strong> da NF-e que o fornecedor enviou. Você revisa tudo antes de qualquer coisa entrar no estoque.
          </p>
          <label style={{
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, padding: "34px 16px",
            borderRadius: 12, border: `2px dashed ${C.border}`, background: "rgba(255,255,255,0.02)", cursor: lendo ? "wait" : "pointer", color: C.textSec,
          }}>
            <FileUp size={28} />
            <span style={{ fontSize: 15 }}>{lendo ? `Lendo ${nomeArquivo}…` : "Clique para escolher o arquivo XML"}</span>
            <input type="file" accept=".xml,text/xml,application/xml" disabled={lendo} style={{ display: "none" }}
              onChange={(e) => { escolherArquivo(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {erro && <p style={{ color: C.red, fontSize: 14, margin: "12px 0 0" }}>{erro}</p>}
        </div>
      )}

      {tier === "zenite" && passo === "revisao" && nota && (
        <div>
          <div style={{ background: C.cardInner, borderRadius: 10, padding: "12px 14px", marginBottom: 12, display: "flex", flexWrap: "wrap", gap: "6px 22px", fontSize: 14.5 }}>
            <span style={{ color: C.textMuted }}>Fornecedor: <strong style={{ color: C.white }}>{nota.fornecedorNome}</strong></span>
            <span style={{ color: C.textMuted }}>NF-e: <strong style={{ color: C.white }}>{nota.numero || "s/n"}{nota.serie ? ` · série ${nota.serie}` : ""}</strong></span>
            {nota.emissao && <span style={{ color: C.textMuted }}>Emissão: <strong style={{ color: C.white }}>{new Date(nota.emissao).toLocaleDateString("pt-BR")}</strong></span>}
            <span style={{ color: C.textMuted }}>Total: <strong style={{ color: C.white }}>{brl(nota.valorTotal)}</strong></span>
            <span style={{ color: C.textMuted }}>Itens: <strong style={{ color: C.white }}>{nota.itens.length}</strong></span>
          </div>

          {nota.jaImportada && (
            <div style={{ borderRadius: 10, border: "1px solid rgba(248,113,113,0.4)", background: "rgba(248,113,113,0.08)", color: C.red, padding: "10px 12px", fontSize: 14, marginBottom: 12, display: "flex", gap: 8, alignItems: "center" }}>
              <AlertTriangle size={16} style={{ flexShrink: 0 }} /> Esta NF-e já foi importada antes. Para evitar entrada em dobro, ela não pode ser importada de novo.
            </div>
          )}
          {nota.cnpjDiferente && (
            <div style={{ borderRadius: 10, border: "1px solid rgba(255,169,77,0.3)", background: "rgba(255,169,77,0.08)", color: C.amber, padding: "10px 12px", fontSize: 14, marginBottom: 12, display: "flex", gap: 8, alignItems: "center" }}>
              <AlertTriangle size={16} style={{ flexShrink: 0 }} /> O destinatário desta nota não é o CNPJ da sua empresa. Confira se é o arquivo certo antes de continuar.
            </div>
          )}

          <div style={{ maxHeight: "52vh", overflowY: "auto", display: "flex", flexDirection: "column", gap: 10, paddingRight: 4 }}>
            {nota.itens.map((it, i) => {
              const d = decisoes[i];
              if (!d) return null;
              const produto = produtos.find((p) => p.id === d.produtoId);
              const variacao = produto?.variacoes.find((v) => v.id === d.variacaoId);
              const err = erros[i];
              return (
                <div key={it.numero} style={{ border: `1px solid ${err ? "rgba(248,113,113,0.45)" : C.border}`, borderRadius: 12, padding: 12, background: d.modo === "ignorar" ? "rgba(255,255,255,0.01)" : "rgba(255,255,255,0.025)", opacity: d.modo === "ignorar" ? 0.6 : 1 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <p style={{ color: C.white, fontWeight: 600, fontSize: 15.5, margin: 0, wordBreak: "break-word" }}>{it.nome}</p>
                      <p style={{ color: C.textMuted, fontSize: 13, margin: "2px 0 0" }}>
                        Cód. {it.codigo || "—"} · NCM {it.ncm || "—"} · {it.quantidade} {it.unidade} × {brl(it.valorUnitario)}
                        {!Number.isInteger(it.quantidade) && <span style={{ color: C.amber }}> · quantidade fracionada: confira o campo abaixo</span>}
                        {!it.ncmValido && <span style={{ color: C.amber }}> · NCM do XML inválido</span>}
                      </p>
                    </div>
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                      {([["vincular", "Produto existente"], ["novo", "Produto novo"], ["ignorar", "Ignorar"]] as const).map(([m, l]) => (
                        <button key={m} type="button" onClick={() => mudar(i, { modo: m })} style={{
                          padding: "6px 12px", borderRadius: 8, border: `1px solid ${C.border}`, fontSize: 13.5, fontWeight: 500, cursor: "pointer",
                          background: d.modo === m ? C.purple1 : "rgba(255,255,255,0.02)", color: d.modo === m ? C.white : C.textSec,
                        }}>{l}</button>
                      ))}
                    </div>
                  </div>

                  {d.modo === "vincular" && (
                    <div>
                      <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1.2fr 90px", gap: 10 }}>
                        <Campo label="Produto">
                          <select value={d.produtoId} style={estiloInput}
                            onChange={(e) => {
                              const p = produtos.find((x) => x.id === e.target.value);
                              mudar(i, { produtoId: e.target.value, variacaoId: p && p.variacoes.length === 1 ? p.variacoes[0].id : "" });
                            }}>
                            <option value="">Escolha o produto…</option>
                            {produtosOrdenados.map((p) => <option key={p.id} value={p.id}>{p.nome} ({p.sku})</option>)}
                          </select>
                        </Campo>
                        <Campo label="Variação">
                          <select value={d.variacaoId} style={estiloInput} disabled={!produto} onChange={(e) => mudar(i, { variacaoId: e.target.value })}>
                            <option value="">Escolha…</option>
                            {(produto?.variacoes ?? []).map((v) => <option key={v.id} value={v.id}>{rotuloVariacao(v) || "Única"} — {v.quantidade} un.</option>)}
                            {produto && <option value={NOVA}>+ Nova variação…</option>}
                          </select>
                        </Campo>
                        <Campo label="Qtd.">
                          <input value={d.quantidade} inputMode="numeric" style={estiloInput} onChange={(e) => mudar(i, { quantidade: e.target.value })} />
                        </Campo>
                      </div>
                      {d.variacaoId === NOVA && (
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 10 }}>
                          <Campo label="Tamanho da nova variação"><input value={d.novaTamanho} style={estiloInput} onChange={(e) => mudar(i, { novaTamanho: e.target.value })} /></Campo>
                          <Campo label="Cor da nova variação"><input value={d.novaCor} style={estiloInput} onChange={(e) => mudar(i, { novaCor: e.target.value })} /></Campo>
                        </div>
                      )}
                      {produto && (
                        <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, color: C.textSec, fontSize: 14, cursor: "pointer" }}>
                          <input type="checkbox" checked={d.atualizarCusto} onChange={(e) => mudar(i, { atualizarCusto: e.target.checked })} style={{ accentColor: C.purple1 }} />
                          Atualizar o custo do produto: <strong style={{ color: C.white }}>{brl(produto.precoCusto)}</strong> → <strong style={{ color: C.white }}>{brl(it.valorUnitario)}</strong>
                          {variacao && <span style={{ color: C.textMuted }}> (estoque ficará {variacao.quantidade + (Number.isInteger(num(d.quantidade)) ? num(d.quantidade) : 0)} un.)</span>}
                        </label>
                      )}
                    </div>
                  )}

                  {d.modo === "novo" && (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 10 }}>
                      <div style={{ gridColumn: "span 3" }}><Campo label="Nome"><input value={d.nome} style={estiloInput} onChange={(e) => mudar(i, { nome: e.target.value })} /></Campo></div>
                      <div style={{ gridColumn: "span 2" }}><Campo label="SKU"><input value={d.sku} style={estiloInput} onChange={(e) => mudar(i, { sku: e.target.value })} /></Campo></div>
                      <div style={{ gridColumn: "span 1" }}><Campo label="Qtd."><input value={d.quantidade} inputMode="numeric" style={estiloInput} onChange={(e) => mudar(i, { quantidade: e.target.value })} /></Campo></div>
                      <div style={{ gridColumn: "span 2" }}>
                        <Campo label="Categoria">
                          <input value={d.categoria} list="zn-categorias-xml" placeholder="Outros" style={estiloInput} onChange={(e) => mudar(i, { categoria: e.target.value })} />
                        </Campo>
                      </div>
                      <div style={{ gridColumn: "span 1" }}><Campo label="NCM"><input value={d.ncm} inputMode="numeric" maxLength={10} style={estiloInput} onChange={(e) => mudar(i, { ncm: e.target.value })} /></Campo></div>
                      <div style={{ gridColumn: "span 1" }}><Campo label="Custo"><input value={brl(it.valorUnitario)} readOnly style={{ ...estiloInput, opacity: 0.7 }} /></Campo></div>
                      <div style={{ gridColumn: "span 2" }}><Campo label="Preço de venda (R$)"><input value={d.precoVenda} inputMode="decimal" style={estiloInput} onChange={(e) => mudar(i, { precoVenda: e.target.value })} /></Campo></div>
                      <div style={{ gridColumn: "span 3" }}><Campo label="Tamanho"><input value={d.tamanho} style={estiloInput} onChange={(e) => mudar(i, { tamanho: e.target.value })} /></Campo></div>
                      <div style={{ gridColumn: "span 3" }}><Campo label="Cor"><input value={d.cor} style={estiloInput} onChange={(e) => mudar(i, { cor: e.target.value })} /></Campo></div>
                    </div>
                  )}

                  {d.modo === "ignorar" && <p style={{ color: C.textMuted, fontSize: 14, margin: 0 }}>Este item não vai entrar no estoque.</p>}
                  {err && <p style={{ color: C.red, fontSize: 13.5, margin: "8px 0 0" }}>{err}</p>}
                </div>
              );
            })}
          </div>
          <datalist id="zn-categorias-xml">{categorias.map((c) => <option key={c} value={c} />)}</datalist>

          {erro && <p style={{ color: C.red, fontSize: 14, margin: "12px 0 0" }}>{erro}</p>}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 14, paddingTop: 14, borderTop: `1px solid ${C.border}` }}>
            <p style={{ color: C.textMuted, fontSize: 14, margin: 0 }}>
              {ativos.length} de {nota.itens.length} iten{nota.itens.length === 1 ? "" : "s"} · <strong style={{ color: C.white }}>{unidades} un.</strong> entrando no estoque
            </p>
            <div style={{ display: "flex", gap: 10 }}>
              <BtnGhost onClick={onClose} disabled={enviando}>Cancelar</BtnGhost>
              <BtnPrimary icon={<CheckCircle2 size={15} />} onClick={confirmar} disabled={!podeConfirmar}>
                {enviando ? "Importando…" : "Confirmar entrada"}
              </BtnPrimary>
            </div>
          </div>
        </div>
      )}

      {tier === "zenite" && passo === "pronto" && resumo && (
        <div>
          <p style={{ color: C.green, fontSize: 16, fontWeight: 600, margin: "0 0 8px", display: "flex", alignItems: "center", gap: 8 }}><CheckCircle2 size={18} /> Estoque atualizado</p>
          <p style={{ color: C.textSec, fontSize: 15, lineHeight: 1.7, margin: "0 0 16px" }}>
            {resumo.entradas} entrada{resumo.entradas === 1 ? "" : "s"} registrada{resumo.entradas === 1 ? "" : "s"} ({resumo.unidades} un.).
            {resumo.produtosCriados > 0 && <> {resumo.produtosCriados} produto{resumo.produtosCriados === 1 ? "" : "s"} novo{resumo.produtosCriados === 1 ? "" : "s"} cadastrado{resumo.produtosCriados === 1 ? "" : "s"}.</>}
            {resumo.variacoesCriadas > 0 && <> {resumo.variacoesCriadas} variaç{resumo.variacoesCriadas === 1 ? "ão nova" : "ões novas"}.</>}
            {resumo.ignorados > 0 && <> {resumo.ignorados} item{resumo.ignorados === 1 ? "" : "s"} ignorado{resumo.ignorados === 1 ? "" : "s"}.</>}
            {" "}As entradas aparecem no Histórico com o motivo &quot;Compra (XML)&quot;.
          </p>
          <div style={{ display: "flex", justifyContent: "flex-end" }}><BtnPrimary onClick={onClose}>Fechar</BtnPrimary></div>
        </div>
      )}
    </ModalCentralizado>
  );
}