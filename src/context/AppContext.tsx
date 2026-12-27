"use client";

// ============================================================================
// APP CONTEXT — fonte única de estado no cliente.
// ============================================================================
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Produto, VariacaoEntrada, NotaFiscal, Notificacao, Movimentacao, Empresa, Usuario, NovaNotaPayload, ContaFixa, Assinatura, PlanoAssinatura } from "@/lib/types";
import { alertasVencimentoContas, type AlertaVencimento } from "@/lib/utils";
import { TITULO_AVISO_DADOS_FISCAIS } from "@/lib/notificacoes/notificacoes";

interface AppContextValue {
  carregando: boolean;
  usuario: Usuario | null;
  empresa: Empresa | null;
  produtos: Produto[]; // só os ATIVOS (arquivados ficam fora de tudo)
  produtosArquivados: Produto[];
  notas: NotaFiscal[];
  movimentacoes: Movimentacao[];
  notificacoes: Notificacao[];
  contasFixas: ContaFixa[];
  assinatura: Assinatura | null;
  alertasVencimento: AlertaVencimento[];
  naoLidas: number;

  recarregarTudo: () => Promise<void>;
  // Recarrega só produtos, movimentações e alertas (sem a tela de "carregando").
  recarregarEstoque: () => Promise<void>;
  definirUsuario: (u: Usuario | null) => void;
  // Limpa TODO o estado em memória (produtos, empresa, notas, etc.) — use
  // no logout, pra não deixar dados do usuário anterior visíveis até a
  // próxima busca.
  limparEstado: () => void;

  // As variações (tamanho/cor + estoque) vão junto: são obrigatórias no cadastro.
  criarProduto: (dados: Partial<Omit<Produto, "variacoes">> & { variacoes: VariacaoEntrada[] }) => Promise<void>;
  editarProduto: (id: string, dados: Partial<Omit<Produto, "variacoes">> & { variacoes?: VariacaoEntrada[] }) => Promise<void>;
  excluirProduto: (id: string) => Promise<void>;
  arquivarProduto: (id: string) => Promise<void>;
  desarquivarProduto: (id: string) => Promise<void>;

  emitirNota: (payload: NovaNotaPayload) => Promise<{ ok: boolean; erro?: string }>;
  registrarMovimentacao: (dados: { produtoId: string; tipo: "entrada" | "saida"; quantidade: number; motivo: string; observacao?: string; valor?: number; formaPagamento?: string; variacaoId?: string }) => Promise<{ ok: boolean; erro?: string }>;

  marcarNotificacaoLida: (id: string) => Promise<void>;
  marcarTodasLidas: () => Promise<void>;

  salvarDadosFiscais: (dados: Partial<Empresa>) => Promise<{ ok: boolean; erro?: string }>;

  criarConta: (dados: Partial<ContaFixa>) => Promise<void>;
  editarConta: (id: string, dados: Partial<ContaFixa>) => Promise<void>;
  excluirConta: (id: string) => Promise<void>;

  trocarPlano: (plano: PlanoAssinatura) => Promise<{ ok: boolean; erro?: string; arquivados?: string[] }>;
  cancelarAssinatura: () => Promise<{ ok: boolean; erro?: string }>;
  reativarAssinatura: () => Promise<{ ok: boolean; erro?: string }>;
}

