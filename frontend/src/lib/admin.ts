import "server-only";

import { cache } from "react";

import { userApi } from "@/lib/api/server";

/** Indicadores do painel (menu lateral e topo da lista). Uma chamada por requisição. */
export const getAdminSummary = cache(async () => {
  const api = await userApi();
  const { data } = await api.GET("/admin/summary", { cache: "no-store" });
  return data ?? null;
});

export function pageNumber(raw: string | string[] | undefined): number {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export function firstParam(raw: string | string[] | undefined): string {
  return (Array.isArray(raw) ? raw[0] : raw) ?? "";
}
