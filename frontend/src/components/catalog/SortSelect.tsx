"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { type CatalogQuery, catalogHref, SORT_OPTIONS, type Sort } from "@/lib/catalog-query";

export function SortSelect({ query }: { query: CatalogQuery }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const options = (Object.keys(SORT_OPTIONS) as Sort[]).filter(
    // "Mais relevantes" só faz sentido quando há um termo buscado
    (s) => s !== "relevancia" || query.q,
  );

  return (
    <label className="flex items-center gap-gutter-xs">
      <span className="font-label text-label-md text-on-surface-variant">Ordenar:</span>
      <select
        value={query.sort}
        disabled={pending}
        onChange={(e) =>
          startTransition(() =>
            router.push(catalogHref(query, { sort: e.target.value as Sort }), { scroll: false }),
          )
        }
        className="rounded border border-outline-variant bg-surface-container-lowest px-gutter-sm py-1.5 font-label text-label-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
      >
        {options.map((s) => (
          <option key={s} value={s}>
            {SORT_OPTIONS[s]}
          </option>
        ))}
      </select>
    </label>
  );
}
