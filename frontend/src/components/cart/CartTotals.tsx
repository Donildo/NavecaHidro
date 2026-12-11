"use client";

import Link from "next/link";

import type { CartQuote } from "@/lib/api/types";
import { formatBRL } from "@/lib/format";
import { usesCnpj } from "@/lib/whatsapp";

/** Total estimado (público ou CNPJ), com aviso de itens sob consulta. */
export function CartTotals({
  quote,
  updating,
}: {
  quote?: CartQuote;
  updating: boolean;
}) {
  if (!quote) {
    return (
      <div
        className="h-12 animate-pulse rounded bg-surface-container-low"
        aria-label="Calculando total"
      />
    );
  }
  if (!quote.prices_visible || quote.total == null) {
    return (
      <div className="flex flex-col gap-0.5">
        <span className="font-label text-label-lg text-on-surface">Total</span>
        <span className="font-body text-body-sm text-on-surface-variant">
          A loja informa os preços no WhatsApp.{" "}
          <Link href="/login" className="text-primary hover:underline">
            Entrar para ver os preços
          </Link>
        </span>
      </div>
    );
  }
  const cnpj = usesCnpj(quote);
  return (
    <div className="flex flex-col gap-0.5" aria-busy={updating}>
      <div className="flex items-baseline justify-between gap-gutter-sm">
        <span className="font-label text-label-lg text-on-surface">
          Total estimado{cnpj ? " (CNPJ)" : ""}
        </span>
        <span
          aria-live="polite"
          className={`font-headline text-headline-md tabular-nums text-on-surface transition-opacity ${updating ? "opacity-50" : ""}`}
        >
          {formatBRL(cnpj ? quote.cnpj_total : quote.total)}
        </span>
      </div>
      {cnpj && (
        <span className="text-right font-body text-body-sm tabular-nums text-on-surface-variant">
          Preço público: {formatBRL(quote.total)}
        </span>
      )}
      {quote.has_on_request && (
        <span className="font-body text-body-sm text-on-surface-variant">
          + itens sob consulta (a loja informa o valor).
        </span>
      )}
    </div>
  );
}
