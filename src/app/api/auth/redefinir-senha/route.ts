// Destino: src/app/api/auth/redefinir-senha/route.ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashSenha } from "@/lib/auth/auth";
import { consumirToken } from "@/lib/email/tokens";
import { REGRAS, ipDaRequisicao, registrarTentativa, respostaBloqueada, segundosBloqueado } from "@/lib/auth/limite";
import { lerJson, primeiroErro, senhaNovaSchema, texto } from "@/lib/auth/validacao";

const schema = z.object({
  token: texto("Link inválido ou expirado. Peça um novo link.").min(10, "Link inválido ou expirado. Peça um novo link.").max(200, "Link inválido ou expirado. Peça um novo link."),
  senha: senhaNovaSchema,
});

// POST /api/auth/redefinir-senha   Body: { token, senha }
// Limite: 10 links inválidos por IP em 15 minutos → bloqueia por 15 minutos.
export async function POST(req: NextRequest) {
  const dados = schema.safeParse(await lerJson(req));
  // Valida a senha ANTES de gastar o token (se estiver fraca, o link continua valendo).
  if (!dados.success) return NextResponse.json({ erro: primeiroErro(dados.error) }, { status: 400 });
  const { token, senha } = dados.data;

  const chaveIp = `redefinir:ip:${ipDaRequisicao(req)}`;

  try {
    const espera = await segundosBloqueado(chaveIp);
    if (espera > 0) return respostaBloqueada(espera);

    const usuarioId = await consumirToken(token, "redefinicao");
    if (!usuarioId) {
      const bloqueio = await registrarTentativa(chaveIp, REGRAS.redefinirIp);
      if (bloqueio > 0) return respostaBloqueada(bloqueio);
      return NextResponse.json({ erro: "Link inválido ou expirado. Peça um novo link." }, { status: 400 });
    }

    await prisma.usuario.update({ where: { id: usuarioId }, data: { senhaHash: await hashSenha(senha) } });
    // Quem recebeu o link no e-mail provou que ele é seu: já conta como e-mail confirmado.
    await prisma.usuario.updateMany({ where: { id: usuarioId, emailVerificadoEm: null }, data: { emailVerificadoEm: new Date() } });

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("Erro em redefinir-senha:", e);
    return NextResponse.json({ erro: "Não foi possível redefinir agora. Tente novamente." }, { status: 503 });
  }
}