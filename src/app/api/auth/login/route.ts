// Destino: src/app/api/auth/login/route.ts
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { verificarSenha, criarSessao } from "@/lib/auth/auth";
import { REGRAS, ipDaRequisicao, limparTentativas, registrarTentativa, respostaBloqueada, segundosBloqueado } from "@/lib/auth/limite";
import { emailSchema, lerJson, primeiroErro, texto } from "@/lib/auth/validacao";

const schema = z.object({
  email: emailSchema,
  senha: texto("Informe e-mail e senha.").min(1, "Informe e-mail e senha.").max(200, "E-mail ou senha incorretos."),
});

// Hash "falso" para gastar o mesmo tempo quando o e-mail não existe (evita descobrir contas pelo tempo de resposta).
let hashFalso: string | null = null;
const obterHashFalso = () => (hashFalso ??= bcrypt.hashSync("zenite-senha-inexistente", 10));

// POST /api/auth/login
// Body: { email, senha }
// Bloqueio: 5 erros seguidos no mesmo e-mail (ou 20 no mesmo IP) → 15 minutos.
export async function POST(req: NextRequest) {
  const corpo = await lerJson(req);
  const dados = schema.safeParse(corpo);
  if (!dados.success) return NextResponse.json({ erro: primeiroErro(dados.error) }, { status: 400 });
  const { email, senha } = dados.data;

  const chaveEmail = `login:email:${email}`;
  const chaveIp = `login:ip:${ipDaRequisicao(req)}`;

  try {
    const espera = Math.max(await segundosBloqueado(chaveEmail), await segundosBloqueado(chaveIp));
    if (espera > 0) return respostaBloqueada(espera);

    const usuario = await prisma.usuario.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
    const senhaCerta = await verificarSenha(senha, usuario?.senhaHash ?? obterHashFalso());

    if (!usuario || !usuario.senhaHash || !senhaCerta) {
      const bloqueio = Math.max(await registrarTentativa(chaveEmail, REGRAS.loginEmail), await registrarTentativa(chaveIp, REGRAS.loginIp));
      if (bloqueio > 0) return respostaBloqueada(bloqueio);
      return NextResponse.json({ erro: "E-mail ou senha incorretos." }, { status: 401 });
    }

    await limparTentativas(chaveEmail);
    await criarSessao(usuario.id);
    return NextResponse.json({ id: usuario.id, nome: usuario.nome, email: usuario.email });
  } catch (erro) {
    console.error("Erro no login:", erro);
    return NextResponse.json(
      { erro: "Banco de dados indisponível. Confira DATABASE_URL e reinicie o servidor." },
      { status: 503 }
    );
  }
}