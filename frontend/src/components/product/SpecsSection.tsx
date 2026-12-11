"use client";

import { useState } from "react";

import type { SpecOut } from "@/lib/api/types";
import {
  awgFor,
  convertPressureText,
  parseBar,
  PRESSURE_UNITS,
  type PressureUnit,
} from "@/lib/units";

/** Especificações técnicas em cartões, com conversor de pressão (bar / PSI / kgf/cm²). */
export function SpecsSection({ specs }: { specs: SpecOut[] }) {
  const [unit, setUnit] = useState<PressureUnit>("bar");
  const hasPressure = specs.some((s) => parseBar(s.value) != null);

  return (
    <section
      aria-labelledby="specs-title"
      className="flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <h2
          id="specs-title"
          className="font-headline text-headline-md text-on-surface"
        >
          Especificações técnicas
        </h2>
        {hasPressure && (
          <div
            role="group"
            aria-label="Unidade de pressão"
            className="flex rounded border border-outline-variant p-0.5"
          >
            {PRESSURE_UNITS.map((u) => (
              <button
                key={u}
                type="button"
                aria-pressed={unit === u}
                onClick={() => setUnit(u)}
                className={`rounded-sm px-gutter-sm py-1 font-label text-label-md transition-colors duration-state-change ${
                  unit === u
                    ? "bg-primary text-on-primary"
                    : "text-on-surface-variant hover:bg-surface-container-low"
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        )}
      </div>

      {specs.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">
          Esta peça ainda não tem especificações cadastradas. Fale com a loja
          para confirmar medidas.
        </p>
      ) : (
        <dl className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-2 xl:grid-cols-3">
          {specs.map((s) => {
            const converted = parseBar(s.value) != null;
            const awg = awgFor(s.value);
            return (
              <div
                key={s.key}
                className="flex flex-col gap-0.5 rounded border border-outline-variant bg-surface-container-lowest p-gutter-md"
              >
                <dt className="font-label text-label-md text-on-surface-variant">
                  {s.label}
                </dt>
                <dd className="font-mono text-mono-md tabular-nums text-on-surface">
                  <span aria-live={converted ? "polite" : undefined}>
                    {converted ? convertPressureText(s.value, unit) : s.value}
                  </span>
                  {awg && (
                    <span className="ml-gutter-xs text-on-surface-variant">
                      (≈ {awg})
                    </span>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </section>
  );
}
