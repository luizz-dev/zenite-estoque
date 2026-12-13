// Destino: src/app/api/status-nfe/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { obterUsuarioIdDaSessao } from "@/lib/auth/auth";

export const dynamic = "force-dynamic";

type Resposta = {
  emissor: boolean;
  modo: "simulado" | "real" | null;
  ambiente: string | null;
  sefaz: "online" | "offline" | "simulado" | "desconhecido";
  mensagem?: string;
};

// Cache curto por usuário: várias abas/atualizações não martelam o emissor nem a SEFAZ.
const cache = new Map<string, { em: number; dados: Resposta }>();
const TTL_MS = 45_000;
const TITULO_ALERTA = "SEFAZ indisponível";

export async function GET() {
  const usuarioId = await obterUsuarioIdDaSessao();
  if (!usuarioId) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const guardado = cache.get(usuarioId);
  if (guardado && Date.now() - guardado.em < TTL_MS) return NextResponse.json(guardado.dados);

  const dados = await verificar(usuarioId);
  cache.set(usuarioId, { em: Date.now(), dados });
  return NextResponse.json(dados);
}

async function verificar(usuarioId: string): Promise<Resposta> {
  const base = process.env.NFE_SERVICE_URL?.replace(/\/$/, "");
  const token = process.env.NFE_SERVICE_TOKEN;
  if (!base) return { emissor: false, modo: null, ambiente: null, sefaz: "desconhecido", mensagem: "Emissor não configurado." };

  // 1) O emissor (PHP) está no ar?
  let modo: "simulado" | "real";
  let ambiente: string;
  try {
    const r = await fetch(`${base}/saude`, { signal: AbortSignal.timeout(3000), cache: "no-store" });
    if (!r.ok) throw new Error();
    const j = await r.json();
    modo = j.modo === "real" ? "real" : "simulado";
    ambiente = String(j.ambiente ?? "");
  } catch {
    return { emissor: false, modo: null, ambiente: null, sefaz: "desconhecido", mensagem: "O emissor de notas não está respondendo." };
  }

  if (modo === "simulado") return { emissor: true, modo, ambiente, sefaz: "simulado" };

  // 2) Modo real: a SEFAZ está respondendo?
  if (!token) return { emissor: true, modo, ambiente, sefaz: "desconhecido", mensagem: "Token do emissor não configurado." };
  const empresa = await prisma.empresa.findUnique({ where: { usuarioId }, select: { cnpj: true, uf: true, configurada: true } });
  const cnpj = (empresa?.cnpj || "").replace(/\D/g, "");
  if (!empresa?.configurada || cnpj.length !== 14) {
    return { emissor: true, modo, ambiente, sefaz: "desconhecido", mensagem: "Configure os dados fiscais para monitorar a SEFAZ." };
  }

  try {
    const r = await fetch(`${base}/status-sefaz`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Service-Token": token },
      body: JSON.stringify({ cnpj, uf: empresa.uf }),
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });
    const j = await r.json();
    if (!r.ok) return { emissor: true, modo, ambiente, sefaz: "desconhecido", mensagem: j.erro || "Não foi possível consultar a SEFAZ." };
    if (j.online) return { emissor: true, modo, ambiente, sefaz: "online" };
    await avisarSefazFora(usuarioId, j.motivo);
    return { emissor: true, modo, ambiente, sefaz: "offline", mensagem: j.motivo || "A SEFAZ não respondeu." };
  } catch {
    return { emissor: true, modo, ambiente, sefaz: "desconhecido", mensagem: "Não foi possível consultar a SEFAZ agora." };
  }
}

// Registra na Central de Alertas (no máximo 1 aviso a cada 6 horas).
async function avisarSefazFora(usuarioId: string, motivo?: string) {
  try {
    const desde = new Date(Date.now() - 6 * 60 * 60 * 1000);
    const recente = await prisma.notificacao.findFirst({
      where: { usuarioId, titulo: TITULO_ALERTA, criadoEm: { gte: desde } },
      select: { id: true },
    });
    if (recente) return;
    await prisma.notificacao.create({
      data: {
        usuarioId,
        tipo: "fiscal",
        titulo: TITULO_ALERTA,
        descricao: `Perdemos a conexão com a SEFAZ${motivo ? ` (${motivo})` : ""}. Você não conseguirá emitir NF-e até o serviço voltar. As notas que ficarem pendentes podem ser consultadas depois.`,
        prioridade: "alta",
      },
    });
  } catch {
    /* alerta é só informativo: nunca derruba a verificação */
  }
}