// Destino: src/app/api/auth/cadastro/route.ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashSenha, criarSessao } from "@/lib/auth/auth";
import { PLANOS_ASSINATURA } from "@/lib/constants";
import { urlBase } from "@/lib/email/enviar";
import { enviarEmailVerificacao } from "@/lib/email/verificacao";
import { VERSAO_TERMOS } from "@/lib/legal/termos";
import { REGRAS, ipDaRequisicao, registrarTentativa, respostaBloqueada, segundosBloqueado } from "@/lib/auth/limite";
import { comDigitos, emailSchema, lerJson, primeiroErro, senhaNovaSchema, texto } from "@/lib/auth/validacao";

function calcularProximaCobranca(plano: string): Date {
  const d = new Date();
  if (plano.endsWith("anual")) d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d;
}

const OBRIGATORIO = "Preencha todos os campos obrigatórios.";
const schema = z.object({
  nome: texto(OBRIGATORIO).trim().min(2, "Informe seu nome completo.").max(120, "Nome muito longo."),
  email: emailSchema,
  senha: senhaNovaSchema,
  celular: comDigitos("Celular inválido: informe DDD e número.", [10, 11]),
  cpfCnpj: comDigitos("Informe um CPF (11 dígitos) ou CNPJ (14 dígitos).", [11, 14]),
  cep: comDigitos("CEP inválido: informe os 8 dígitos.", [8]),
  endereco: texto(OBRIGATORIO).trim().min(3, "Informe o endereço.").max(300, "Endereço muito longo."),
  formaPagamento: z.string().trim().max(30).nullish(),
  plano: texto("Plano inválido.").max(40, "Plano inválido."),
  aceitouTermos: z.literal(true, { errorMap: () => ({ message: "Para criar a conta é preciso aceitar os Termos de Uso e a Política de Privacidade." }) }),
});

// POST /api/auth/cadastro — limite: 10 cadastros por IP por hora.
export async function POST(req: NextRequest) {
  const chaveIp = `cadastro:ip:${ipDaRequisicao(req)}`;
  try {
    const espera = await segundosBloqueado(chaveIp);
    if (espera > 0) return respostaBloqueada(espera);
    await registrarTentativa(chaveIp, REGRAS.cadastroIp);
  } catch (e) {
    console.error("Erro no limite do cadastro:", e);
    return NextResponse.json({ erro: "Não foi possível criar a conta agora. Tente novamente." }, { status: 503 });
  }

  const dados = schema.safeParse(await lerJson(req));
  if (!dados.success) return NextResponse.json({ erro: primeiroErro(dados.error) }, { status: 400 });
  const { nome, email, senha, celular, cpfCnpj, cep, endereco, formaPagamento, plano } = dados.data;

  const infoPlano = PLANOS_ASSINATURA.find((p) => p.v === plano);
  if (!infoPlano) {
    return NextResponse.json({ erro: "Plano inválido." }, { status: 400 });
  }

  try {
    const existente = await prisma.usuario.findFirst({ where: { email: { equals: email, mode: "insensitive" } }, select: { id: true } });
    if (existente) {
      return NextResponse.json({ erro: "Já existe uma conta com esse e-mail." }, { status: 409 });
    }

    const senhaHash = await hashSenha(senha);

    const usuario = await prisma.$transaction(async (tx) => {
      const novoUsuario = await tx.usuario.create({
        data: { nome, email, celular, senhaHash, cpfCnpj, cep, endereco, formaPagamento: formaPagamento || null, aceiteTermosEm: new Date(), versaoTermos: VERSAO_TERMOS },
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
  } catch (e) {
    // Dois cadastros simultâneos com o mesmo e-mail: o banco recusa o segundo.
    if (typeof e === "object" && e !== null && (e as { code?: string }).code === "P2002") {
      return NextResponse.json({ erro: "Já existe uma conta com esse e-mail." }, { status: 409 });
    }
    console.error("Erro no cadastro:", e);
    return NextResponse.json({ erro: "Não foi possível criar a conta agora. Tente novamente." }, { status: 503 });
  }
}