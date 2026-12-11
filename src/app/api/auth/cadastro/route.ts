// Destino: src/app/api/auth/cadastro/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashSenha, criarSessao } from "@/lib/auth";
import { PLANOS_ASSINATURA } from "@/lib/constants";
import { urlBase } from "@/lib/email/enviar";
import { enviarEmailVerificacao } from "@/lib/email/verificacao";
import { VERSAO_TERMOS } from "@/lib/termos";

function calcularProximaCobranca(plano: string): Date {
  const d = new Date();
  if (plano.endsWith("anual")) d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d;
}

export async function POST(req: NextRequest) {
  const { nome, email, senha, celular, cpfCnpj, cep, endereco, formaPagamento, plano, aceitouTermos } = await req.json();

  if (!nome?.trim() || !email?.trim() || !senha?.trim() || !celular?.trim()) {
    return NextResponse.json({ erro: "Preencha todos os campos da Etapa 1." }, { status: 400 });
  }
  if (!cpfCnpj?.trim() || !cep?.trim() || !endereco?.trim()) {
    return NextResponse.json({ erro: "Preencha CPF/CNPJ, CEP e endereço." }, { status: 400 });
  }
  if (aceitouTermos !== true) {
    return NextResponse.json({ erro: "Para criar a conta é preciso aceitar os Termos de Uso e a Política de Privacidade." }, { status: 400 });
  }
  const infoPlano = PLANOS_ASSINATURA.find((p) => p.v === plano);
  if (!infoPlano) {
    return NextResponse.json({ erro: "Plano inválido." }, { status: 400 });
  }

  const existente = await prisma.usuario.findUnique({ where: { email } });
  if (existente) {
    return NextResponse.json({ erro: "Já existe uma conta com esse e-mail." }, { status: 409 });
  }

  const senhaHash = await hashSenha(senha);

  const usuario = await prisma.$transaction(async (tx) => {
    const novoUsuario = await tx.usuario.create({
      data: { nome, email, celular, senhaHash, cpfCnpj, cep, endereco, formaPagamento, aceiteTermosEm: new Date(), versaoTermos: VERSAO_TERMOS },
    });

    // Agora Assinatura tem usuarioId — cada usuário tem a sua própria linha.
    await tx.assinatura.create({
      data: {
        usuarioId: novoUsuario.id,
        plano,
        valor: infoPlano.valor,
        proximaCobranca: calcularProximaCobranca(plano),
      },
    });

    return novoUsuario;
  });

  await criarSessao(usuario.id);

  // Envia o link de confirmação de e-mail. Se falhar, o cadastro continua: a faixa
  // "Confirme seu e-mail" dentro do app tem o botão de reenviar.
  await enviarEmailVerificacao(urlBase(req), usuario).catch((e) => console.error("Falha ao enviar verificação:", e));

  return NextResponse.json({ id: usuario.id, nome: usuario.nome, email: usuario.email });
}