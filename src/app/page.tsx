import { redirect } from "next/navigation";
import { obterUsuarioIdDaSessao } from "@/lib/auth/auth";

export default async function RootPage() {
  // ignorarAssinatura: quem cancelou também vai para /dashboard; o layout do app
  // é quem decide mandar para a tela de pagamento.
  const usuarioId = await obterUsuarioIdDaSessao({ ignorarAssinatura: true });
  redirect(usuarioId ? "/dashboard" : "/login");
}