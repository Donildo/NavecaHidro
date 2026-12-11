import Link from "next/link";

import { Icon } from "@/components/ui/Icon";
import type { FiltersOut } from "@/lib/api/types";
import { type CatalogQuery, catalogHref, toggleAttr } from "@/lib/catalog-query";

/** Chips com o que está filtrado; cada um tem um "x" que remove só aquele filtro. */
type Props = { query: CatalogQuery; filters: FiltersOut; categoryName?: string };

export function ActiveFilters({ query, filters, categoryName }: Props) {
  const chips: { label: string; href: string }[] = [];

  if (query.q) chips.push({ label: `“${query.q}”`, href: catalogHref(query, { q: "" }) });
  if (query.department) {
    const name = filters.departments.find((d) => d.slug === query.department)?.name;
    chips.push({
      label: name ?? query.department,
      href: catalogHref(query, { department: "", category: "", attrs: {} }),
    });
  }
  if (query.category) {
    chips.push({
      label: categoryName ?? query.category.replaceAll("-", " "),
      href: catalogHref(query, { category: "" }),
    });
  }
  for (const [key, values] of Object.entries(query.attrs)) {
    const label = filters.attributes.find((g) => g.key === key)?.label ?? key;
    for (const v of values) {
      chips.push({ label: `${label}: ${v}`, href: catalogHref(toggleAttr(query, key, v)) });
    }
  }
  if (query.inStock) {
    chips.push({ label: "Pronta entrega", href: catalogHref(query, { inStock: false }) });
  }

  if (!chips.length) return null;

  return (
    <ul className="flex flex-wrap gap-gutter-xs" aria-label="Filtros ativos">
      {chips.map((c) => (
        <li key={c.label}>
          <Link
            href={c.href}
            scroll={false}
            className="inline-flex items-center gap-gutter-xs rounded-full border border-outline-variant bg-surface-container-low py-0.5 pl-gutter-sm pr-1 font-label text-label-sm text-on-surface hover:bg-surface-container"
          >
            {c.label}
            <Icon name="close" className="text-[14px]" label={`Remover filtro ${c.label}`} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
