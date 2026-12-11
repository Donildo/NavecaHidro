import Link from "next/link";

import { Icon } from "@/components/ui/Icon";
import { type CatalogQuery, catalogHref, PAGE_SIZE } from "@/lib/catalog-query";

/** Números exibidos: primeira, última e vizinhas da atual, com "…" nos saltos. */
function pageList(current: number, last: number): (number | "…")[] {
  const pages = new Set([1, last, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= last).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

const base =
  "inline-flex h-9 min-w-9 items-center justify-center rounded border px-gutter-sm font-label text-label-md tabular-nums";

export function Pagination({ query, total }: { query: CatalogQuery; total: number }) {
  const last = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (last === 1) return null;
  const current = Math.min(query.page, last);
  const href = (page: number) => catalogHref(query, { page });

  return (
    <nav aria-label="Paginação" className="flex flex-wrap items-center justify-center gap-gutter-xs">
      {current > 1 && (
        <Link href={href(current - 1)} className={`${base} border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low`}>
          <Icon name="chevron_left" className="text-[18px]" />
          Anterior
        </Link>
      )}
      {pageList(current, last).map((p, i) =>
        p === "…" ? (
          <span key={`gap-${i}`} className="px-1 text-on-surface-variant">
            …
          </span>
        ) : (
          <Link
            key={p}
            href={href(p)}
            aria-current={p === current ? "page" : undefined}
            className={`${base} ${
              p === current
                ? "border-primary bg-primary text-on-primary"
                : "border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low"
            }`}
          >
            {p}
          </Link>
        ),
      )}
      {current < last && (
        <Link href={href(current + 1)} className={`${base} border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low`}>
          Próxima
          <Icon name="chevron_right" className="text-[18px]" />
        </Link>
      )}
    </nav>
  );
}
