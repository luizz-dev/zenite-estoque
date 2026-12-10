// Destino: src/app/api/auth/esqueci-senha/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { criarToken } from "@/lib/email/tokens";
import { enviarEmail, modeloEmail, logLinkDev, urlBase } from "@/lib/email/enviar";

// POST /api/auth/esqueci-senha   Body: { email }
// A resposta é SEMPRE a mesma, exista a conta ou não — assim ninguém descobre quem tem cadastro.
const RESPOSTA = { ok: true, mensagem: "Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha. Ele vale por 1 hora." };

export async function POST(req: NextRequest) {
  let email = "";
  try {
    const corpo = await req.json();
    email = typeof corpo.email === "string" ? corpo.email.trim() : "";
  } catch {
    return NextResponse.json({ erro: "Requisição inválida." }, { status: 400 });
  }
  if (!email || email.length > 200 || !email.includes("@")) {
    return NextResponse.json({ erro: "Informe um e-mail válido." }, { status: 400 });
  }

  try {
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