const AppContext = createContext<AppContextValue | null>(null);

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...options,
      headers: { "Content-Type": "application/json", ...options?.headers },
    });
  } catch {
    throw new Error("Não foi possível conectar ao servidor.");
  }

  let data: any = null;
  try {
    data = await res.json();
  } catch {
    if (!res.ok) throw new Error("Erro na requisição.");
  }

  if (!res.ok) throw new Error(data?.erro || "Erro na requisição.");
  return data as T;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [carregando, setCarregando] = useState(true);
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [empresa, setEmpresa] = useState<Empresa | null>(null);
  const [todosProdutos, setProdutos] = useState<Produto[]>([]);
  const produtos = useMemo(() => todosProdutos.filter((p) => !p.arquivado), [todosProdutos]);
  const produtosArquivados = useMemo(() => todosProdutos.filter((p) => p.arquivado), [todosProdutos]);
  const [notas, setNotas] = useState<NotaFiscal[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([]);
  const [notificacoesBrutas, setNotificacoes] = useState<Notificacao[]>([]);
  // O aviso "Configure seus dados fiscais" some sozinho assim que os dados fiscais são salvos.
  const notificacoes = useMemo(
    () => notificacoesBrutas.filter((n) => !(n.titulo === TITULO_AVISO_DADOS_FISCAIS && empresa?.configurada)),
    [notificacoesBrutas, empresa]
  );
  const [contasFixas, setContasFixas] = useState<ContaFixa[]>([]);
  const [assinatura, setAssinatura] = useState<Assinatura | null>(null);

  const recarregarTudo = useCallback(async () => {
    setCarregando(true);
    try {
      const me = await fetch("/api/auth/me")
        .then((r) => (r.ok ? r.json() : { usuario: null }))
        .catch(() => ({ usuario: null }));

      setUsuario(me.usuario ?? null);

      if (!me.usuario) {
        setUsuario(null);
        setEmpresa(null);
        setProdutos([]);
        setNotas([]);
        setMovimentacoes([]);
        setNotificacoes([]);
        setContasFixas([]);
        setAssinatura(null);
        return;
      }

      const [emp, prods, nts, movs, notifs, contas, assin] = await Promise.all([
        fetchJson<Empresa>("/api/empresa").catch(() => null),
        fetchJson<Produto[]>("/api/produtos").catch(() => []),
        fetchJson<NotaFiscal[]>("/api/notas").catch(() => []),
        fetchJson<Movimentacao[]>("/api/movimentacoes").catch(() => []),
        fetchJson<Notificacao[]>("/api/notificacoes").catch(() => []),
        fetchJson<ContaFixa[]>("/api/contas").catch(() => []),
        fetchJson<Assinatura>("/api/assinatura").catch(() => null),
      ]);

      setEmpresa(emp);
      setProdutos(prods);
      setNotas(nts);
      setMovimentacoes(movs);
      setNotificacoes(notifs);
      setContasFixas(contas);
      setAssinatura(assin);
    } catch (e) {
      // Sem sessão (login/cadastro) a API responde 401: é esperado, não é erro.
      if (!(e instanceof Error && e.message === "Não autenticado.")) console.error(e);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { recarregarTudo(); }, [recarregarTudo]);

  const recarregarProdutos = useCallback(() => {
    fetchJson<Produto[]>("/api/produtos").then(setProdutos).catch(() => {});
  }, []);

  const recarregarEstoque = useCallback(async () => {
    const [prods, movs, notifs] = await Promise.all([
      fetchJson<Produto[]>("/api/produtos").catch(() => null),
      fetchJson<Movimentacao[]>("/api/movimentacoes").catch(() => null),
      fetchJson<Notificacao[]>("/api/notificacoes").catch(() => null),
    ]);
    if (prods) setProdutos(prods);
    if (movs) setMovimentacoes(movs);
    if (notifs) setNotificacoes(notifs);
  }, []);

  const limparEstado = useCallback(() => {
    setUsuario(null);
    setEmpresa(null);
    setProdutos([]);
    setNotas([]);
    setMovimentacoes([]);
    setNotificacoes([]);
    setContasFixas([]);
    setAssinatura(null);
  }, []);

  const criarProduto: AppContextValue["criarProduto"] = async (dados) => {
    const novo = await fetchJson<Produto>("/api/produtos", { method: "POST", body: JSON.stringify(dados) });
    setProdutos((ps) => [...ps, novo]);
    fetchJson<Notificacao[]>("/api/notificacoes").then(setNotificacoes).catch(() => {});
  };

  const editarProduto: AppContextValue["editarProduto"] = async (id, dados) => {
    const atualizado = await fetchJson<Produto>(`/api/produtos/${id}`, { method: "PUT", body: JSON.stringify(dados) });
    setProdutos((ps) => ps.map((p) => (p.id === id ? atualizado : p)));
  };

  const excluirProduto: AppContextValue["excluirProduto"] = async (id) => {
    await fetchJson(`/api/produtos/${id}`, { method: "DELETE" });
    setProdutos((ps) => ps.filter((p) => p.id !== id));
  };

  const alterarArquivamento = async (id: string, arquivado: boolean) => {
    const atualizado = await fetchJson<Produto>(`/api/produtos/${id}`, { method: "PATCH", body: JSON.stringify({ arquivado }) });
    setProdutos((ps) => ps.map((p) => (p.id === id ? atualizado : p)));
  };
  const arquivarProduto: AppContextValue["arquivarProduto"] = (id) => alterarArquivamento(id, true);
  const desarquivarProduto: AppContextValue["desarquivarProduto"] = (id) => alterarArquivamento(id, false);

  const emitirNota: AppContextValue["emitirNota"] = async (payload) => {
    try {
      const nota = await fetchJson<NotaFiscal>("/api/notas", { method: "POST", body: JSON.stringify(payload) });
      setNotas((ns) => [nota, ...ns]);
      // Nota emitida a partir de uma venda da baixa: o estoque já foi debitado na
      // baixa, então só vinculamos a nota à movimentação (e só se foi autorizada).
      if (payload.movimentacaoId) {
        if (nota.statusFiscal === "autorizada") {
          setMovimentacoes((ms) => ms.map((m) => (m.id === payload.movimentacaoId ? { ...m, notaId: nota.id } : m)));
        }
      } else if (nota.statusFiscal === "autorizada") {
        // O servidor debitou o estoque da variação (tamanho/cor) vendida: recarrega os produtos.
        recarregarProdutos();
      }
      fetchJson<Notificacao[]>("/api/notificacoes").then(setNotificacoes);
      return { ok: true };
    } catch (e) {
      return { ok: false, erro: e instanceof Error ? e.message : "Erro ao emitir a nota." };
    }
  };

  const registrarMovimentacao: AppContextValue["registrarMovimentacao"] = async (dados) => {
    try {
      const mov = await fetchJson<Movimentacao>("/api/movimentacoes", { method: "POST", body: JSON.stringify(dados) });
      setMovimentacoes((ms) => [mov, ...ms]);
      // O estoque agora é por variação: o servidor é a fonte da verdade, então recarrega os produtos.
      recarregarProdutos();
      // Venda pela baixa pode gerar o aviso de inconsistência fiscal (#20).
      if (dados.motivo === "Venda") fetchJson<Notificacao[]>("/api/notificacoes").then(setNotificacoes).catch(() => {});
      return { ok: true };
    } catch (e) {
      return { ok: false, erro: e instanceof Error ? e.message : "Erro ao registrar movimentação." };
    }
  };

  const marcarNotificacaoLida: AppContextValue["marcarNotificacaoLida"] = async (id) => {
    setNotificacoes((ns) => ns.map((n) => (n.id === id ? { ...n, lida: true } : n)));
    await fetchJson(`/api/notificacoes/${id}`, { method: "PATCH" });
  };

  const marcarTodasLidas: AppContextValue["marcarTodasLidas"] = async () => {
    setNotificacoes((ns) => ns.map((n) => ({ ...n, lida: true })));
    await fetchJson("/api/notificacoes", { method: "PATCH" });
  };

  const salvarDadosFiscais: AppContextValue["salvarDadosFiscais"] = async (dados) => {
    try {
      const atualizada = await fetchJson<Empresa>("/api/empresa", { method: "PATCH", body: JSON.stringify(dados) });
      setEmpresa(atualizada);
      return { ok: true };
    } catch (e) {
      return { ok: false, erro: e instanceof Error ? e.message : "Erro ao salvar dados fiscais." };
    }
  };

  const criarConta: AppContextValue["criarConta"] = async (dados) => {
    const nova = await fetchJson<ContaFixa>("/api/contas", { method: "POST", body: JSON.stringify(dados) });
    setContasFixas((cs) => [...cs, nova].sort((a, b) => a.diaVencimento - b.diaVencimento));
  };

  const editarConta: AppContextValue["editarConta"] = async (id, dados) => {
    const atualizada = await fetchJson<ContaFixa>(`/api/contas/${id}`, { method: "PUT", body: JSON.stringify(dados) });
    setContasFixas((cs) => cs.map((c) => (c.id === id ? atualizada : c)));
  };

  const excluirConta: AppContextValue["excluirConta"] = async (id) => {
    await fetchJson(`/api/contas/${id}`, { method: "DELETE" });
    setContasFixas((cs) => cs.filter((c) => c.id !== id));
  };

  const trocarPlano: AppContextValue["trocarPlano"] = async (plano) => {
    try {
      const atualizada = await fetchJson<Assinatura & { produtosArquivados?: string[] }>("/api/assinatura", { method: "PATCH", body: JSON.stringify({ acao: "trocar-plano", plano }) });
      const { produtosArquivados, ...assinaturaNova } = atualizada;
      setAssinatura(assinaturaNova as Assinatura);
      if (produtosArquivados?.length) {
        // O servidor arquivou produtos para caber no limite do novo plano: atualiza produtos e alertas.
        recarregarProdutos();
        fetchJson<Notificacao[]>("/api/notificacoes").then(setNotificacoes).catch(() => {});
      }
      return { ok: true, arquivados: produtosArquivados ?? [] };
    } catch (e) {
      return { ok: false, erro: e instanceof Error ? e.message : "Erro ao trocar de plano." };
    }
  };

  const cancelarAssinatura: AppContextValue["cancelarAssinatura"] = async () => {
    try {
      const atualizada = await fetchJson<Assinatura>("/api/assinatura", { method: "PATCH", body: JSON.stringify({ acao: "cancelar" }) });
      setAssinatura(atualizada);
      return { ok: true };
    } catch (e) {
      return { ok: false, erro: e instanceof Error ? e.message : "Erro ao cancelar a assinatura." };
    }
  };

  const reativarAssinatura: AppContextValue["reativarAssinatura"] = async () => {
    try {
      const atualizada = await fetchJson<Assinatura>("/api/assinatura", { method: "PATCH", body: JSON.stringify({ acao: "reativar" }) });
      setAssinatura(atualizada);
      return { ok: true };
    } catch (e) {
      return { ok: false, erro: e instanceof Error ? e.message : "Erro ao reativar a assinatura." };
    }
  };

  const alertasVencimento = useMemo(() => alertasVencimentoContas(contasFixas), [contasFixas]);

  const naoLidas = notificacoes.filter((n) => !n.lida).length + alertasVencimento.length;

  return (
    <AppContext.Provider value={{
      carregando, usuario, empresa, produtos, produtosArquivados, notas, movimentacoes, notificacoes, contasFixas, assinatura, alertasVencimento, naoLidas,
      recarregarTudo, recarregarEstoque, definirUsuario: setUsuario, limparEstado,
      criarProduto, editarProduto, excluirProduto, arquivarProduto, desarquivarProduto,
      emitirNota, registrarMovimentacao,
      marcarNotificacaoLida, marcarTodasLidas,
      salvarDadosFiscais,
      criarConta, editarConta, excluirConta,
      trocarPlano, cancelarAssinatura, reativarAssinatura,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp precisa ser usado dentro de <AppProvider>.");
  return ctx;
}