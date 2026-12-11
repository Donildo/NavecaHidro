"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { browserApi } from "@/lib/api/browser";
import type { ProductDetail } from "@/lib/api/types";
import { compareHref, MAX_COMPARE, useCompare } from "@/lib/stores/compare";

import { CompareTable } from "./CompareTable";

/** Na ficha: esta peça ao lado das que o cliente marcou para comparar. */
export function CompareSection({ current }: { current: ProductDetail }) {
  const items = useCompare((s) => s.items);
  const others = items
    .filter((i) => i.id !== current.id)
    .slice(0, MAX_COMPARE - 1);
  const ids = others.map((i) => i.id);

  const { data, isPending, isError } = useQuery({
    queryKey: ["compare", ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      const { data, error } = await browserApi.GET("/catalog/compare", {
        params: { query: { ids: ids.join(",") } },
      });
      if (error) throw new Error("compare");
      return data;
    },
  });

  return (
    <section
      aria-labelledby="compare-title"
      className="flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
        <h2
          id="compare-title"
          className="font-headline text-headline-md text-on-surface"
        >
          Comparar com outras peças
        </h2>
        {ids.length > 0 && (
          <Link
            href={compareHref([current.id, ...ids])}
            className="font-label text-label-lg text-primary hover:underline"
          >
            Abrir comparação completa
          </Link>
        )}
      </div>

      {ids.length === 0 ? (
        <p className="rounded-lg border border-dashed border-outline-variant p-gutter-lg font-body text-body-md text-on-surface-variant">
          Marque <strong className="text-on-surface">Comparar</strong> em outras
          peças do catálogo (até {MAX_COMPARE}) para ver diâmetro, pressão,
          preço e estoque lado a lado com esta.
        </p>
      ) : isError ? (
        <p role="alert" className="font-body text-body-md text-error">
          Não foi possível carregar a comparação. Tente recarregar a página.
        </p>
      ) : isPending ? (
        <div
          className="h-48 animate-pulse rounded-lg bg-surface-container-low"
          aria-label="Carregando comparação"
        />
      ) : (
        <CompareTable
          products={[current, ...data.filter((p) => p.id !== current.id)]}
          pinnedId={current.id}
        />
      )}
    </section>
  );
}
