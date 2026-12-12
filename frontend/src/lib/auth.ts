import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";

import { userApi } from "@/lib/api/server";
import type { UserOut } from "@/lib/api/types";
import { PRICE_VIEW_COOKIE, TOKEN_COOKIE } from "@/lib/env";

export type PriceView = "publico" | "cnpj";

export type Session = {
  user: UserOut;
  /** Pode ver o preço CNPJ (revenda aprovada, vendedor ou administrador). */
  canSeeCnpj: boolean;
  /** O que está escolhido no seletor de preço. */
  priceView: PriceView;
};

export const ROLE_LABEL: Record<string, string> = {
  admin: "Administrador",
  seller: "Vendedor",
  customer: "Cliente",
};

export function profileLabel(user: UserOut): string {
  if (user.role === "customer" && user.price_tier === "cnpj")
    return "Revenda CNPJ";
  return ROLE_LABEL[user.role] ?? user.role;
}

/**
 * Usuário logado, confirmado pelo backend (GET /auth/me), ou null.
 * Lê cookies: use dentro de <Suspense>. cache() evita repetir a chamada na mesma requisição.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const jar = await cookies();
  if (!jar.get(TOKEN_COOKIE)?.value) return null;
  const api = await userApi();
  const { data } = await api.GET("/auth/me", { cache: "no-store" });
  if (!data) return null; // token vencido ou inválido: vale como visitante
  const canSeeCnpj = data.role !== "customer" || data.price_tier === "cnpj";
  const priceView: PriceView =
    canSeeCnpj && jar.get(PRICE_VIEW_COOKIE)?.value !== "publico"
      ? "cnpj"
      : "publico";
  return { user: data, canSeeCnpj, priceView };
});
