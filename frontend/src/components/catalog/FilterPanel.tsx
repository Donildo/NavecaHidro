"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Icon } from "@/components/ui/Icon";
import type { FilterGroup, FiltersOut } from "@/lib/api/types";
import { type CatalogQuery, catalogHref, EMPTY_QUERY, toggleAttr } from "@/lib/catalog-query";

const VISIBLE_VALUES = 6;

const chip = (active: boolean) =>
  `rounded border px-gutter-sm py-1.5 text-center font-label text-label-sm transition-colors duration-state-change ${
    active
      ? "border-primary bg-primary text-on-primary"
      : "border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container"
  }`;

type Props = { filters: FiltersOut; query: CatalogQuery };

export function FilterPanel({ filters, query }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [openOnMobile, setOpenOnMobile] = useState(false);

  const go = (href: string) =>
    startTransition(() => router.push(href, { scroll: false }));

  const total = filters.departments.reduce((n, d) => n + d.count, 0);
  const activeCount =
    Object.values(query.attrs).reduce((n, v) => n + v.length, 0) +
    (query.department ? 1 : 0) +
    (query.inStock ? 1 : 0);

  return (
    <section
      aria-label="Filtros técnicos"
      aria-busy={pending}
      className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md"
    >
      <div className="flex items-center justify-between gap-gutter-sm border-b border-outline-variant pb-gutter-sm">
        <h2 className="flex items-center gap-gutter-xs font-headline text-title-md text-on-surface">
          Filtros Técnicos
          {pending && (
            <Icon name="progress_activity" className="animate-spin text-[16px] text-primary" />
          )}
        </h2>
        <div className="flex items-center gap-gutter-sm">
          {activeCount > 0 && (
            <Link
              href={catalogHref(EMPTY_QUERY, { q: query.q })}
              scroll={false}
              className="font-label text-label-md text-primary hover:underline"
            >
              Limpar
            </Link>
          )}
          <button
            type="button"
            className="inline-flex items-center gap-gutter-xs font-label text-label-md text-primary lg:hidden"
            aria-expanded={openOnMobile}
            aria-controls="filtros-conteudo"
            onClick={() => setOpenOnMobile((v) => !v)}
          >
            <Icon name={openOnMobile ? "expand_less" : "tune"} className="text-[18px]" />
            {openOnMobile ? "Fechar" : `Filtrar${activeCount ? ` (${activeCount})` : ""}`}
          </button>
        </div>
      </div>

      <div
        id="filtros-conteudo"
        className={`${openOnMobile ? "flex" : "hidden"} flex-col gap-gutter-md lg:flex`}
      >
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface">Departamento</span>
          <div className="grid grid-cols-3 gap-gutter-xs">
            <Link
              href={catalogHref(query, { department: "", category: "", attrs: {} })}
              scroll={false}
              className={chip(!query.department)}
              aria-current={!query.department ? "true" : undefined}
            >
              Todos
            </Link>
            {filters.departments.map((d) => (
              <Link
                key={d.slug}
                href={catalogHref(query, { department: d.slug, category: "", attrs: {} })}
                scroll={false}
                className={chip(query.department === d.slug)}
                aria-current={query.department === d.slug ? "true" : undefined}
                title={`${d.count} ${d.count === 1 ? "peça" : "peças"}`}
              >
                {d.name}
              </Link>
            ))}
          </div>
          <span className="font-body text-body-sm text-on-surface-variant">
            {total} {total === 1 ? "peça" : "peças"} no catálogo
          </span>
        </div>

        {filters.attributes.map((group) => (
          <AttributeGroup
            key={`${group.department}-${group.key}`}
            group={group}
            selected={query.attrs[group.key] ?? []}
            showDepartment={!query.department}
            onToggle={(value) => go(catalogHref(toggleAttr(query, group.key, value)))}
          />
        ))}

        <label className="flex cursor-pointer items-center gap-gutter-sm border-t border-outline-variant pt-gutter-sm">
          <input
            type="checkbox"
            checked={query.inStock}
            onChange={() => go(catalogHref(query, { inStock: !query.inStock }))}
            className="h-4 w-4 rounded-sm accent-primary"
          />
          <span className="font-label text-label-md text-on-surface">Somente pronta entrega</span>
        </label>
      </div>
    </section>
  );
}

type GroupProps = {
  group: FilterGroup;
  selected: string[];
  showDepartment: boolean;
  onToggle: (value: string) => void;
};

function AttributeGroup({ group, selected, showDepartment, onToggle }: GroupProps) {
  const [expanded, setExpanded] = useState(false);
  // Valores marcados aparecem sempre, mesmo que fiquem além do limite.
  const values = expanded
    ? group.values
    : group.values.filter((v, i) => i < VISIBLE_VALUES || selected.includes(v.value));
  const hidden = group.values.length - values.length;
  const deptLabel = group.department === "eletrica" ? "Elétrica" : "Hidráulica";

  return (
    <fieldset className="flex flex-col gap-gutter-xs border-t border-outline-variant pt-gutter-xs">
      <legend
        className={`float-left mb-gutter-xs w-full pt-gutter-xs font-label text-label-md ${
          group.department === "eletrica" ? "text-secondary" : "text-primary"
        }`}
      >
        {showDepartment ? `${deptLabel} · ` : ""}
        {group.label}
        {group.unit ? <span className="text-on-surface-variant"> ({group.unit})</span> : null}
      </legend>
      {values.map((v) => (
        <label key={v.value} className="flex cursor-pointer items-center gap-gutter-sm">
          <input
            type="checkbox"
            checked={selected.includes(v.value)}
            onChange={() => onToggle(v.value)}
            className="h-4 w-4 shrink-0 rounded-sm accent-primary"
          />
          <span className="flex-1 font-body text-body-sm text-on-surface">{v.value}</span>
          <span className="font-mono text-mono-sm tabular-nums text-on-surface-variant">
            {v.count}
          </span>
        </label>
      ))}
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="self-start font-label text-label-sm text-primary hover:underline"
        >
          Ver mais {hidden}
        </button>
      )}
    </fieldset>
  );
}
