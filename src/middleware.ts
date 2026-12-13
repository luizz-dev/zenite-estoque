import { NextRequest, NextResponse } from "next/server";
import { verificarSessao } from "@/lib/auth/sessao-token";

function isRotaPublica(pathname: string) {
  return pathname === "/login" || pathname === "/cadastro" || pathname.startsWith("/cadastro/");
}

// Páginas de e-mail (esqueci/redefinir senha, confirmar e-mail) e páginas legais (termos, privacidade):
// abrem COM ou SEM login, porque o link do e-mail pode ser aberto em qualquer navegador.
function isRotaLivre(pathname: string) {
  return (
    pathname === "/esqueci-senha" || pathname === "/redefinir-senha" || pathname === "/verificar-email" ||
    pathname === "/termos" || pathname === "/privacidade"
  );
}

export async function middleware(req: NextRequest) {
  // Confere a ASSINATURA do cookie (não basta ele existir): cookie forjado, antigo ou
  // expirado conta como "sem sessão". Isso também evita laço de redirecionamento
  // entre /login e /dashboard quando o cookie é inválido.
  const temSessao = (await verificarSessao(req.cookies.get("zenite_session")?.value)) !== null;
  const { pathname } = req.nextUrl;
  const livre = isRotaLivre(pathname);
  const publica = isRotaPublica(pathname);

  if (!temSessao && !publica && !livre && pathname !== "/") {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  if (temSessao && publica && !livre) {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  // Repassa o caminho atual para o (app)/layout.tsx, que precisa saber no servidor
  // se a rota é a "/assinatura" (a única acessível com a assinatura cancelada).
  // IMPORTANTE: o header precisa ir na REQUISIÇÃO. Colocar só na resposta (como era
  // antes) não chega no layout, que então lia o caminho vazio.
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-pathname", pathname);
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};