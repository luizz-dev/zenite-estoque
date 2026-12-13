// Destino: src/app/api/ncm/[codigo]/route.ts  (crie as pastas ncm e [codigo])
import { NextResponse } from "next/server";
import { obterUsuarioIdDaSessao } from "@/lib/auth/auth";

export const dynamic = "force-dynamic";

const BASE = "https://brasilapi.com.br/api/ncm/v1";

type Achado = { codigo: string; descricao: string };
type Resultado =
  | { status: "ok"; codigo: string; descricao: string; grupo: string | null; capitulo: string | null }
  | { status: "nao-encontrado" }
  | { status: "indisponivel"; detalhe?: string };

// Cache em memória (a tabela de NCM muda raramente): evita bater na API a cada digitação.
const cache = new Map<string, { em: number; dados: Resultado }>();
const TTL_MS = 24 * 60 * 60 * 1000;

// A tabela traz marcações como "<i>T-shirts</i>" e travessões de hierarquia ("- De algodão"):
// tiramos as tags e os traços do começo para o texto ficar limpo.
const limpar = (t: string) => t.replace(/<[^>]*>/g, "").replace(/^[\s\-–—]+/, "").replace(/\s+/g, " ").trim();

const formatar = (d: string) => (d.length === 8 ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}` : d);

// Consulta um código; testa as grafias aceitas pela API. "indisponivel" = rede/servidor fora.
async function buscar(variantes: string[], log: string[] = []): Promise<Achado | "nao-encontrado" | "indisponivel"> {
  let achouAlgumErro = false;
  for (const v of variantes) {
    try {
      const r = await fetch(`${BASE}/${encodeURIComponent(v)}`, { signal: AbortSignal.timeout(10000), cache: "no-store" });
      if (r.ok) {
        const j = await r.json();
        const descricao = limpar(String(j.descricao ?? ""));
        if (descricao) return { codigo: String(j.codigo ?? v), descricao };
      } else if (r.status !== 404 && r.status !== 400) {
        achouAlgumErro = true;
        log.push(`${v}: HTTP ${r.status}`);
      } else {
        log.push(`${v}: HTTP ${r.status}`);
      }
    } catch (e) {
      achouAlgumErro = true;
      const err = e as Error & { cause?: { code?: string; message?: string } };
      log.push(`${v}: ${err.name} ${err.cause?.code ?? err.cause?.message ?? err.message}`);
    }
  }
  return achouAlgumErro ? "indisponivel" : "nao-encontrado";
}

export async function GET(_req: Request, ctx: { params: Promise<{ codigo: string }> }) {
  const usuarioId = await obterUsuarioIdDaSessao();
  if (!usuarioId) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const { codigo } = await ctx.params;
  const ncm = (codigo ?? "").replace(/\D/g, "");
  if (ncm.length !== 8) return NextResponse.json({ erro: "O NCM precisa ter 8 dígitos." }, { status: 400 });

  const guardado = cache.get(ncm);
  if (guardado && Date.now() - guardado.em < TTL_MS) return NextResponse.json(guardado.dados);

  const log: string[] = [];
  const principal = await buscar([formatar(ncm), ncm], log);
  if (principal === "indisponivel") {
    console.error("[ncm] consulta falhou:", log.join(" | "));
    return NextResponse.json({ status: "indisponivel", detalhe: log.join(" | ") } satisfies Resultado);
  }
  if (principal === "nao-encontrado") {
    const dados: Resultado = { status: "nao-encontrado" };
    cache.set(ncm, { em: Date.now(), dados });
    return NextResponse.json(dados);
  }

  // Grupo = posição (4 primeiros dígitos); capítulo = 2 primeiros. Se falhar, só não aparece.
  const [posicao, capitulo] = await Promise.all([
    buscar([ncm.slice(0, 4), `${ncm.slice(0, 2)}.${ncm.slice(2, 4)}`]),
    buscar([ncm.slice(0, 2)]),
  ]);
  const dados: Resultado = {
    status: "ok",
    codigo: formatar(ncm),
    descricao: principal.descricao,
    grupo: typeof posicao === "object" ? posicao.descricao : null,
    capitulo: typeof capitulo === "object" ? capitulo.descricao : null,
  };
  cache.set(ncm, { em: Date.now(), dados });
  return NextResponse.json(dados);
}