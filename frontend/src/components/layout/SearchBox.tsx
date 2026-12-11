"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, type KeyboardEvent, useEffect, useId, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { browserApi } from "@/lib/api/browser";
import type { SuggestItem } from "@/lib/api/types";

const PLACEHOLDER = 'Buscar por peça, SKU, fabricante, 1/2", 20A, R2...';
const INPUT_CLASS =
  "w-full rounded border border-outline-variant bg-surface-container-low py-gutter-sm pl-9 pr-3 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:bg-surface-container-lowest focus:outline-none focus:ring-1 focus:ring-primary";

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

/** Lê o ?q= atual. A key faz o campo recomeçar quando a URL muda (ex.: voltar no navegador). */
export function SearchBox() {
  const q = useSearchParams().get("q") ?? "";
  return <SearchCombobox key={q} initial={q} />;
}

function SearchCombobox({ initial }: { initial: string }) {
  const router = useRouter();
  const listId = useId();
  const [term, setTerm] = useState(initial);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const debounced = useDebounced(term.trim(), 250);
  const { data: suggestions = [] } = useQuery({
    queryKey: ["suggest", debounced],
    enabled: debounced.length >= 2,
    queryFn: async ({ signal }) => {
      const { data } = await browserApi.GET("/catalog/suggest", {
        params: { query: { q: debounced } },
        signal,
      });
      return data ?? [];
    },
  });

  const showList = open && term.trim().length >= 2 && suggestions.length > 0;

  function goToProduct(s: SuggestItem) {
    setOpen(false);
    router.push(`/produto/${s.slug}`);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (showList && active >= 0) return goToProduct(suggestions[active]);
    setOpen(false);
    const q = term.trim();
    router.push(q ? `/?q=${encodeURIComponent(q)}` : "/");
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!showList) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === "Escape") {
      setOpen(false);
      setActive(-1);
    }
  }

  return (
    <form role="search" onSubmit={submit} className="relative">
      <label htmlFor="catalog-search" className="sr-only">
        Buscar peças por nome, SKU, código do fabricante ou especificação
      </label>
      <div className="relative flex items-center">
        <Icon
          name="search"
          className="pointer-events-none absolute left-3 text-[18px] text-on-surface-variant"
        />
        <input
          id="catalog-search"
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          value={term}
          onChange={(e) => {
            setTerm(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          placeholder={PLACEHOLDER}
          className={INPUT_CLASS}
          autoComplete="off"
        />
      </div>

      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Sugestões"
          className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest py-1 shadow-lg"
        >
          {suggestions.map((s, i) => (
            <li
              key={s.slug}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // mousedown (e não click) para agir antes do blur fechar a lista
              onMouseDown={(e) => {
                e.preventDefault();
                goToProduct(s);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer flex-col px-gutter-md py-gutter-xs ${
                i === active ? "bg-surface-container" : ""
              }`}
            >
              <span className="font-body text-body-md text-on-surface">{s.name}</span>
              <span className="font-mono text-mono-sm text-on-surface-variant">
                {s.sku}
                {s.matched_code ? ` · código ${s.matched_code}` : ""}
              </span>
            </li>
          ))}
          <li
            role="option"
            aria-selected={false}
            onMouseDown={(e) => {
              e.preventDefault();
              setOpen(false);
              router.push(`/?q=${encodeURIComponent(term.trim())}`);
            }}
            className="cursor-pointer border-t border-outline-variant px-gutter-md py-gutter-xs font-label text-label-md text-primary hover:bg-surface-container"
          >
            Ver todos os resultados para “{term.trim()}”
          </li>
        </ul>
      )}
    </form>
  );
}

/** Versão estática mostrada enquanto o campo real carrega. */
export function SearchBoxFallback() {
  return (
    <div className="relative flex items-center">
      <Icon
        name="search"
        className="pointer-events-none absolute left-3 text-[18px] text-on-surface-variant"
      />
      <input disabled placeholder={PLACEHOLDER} className={INPUT_CLASS} aria-hidden />
    </div>
  );
}
