"use client";

import { useState } from "react";

import { Icon } from "@/components/ui/Icon";
import {
  type CompareItem,
  MAX_COMPARE,
  useCompare,
} from "@/lib/stores/compare";

type Props = { item: CompareItem; variant?: "checkbox" | "button" };

/** "Comparar" do card (caixinha) e da ficha (botão). Limite de MAX_COMPARE peças. */
export function CompareToggle({ item, variant = "checkbox" }: Props) {
  const selected = useCompare((s) => s.items.some((i) => i.id === item.id));
  const full = useCompare((s) => s.items.length >= MAX_COMPARE);
  const toggle = useCompare((s) => s.toggle);
  const [warn, setWarn] = useState(false);
  const blocked = full && !selected;

  function onToggle() {
    const ok = toggle(item);
    setWarn(!ok);
  }

  const hint = blocked
    ? `Máximo de ${MAX_COMPARE} peças no comparador`
    : undefined;

  if (variant === "button") {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={selected}
        title={hint}
        className={`inline-flex h-10 items-center gap-gutter-xs rounded border px-gutter-md font-label text-label-lg transition-colors duration-state-change ${
          selected
            ? "border-primary bg-primary-container text-on-primary-container"
            : "border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low"
        }`}
      >
        <Icon
          name={selected ? "check" : "compare_arrows"}
          className="text-[18px]"
        />
        {selected ? "No comparador" : "Comparar"}
        {warn && blocked && <span className="sr-only">{hint}</span>}
      </button>
    );
  }

  return (
    <label
      className="flex cursor-pointer items-center gap-gutter-xs"
      title={hint}
    >
      <input
        type="checkbox"
        checked={selected}
        onChange={onToggle}
        aria-describedby={warn && blocked ? `cmp-warn-${item.id}` : undefined}
        className="h-4 w-4 rounded-sm accent-primary"
      />
      <span className="font-label text-label-sm text-on-surface-variant">
        Comparar
      </span>
      {warn && blocked && (
        <span
          id={`cmp-warn-${item.id}`}
          role="status"
          className="font-label text-label-sm text-error"
        >
          máx. {MAX_COMPARE}
        </span>
      )}
    </label>
  );
}
