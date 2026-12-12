import { type NextRequest, NextResponse } from "next/server";

import { TOKEN_COOKIE } from "@/lib/env";
import { isTokenExpired } from "@/lib/jwt";

/**
 * Roda antes de cada página:
 * - /admin sem login (ou com login vencido) vai para /login?next=...
 * - cookie de login vencido é apagado, para a loja não mostrar "logado" sem estar.
 * A checagem de papel (só administrador) é feita no layout do /admin, com o backend.
 */
export function proxy(request: NextRequest) {
  const token = request.cookies.get(TOKEN_COOKIE)?.value;
  const expired = token ? isTokenExpired(token) : false;
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/admin") && (!token || expired)) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", `${pathname}${search}`);
    const res = NextResponse.redirect(url);
    if (expired) res.cookies.delete(TOKEN_COOKIE);
    return res;
  }

  if (expired) {
    request.cookies.delete(TOKEN_COOKIE); // as páginas desta requisição já não veem o token
    const res = NextResponse.next({ request: { headers: request.headers } });
    res.cookies.delete(TOKEN_COOKIE);
    return res;
  }
  return NextResponse.next();
}

export const config = {
  // tudo menos arquivos estáticos
  matcher: [
    "/((?!_next/static|_next/image|icon.png|logo-naveca.png|favicon.ico).*)",
  ],
};
