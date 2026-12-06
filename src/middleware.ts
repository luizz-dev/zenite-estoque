import { NextRequest, NextResponse } from "next/server";

function isRotaPublica(pathname: string) {
  return pathname === "/login" || pathname === "/cadastro" || pathname.startsWith("/cadastro/");
}

export function middleware(req: NextRequest) {
  const temSessao = req.cookies.has("zenite_session");
  const { pathname } = req.nextUrl;
  const publica = isRotaPublica(pathname);

  if (!temSessao && !publica && pathname !== "/") {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  if (temSessao && publica) {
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