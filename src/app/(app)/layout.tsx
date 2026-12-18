// Destino: src/app/(app)/layout.tsx
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { obterUsuarioIdDaSessao } from "@/lib/auth/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/layout/AppShell";
import { StatusProvider } from "@/components/layout/StatusConexao";
import { FaixaStatusNotas } from "@/components/layout/FaixaStatusNotas";
import { VERSAO_TERMOS } from "@/lib/legal/termos";
import { FaixaEmail } from "@/components/layout/FaixaEmail";
import { ConsultaPendentes } from "@/components/layout/ConsultaPendentes";
import { C } from "@/lib/constants";

// src/app/(app)/layout.tsx

// Envolve todas as páginas internas. Verifica sessão E assinatura ativa
// antes de renderizar.
//  - Assinatura cancelada: só a tela "/assinatura" fica acessível (sem menu lateral),
//    onde a pessoa escolhe um plano e paga de novo. Os dados dela continuam salvos.
//  - Assinatura ativa: "/assinatura" não é usada (o gerenciamento fica em Perfil).
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const usuarioId = await obterUsuarioIdDaSessao({ ignorarAssinatura: true }); // o bloqueio é decidido logo abaixo
  if (!usuarioId) redirect("/login");

  // LGPD: quem ainda não aceitou a versão atual dos Termos e da Política (contas antigas e login com Google)
  // passa pela tela de aceite uma vez.
  const aceite = await prisma.usuario.findUnique({ where: { id: usuarioId }, select: { aceiteTermosEm: true, versaoTermos: true } });
  if (!aceite?.aceiteTermosEm || aceite.versaoTermos !== VERSAO_TERMOS) redirect("/aceitar-termos");

  const hdrs = await headers();
  const pathname = hdrs.get("x-pathname") ?? "";
  const naTelaDeAssinatura = pathname === "/assinatura";

  const assinatura = await prisma.assinatura.findUnique({ where: { usuarioId }, select: { status: true } });
  const ativa = assinatura?.status === "ativa";

  if (!ativa && !naTelaDeAssinatura) redirect("/assinatura");
  if (ativa && naTelaDeAssinatura) redirect("/perfil");

  // Sem assinatura ativa: tela cheia, sem o menu (não há para onde navegar).
  if (!ativa) {
    return <div style={{ height: "100dvh", overflowY: "auto", background: C.bg }}>{children}</div>;
  }

  return (
    <StatusProvider>
      <AppShell>
        <FaixaStatusNotas />
        <FaixaEmail />
        <ConsultaPendentes />
        {children}
      </AppShell>
    </StatusProvider>
  );
}