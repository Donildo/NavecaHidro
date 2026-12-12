import "server-only";

import createClient from "openapi-fetch";
import { io } from "next/cache";
import { cookies } from "next/headers";

import { API_URL, PRICE_VIEW_COOKIE, TOKEN_COOKIE } from "@/lib/env";
import type { paths } from "./schema";

/**
 * Cliente para Server Components sem usuário (catálogo público).
 * Não lê cookies, então pode ser usado em conteúdo que vai para cache.
 */
export const publicApi = createClient<paths>({ baseUrl: API_URL });

/**
 * Cliente com o token do usuário logado. Lê cookies(), então o componente
 * que usa isto precisa estar dentro de <Suspense> (regra do cacheComponents).
 */
export async function userApi() {
  const jar = await cookies();
  const token = jar.get(TOKEN_COOKIE)?.value;
  const priceView = jar.get(PRICE_VIEW_COOKIE)?.value;
  // Com partialPrefetching, cookies() pode resolver já no prerender de prefetch; o fetch
  // sem cache que vem depois lê o relógio. io() marca o ponto a partir do qual tudo é
  // só da requisição real (senão o Next acusa "Date.now() while prerendering").
  await io();
  return createClient<paths>({
    baseUrl: API_URL,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      // quem vê preço CNPJ pode escolher ver o público; o backend nunca "promove" o preço
      ...(priceView === "publico" ? { "X-Price-View": "publico" } : {}),
    },
  });
}
