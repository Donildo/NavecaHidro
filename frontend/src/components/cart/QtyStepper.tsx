"use client";

import { useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { formatQty } from "@/lib/format";
import { clampQty, type QtyRules } from "@/lib/quantity";

type Props = {
  value: number;
  rules: QtyRules;
  onChange: (qty: number) => void;
  /** Nome da peça, para os rótulos dos botões no leitor de tela. */
  name: string;
  unit: string;
  disabled?: boolean;
  size?: "sm" | "md";
};

/** − [qtd] +  com digitação livre (confirma ao sair do campo ou com Enter). */
export function QtyStepper({
  value,
  rules,
  onChange,
  name,
  unit,
  disabled,
  size = "md",
}: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const h = size === "sm" ? "h-8" : "h-9";

  function commit(text: string) {
    setDraft(null);
    const n = Number(text.replace(",", "."));
    if (text.trim() === "" || !Number.isFinite(n)) return;
    const next = clampQty(n, rules);
    if (next !== value) onChange(next);
  }

  const btn = `${h} w-8 shrink-0 inline-flex items-center justify-center rounded border border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-40`;

  return (
    <div
      className="flex items-center gap-1"
      role="group"
      aria-label={`Quantidade de ${name}`}
    >
      <button
        type="button"
        className={btn}
        disabled={disabled || value <= rules.min}
        onClick={() => onChange(clampQty(value - rules.step, rules))}
      >
        <Icon
          name="remove"
          className="text-[16px]"
          label={`Diminuir ${name}`}
        />
      </button>
      <input
        type="text"
        inputMode={rules.decimals ? "decimal" : "numeric"}
        disabled={disabled}
        value={draft ?? formatQty(value)}
        onFocus={(e) => {
          setDraft(formatQty(value));
          e.currentTarget.select();
        }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            setDraft(null);
            e.currentTarget.blur();
          }
        }}
        aria-label={`Quantidade de ${name} em ${unit}`}
        className={`${h} w-14 rounded border border-outline-variant bg-surface-container-lowest text-center font-mono text-mono-md tabular-nums text-on-surface focus:border-primary focus:outline-none disabled:opacity-60`}
      />
      <button
        type="button"
        className={btn}
        disabled={disabled}
        onClick={() => onChange(clampQty(value + rules.step, rules))}
      >
        <Icon name="add" className="text-[16px]" label={`Aumentar ${name}`} />
      </button>
    </div>
  );
}
