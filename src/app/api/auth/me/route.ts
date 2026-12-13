import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { obterUsuarioIdDaSessao } from "@/lib/auth/auth";
import { garantirAvisoDadosFiscais } from "@/lib/notificacoes/avisos";

// GET /api/auth/me
// Usado pelo AppProvider (client) para checar, ao carregar a página, se já
// existe uma sessão válida — e então decidir se mostra o app ou o login.
// ignorarAssinatura: quem cancelou continua "logado" (para chegar na tela de pagamento).
export async function GET() {
  const usuarioId = await obterUsuarioIdDaSessao({ ignorarAssinatura: true });
  if (!usuarioId) return NextResponse.json({ usuario: null }, { status: 401 });

  const bruto = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    select: { id: true, nome: true, email: true, celular: true, cpfCnpj: true, cep: true, endereco: true, formaPagamento: true, emailVerificadoEm: true },
  });
  if (!bruto) return NextResponse.json({ usuario: null }, { status: 401 });
  const { emailVerificadoEm, ...dados } = bruto;
  const usuario = { ...dados, emailVerificado: Boolean(emailVerificadoEm) };

  // Roda sempre que o app carrega (login, cadastro, recarregar). Garante o aviso
  // "Configure seus dados fiscais" para quem ainda não configurou; some ao salvar.
  await garantirAvisoDadosFiscais(usuarioId).catch(() => {});

  return NextResponse.json({ usuario });
}

// PATCH /api/auth/me — altera o nome do usuário logado. Body: { nome: string }
export async function PATCH(req: NextRequest) {
  const usuarioId = await obterUsuarioIdDaSessao();
  if (!usuarioId) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const { nome } = await req.json();
  const nomeLimpo = typeof nome === "string" ? nome.trim().replace(/\s+/g, " ") : "";
  if (nomeLimpo.length < 2) {
    return NextResponse.json({ erro: "O nome precisa ter pelo menos 2 caracteres." }, { status: 400 });
  }
  if (nomeLimpo.length > 60) {
    return NextResponse.json({ erro: "O nome pode ter no máximo 60 caracteres." }, { status: 400 });
  }

  const usuario = await prisma.usuario.update({
    where: { id: usuarioId },
    data: { nome: nomeLimpo },
    select: { id: true, nome: true, email: true, celular: true, cpfCnpj: true, cep: true, endereco: true, formaPagamento: true },
  });
  return NextResponse.json({ usuario });
}