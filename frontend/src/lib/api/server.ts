import "server-only";

import createClient from "openapi-fetch";
import { cookies } from "next/headers";

import { API_URL, TOKEN_COOKIE } from "@/lib/env";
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
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  return createClient<paths>({
    baseUrl: API_URL,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}
