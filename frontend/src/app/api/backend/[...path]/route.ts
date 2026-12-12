/**
 * Proxy "backend for frontend": /api/backend/<rota> -> FastAPI /<rota>.
 *
 * Por que existe: o JWT fica num cookie httpOnly que o JavaScript do navegador
 * não consegue ler. Aqui no servidor lemos o cookie e mandamos o header
 * Authorization para o FastAPI. De quebra, o navegador não precisa de CORS.
 */
import type { NextRequest } from "next/server";

import { API_URL, PRICE_VIEW_COOKIE, TOKEN_COOKIE } from "@/lib/env";

const FORWARD_REQUEST_HEADERS = ["accept", "content-type", "accept-language"];
const FORWARD_RESPONSE_HEADERS = [
  "content-type",
  "content-disposition",
  "cache-control",
];

function safeHost(url: string): string | null {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}

async function forward(
  request: NextRequest,
  ctx: RouteContext<"/api/backend/[...path]">,
) {
  const hasBody = !["GET", "HEAD"].includes(request.method);
  // Defesa contra CSRF: escrita só a partir da própria loja (além do cookie SameSite=Lax).
  // Compara só o host (atrás de um proxy HTTPS o protocolo visto aqui pode ser http).
  const origin = request.headers.get("origin");
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (hasBody && origin && host && safeHost(origin) !== host) {
    return Response.json({ detail: "Origem não permitida." }, { status: 403 });
  }

  const { path } = await ctx.params;
  const target = `${API_URL}/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`;

  const headers = new Headers();
  for (const name of FORWARD_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const token = request.cookies.get(TOKEN_COOKIE)?.value;
  if (token) headers.set("authorization", `Bearer ${token}`);
  if (request.cookies.get(PRICE_VIEW_COOKIE)?.value === "publico") {
    headers.set("x-price-view", "publico");
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: "manual",
      cache: "no-store",
      // necessário para enviar o corpo como stream (uploads de planilha)
      ...(hasBody ? { duplex: "half" } : {}),
    } as RequestInit);
  } catch {
    return Response.json(
      { detail: "Não foi possível falar com o servidor da API." },
      { status: 502 },
    );
  }

  const responseHeaders = new Headers();
  for (const name of FORWARD_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  // Redirecionamentos do backend (ex.: peça fora de linha -> substituto) continuam passando pelo proxy
  const location = upstream.headers.get("location");
  if (location) {
    const url = new URL(location, API_URL);
    responseHeaders.set("location", `/api/backend${url.pathname}${url.search}`);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
