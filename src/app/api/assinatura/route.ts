// Destino: src/app/api/assinatura/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { obterUsuarioIdDaSessao } from "@/lib/auth/auth";
import { PLANOS_ASSINATURA, PLANO_PADRAO, infoPlano } from "@/lib/constants";
import { aplicarLimiteDeProdutos } from "@/lib/planos/limites";

function calcularProximaCobranca(plano: string): Date {
  const d = new Date();
  // Aceita "lite-anual", "zenite-anual" e o código antigo "anual".
  if (plano.endsWith("anual")) d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d;
}

async function obterOuCriarAssinatura(usuarioId: string) {
  let assinatura = await prisma.assinatura.findUnique({ where: { usuarioId } });

  if (!assinatura) {
    assinatura = await prisma.assinatura.create({
      data: {
        usuarioId,
        plano: PLANO_PADRAO,
        valor: infoPlano(PLANO_PADRAO).valor,
        proximaCobranca: calcularProximaCobranca(PLANO_PADRAO),
      },
    });
  }

  // Assinatura criada antes dos planos novos ("mensal"/"anual"): migra para o Zênite.
  if (assinatura.plano === "mensal" || assinatura.plano === "anual") {
    const novo = infoPlano(assinatura.plano);
    assinatura = await prisma.assinatura.update({
      where: { id: assinatura.id },
      data: { plano: novo.v, valor: novo.valor },
    });
  }
  return assinatura;
}

// GET /api/assinatura — retorna a assinatura (cria uma se não existir)
export async function GET() {
  // ignorarAssinatura: quem cancelou precisa ler a assinatura para pagar de novo.
  const usuarioId = await obterUsuarioIdDaSessao({ ignorarAssinatura: true });
  if (!usuarioId) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const assinatura = await obterOuCriarAssinatura(usuarioId);
  return NextResponse.json(assinatura);
}

// PATCH /api/assinatura
// Body: { acao: "trocar-plano", plano: "lite-mensal" | "lite-anual" | "zenite-mensal" | "zenite-anual" }
//    ou { acao: "cancelar" } ou { acao: "reativar" }
export async function PATCH(req: NextRequest) {
  const usuarioId = await obterUsuarioIdDaSessao({ ignorarAssinatura: true });
  if (!usuarioId) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const { acao, plano } = await req.json();
  const assinatura = await obterOuCriarAssinatura(usuarioId);

  if (acao === "cancelar") {
    const atualizada = await prisma.assinatura.update({ where: { id: assinatura.id }, data: { status: "cancelada" } });
    return NextResponse.json(atualizada);
  }

  if (acao === "reativar") {
    const atualizada = await prisma.assinatura.update({
      where: { id: assinatura.id },
      data: { status: "ativa", proximaCobranca: calcularProximaCobranca(assinatura.plano) },
    });
    await aplicarLimiteDeProdutos(prisma, usuarioId).catch(() => []);
    return NextResponse.json(atualizada);
  }

  if (acao === "trocar-plano") {
    const infoDoPlano = PLANOS_ASSINATURA.find((p) => p.v === plano);
    if (!infoDoPlano) return NextResponse.json({ erro: "Plano inválido." }, { status: 400 });

    // PRÓXIMOS PASSOS — integração com gateway de pagamento (ex: Asaas):
    // antes de confirmar a troca abaixo, criar/atualizar a cobrança
    // recorrente no gateway e só seguir se ele aprovar.

    const atualizada = await prisma.assinatura.update({
      where: { id: assinatura.id },
      data: { plano: infoDoPlano.v, valor: infoDoPlano.valor, status: "ativa", proximaCobranca: calcularProximaCobranca(infoDoPlano.v) },
    });
    // Plano com limite menor: arquiva os produtos de menor movimentação que passarem do limite.
    const produtosArquivados = await aplicarLimiteDeProdutos(prisma, usuarioId).catch(() => [] as string[]);
    return NextResponse.json({ ...atualizada, produtosArquivados });
  }

  return NextResponse.json({ erro: "Ação inválida." }, { status: 400 });
}