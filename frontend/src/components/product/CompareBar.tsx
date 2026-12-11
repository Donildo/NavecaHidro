"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Icon } from "@/components/ui/Icon";
import { compareHref, MAX_COMPARE, useCompare } from "@/lib/stores/compare";

/** Barra fixa no rodapé com as peças marcadas para comparar. */
export function CompareBar() {
  const items = useCompare((s) => s.items);
  const remove = useCompare((s) => s.remove);
  const clear = useCompare((s) => s.clear);
  const pathname = usePathname();

  if (!items.length || pathname === "/comparar") return null;

  return (
    <>
      {/* Reserva o espaço da barra para ela não cobrir o rodapé. */}
      <div aria-hidden="true" className="h-24 sm:h-16" />
      <aside
        aria-label="Peças para comparar"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-outline-variant bg-surface-container-lowest/95 px-gutter-lg py-gutter-sm shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur"
      >
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-gutter-sm">
          <span className="flex items-center gap-gutter-xs font-label text-label-lg text-on-surface">
            <Icon name="compare_arrows" className="text-[18px] text-primary" />
            Comparar ({items.length}/{MAX_COMPARE})
          </span>
          <ul className="flex flex-1 flex-wrap gap-gutter-xs">
            {items.map((i) => (
              <li
                key={i.id}
                className="inline-flex max-w-[220px] items-center gap-1 rounded-full border border-outline-variant bg-surface-container-low py-0.5 pl-gutter-sm pr-1 font-label text-label-sm"
              >
                <span className="truncate">{i.name}</span>
                <button
                  type="button"
                  onClick={() => remove(i.id)}
                  className="rounded-full hover:bg-surface-container"
                >
                  <Icon
                    name="close"
                    className="text-[14px]"
                    label={`Remover ${i.name} do comparador`}
                  />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={clear}
            className="font-label text-label-md text-on-surface-variant hover:text-on-surface hover:underline"
          >
            Limpar
          </button>
          {items.length >= 2 ? (
            <Link
              href={compareHref(items.map((i) => i.id))}
              className="inline-flex h-10 items-center gap-gutter-xs rounded bg-primary px-gutter-md font-label text-label-lg text-on-primary hover:opacity-90"
            >
              Comparar lado a lado
              <Icon name="arrow_forward" className="text-[18px]" />
            </Link>
          ) : (
            <span className="font-body text-body-sm text-on-surface-variant">
              Marque mais uma peça para comparar
            </span>
          )}
        </div>
      </aside>
    </>
  );
}
