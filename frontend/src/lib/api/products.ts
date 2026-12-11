import "server-only";

import { cacheLife } from "next/cache";

import { publicApi, userApi } from "./server";
import type { ProductDetail } from "./types";

export type ProductResult =
  | { kind: "ok"; product: ProductDetail }
  | { kind: "moved"; slug: string } // fora de linha: o backend aponta o substituto
  | { kind: "not_found" }
  | { kind: "error" };

/** Ficha com o preço do perfil de quem está vendo (lê o cookie: use dentro de <Suspense>). */
export async function getProductForViewer(
  slug: string,
): Promise<ProductResult> {
  const api = await userApi();
  const { data, response } = await api.GET("/catalog/products/{slug}", {
    params: { path: { slug } },
    cache: "no-store",
    redirect: "manual",
  });
  if (data) return { kind: "ok", product: data };
  if (response.status === 301 || response.status === 308) {
    const target = response.headers.get("location")?.split("/").pop();
    return target
      ? { kind: "moved", slug: decodeURIComponent(target) }
      : { kind: "error" };
  }
  if (response.status === 404) return { kind: "not_found" };
  return { kind: "error" };
}

/**
 * Nome e categoria da peça para o título da aba e a descrição (SEO).
 * Sem preço e sem cookie, então pode ficar em cache por alguns minutos.
 */
export async function getProductMeta(slug: string) {
  "use cache";
  cacheLife("minutes");
  const { data } = await publicApi.GET("/catalog/products/{slug}", {
    params: { path: { slug } },
  });
  if (!data) return null;
  return {
    name: data.name,
    brand: data.brand,
    category: data.category.name,
    department: data.category.department.name,
    note: data.technical_note,
  };
}
