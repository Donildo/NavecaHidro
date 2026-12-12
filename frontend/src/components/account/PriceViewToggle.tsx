"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";

import { setPriceView } from "@/lib/auth-actions";
import { Icon } from "@/components/ui/Icon";

type View = "publico" | "cnpj";
const OPTIONS: { value: View; label: string }[] = [
  { value: "publico", label: "Público" },
  { value: "cnpj", label: "CNPJ" },
];

/** Seletor de preço para quem tem direito ao CNPJ (ex.: vendedor mostrando o preço de balcão). */
export function PriceViewToggle({ view }: { view: View }) {
  const [optimistic, setOptimistic] = useOptimistic(view);
  const [pending, start] = useTransition();
  const router = useRouter();
  const qc = useQueryClient();

  function choose(v: View) {
    if (v === optimistic) return;
    start(async () => {
      setOptimistic(v);
      await setPriceView(v);
      router.refresh();
      await qc.invalidateQueries();
    });
  }

  return (
    <div
      role="radiogroup"
      aria-label="Preço exibido"
      aria-busy={pending}
      className="inline-flex h-10 items-center gap-1 rounded border border-outline-variant bg-surface-container-low pl-gutter-xs pr-0.5"
    >
      <Icon name="badge" className="text-[16px] text-primary" />
      <span className="sr-only">Preço exibido:</span>
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={optimistic === o.value}
          onClick={() => choose(o.value)}
          className={`rounded-sm px-gutter-sm py-1 font-label text-label-md transition-colors duration-state-change ${
            optimistic === o.value
              ? "bg-primary text-on-primary"
              : "text-on-surface-variant hover:bg-surface-container"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
