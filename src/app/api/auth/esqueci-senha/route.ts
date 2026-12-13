// Destino: src/app/api/auth/esqueci-senha/route.ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { criarToken } from "@/lib/email/tokens";
import { enviarEmail, modeloEmail, logLinkDev, urlBase } from "@/lib/email/enviar";
import { REGRAS, ipDaRequisicao, registrarTentativa, respostaBloqueada, segundosBloqueado } from "@/lib/auth/limite";
import { emailSchema, lerJson, primeiroErro } from "@/lib/auth/validacao";

// POST /api/auth/esqueci-senha   Body: { email }
// A resposta é SEMPRE a mesma, exista a conta ou não — assim ninguém descobre quem tem cadastro.
// Limites: 10 pedidos por IP por hora e 3 por e-mail por hora (passou disso, responde igual mas não envia).
const RESPOSTA = { ok: true, mensagem: "Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha. Ele vale por 1 hora." };

const schema = z.object({ email: emailSchema });

export async function POST(req: NextRequest) {
  const dados = schema.safeParse(await lerJson(req));
  if (!dados.success) return NextResponse.json({ erro: primeiroErro(dados.error) }, { status: 400 });
  const email = dados.data.email;

  try {
    const chaveIp = `esqueci:ip:${ipDaRequisicao(req)}`;
    const esperaIp = await segundosBloqueado(chaveIp);
    if (esperaIp > 0) return respostaBloqueada(esperaIp);
    await registrarTentativa(chaveIp, REGRAS.esqueciIp);

    // Limite por e-mail: quem for atacado não recebe uma enxurrada de e-mails, e o atacante não percebe diferença.
    const chaveEmail = `esqueci:email:${email}`;
    if ((await segundosBloqueado(chaveEmail)) > 0) return NextResponse.json(RESPOSTA);
    await registrarTentativa(chaveEmail, REGRAS.esqueciEmail);

    const usuario = await prisma.usuario.findFirst({ where: { email: { equals: email, mode: "insensitive" } }, select: { id: true, nome: true, email: true } });
    if (usuario) {
      const token = await criarToken(usuario.id, "redefinicao");
      if (token) {
        const link = `${urlBase(req)}/redefinir-senha?token=${token}`;
        logLinkDev(`Redefinir senha de ${usuario.email}`, link);
        await enviarEmail({
          para: usuario.email,
          assunto: "Redefinir sua senha do Zênite",
          html: modeloEmail({
            titulo: "Redefinir senha",
            paragrafos: ["Recebemos um pedido para criar uma nova senha para a sua conta.", "O link vale por 1 hora e só pode ser usado uma vez."],
            botao: "Criar nova senha",
            link,
            rodape: "Se não foi você, ignore este e-mail: sua senha continua a mesma.",
          }),
          texto: `Para criar uma nova senha no Zênite acesse: ${link} (vale por 1 hora). Se não foi você, ignore.`,
        });
      }
    }
  } catch (e) {
    console.error("Erro em esqueci-senha:", e);
    return NextResponse.json({ erro: "Não foi possível processar agora. Tente novamente em instantes." }, { status: 503 });
  }

  return NextResponse.json(RESPOSTA);
}