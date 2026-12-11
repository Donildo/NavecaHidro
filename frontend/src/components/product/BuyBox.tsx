"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import type { ProductDetail } from "@/lib/api/types";
import { formatBRL, formatQty, unitLabel } from "@/lib/format";
import { useCart } from "@/lib/stores/cart";

import { CompareToggle } from "./CompareToggle";

/** Passo e mínimo da quantidade: peça fracionável (cabo, mangueira) aceita decimais. */
function qtyRules(p: ProductDetail) {
  if (!p.fractionable) return { min: 1, step: 1 };
  const frac = Number(p.min_fraction ?? "0.1") || 0.1;
  return { min: frac, step: frac };
}

function Price({ product }: { product: ProductDetail }) {
  const { price } = product;
  const unit = unitLabel(product.sale_unit);
  if (!price) {
    return (
      <div className="flex flex-col gap-1">
        <span className="font-headline text-title-lg text-on-surface">
          Preço para clientes
        </span>
        <Link
          href="/login"
          className="font-label text-label-lg text-primary hover:underline"
        >
          Entre para ver o preço
        </Link>
      </div>
    );
  }
  if (price.on_request || price.value == null) {
    return (
      <div className="flex flex-col gap-1">
        <span className="font-headline text-headline-lg text-primary">
          Sob consulta
        </span>
        <span className="font-body text-body-sm text-on-surface-variant">
          Adicione ao carrinho e peça a cotação pelo WhatsApp.
        </span>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1 tabular-nums">
      <div className="flex flex-wrap items-baseline gap-x-gutter-sm">
        <span className="font-headline text-display-lg text-on-surface">
          {formatBRL(price.value)}
        </span>
        <span className="font-body text-body-md text-on-surface-variant">
          / {unit}
        </span>
        {price.cnpj_value != null && (
          <span className="font-label text-label-lg text-success">
            CNPJ: {formatBRL(price.cnpj_value)}
          </span>
        )}
      </div>
      <span className="font-body text-body-sm text-on-surface-variant">
        Preço unitário
        {product.pack_qty
          ? ` · Embalagem fechada: ${product.pack_qty} ${unit}`
          : ""}
      </span>
    </div>
  );
}

export function BuyBox({ product }: { product: ProductDetail }) {
  const add = useCart((s) => s.add);
  const { min, step } = qtyRules(product);
  const [qty, setQty] = useState(String(min));
  const [added, setAdded] = useState(false);
  const qtyId = useId();
  const unit = unitLabel(product.sale_unit);

  useEffect(() => {
    if (!added) return;
    const t = setTimeout(() => setAdded(false), 1500);
    return () => clearTimeout(t);
  }, [added]);

  const n = Number(qty.replace(",", "."));
  const valid = Number.isFinite(n) && n >= min;
  const unavailable = product.stock?.status === "indisponivel";

  function onAdd() {
    if (!valid) return;
    add(
      {
        sku: product.sku,
        slug: product.slug,
        name: product.name,
        unit: product.sale_unit,
      },
      n,
    );
    setAdded(true);
  }

  return (
    <section
      aria-label="Preço e compra"
      className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg"
    >
      <Price product={product} />

      <div className="flex flex-wrap items-end gap-gutter-sm">
        <div className="flex flex-col gap-1">
          <label
            htmlFor={qtyId}
            className="font-label text-label-md text-on-surface-variant"
          >
            Quantidade ({unit})
          </label>
          <input
            id={qtyId}
            type="number"
            inputMode="decimal"
            min={min}
            step={step}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            aria-invalid={!valid}
            aria-describedby={
              product.fractionable ? `${qtyId}-hint` : undefined
            }
            className="h-10 w-20 rounded border sm:w-28 border-outline-variant bg-surface-container-lowest px-gutter-sm font-mono text-mono-md tabular-nums text-on-surface focus:border-primary focus:outline-none aria-invalid:border-error"
          />
        </div>
        <button
          type="button"
          onClick={onAdd}
          disabled={!valid}
          className={`inline-flex h-10 flex-1 items-center justify-center gap-gutter-xs whitespace-nowrap rounded px-gutter-sm font-label text-label-lg transition-colors duration-state-change disabled:cursor-not-allowed disabled:opacity-50 ${
            added
              ? "bg-success text-on-success"
              : "bg-secondary text-on-secondary hover:opacity-90"
          }`}
        >
          <Icon
            name={added ? "check" : "add_shopping_cart"}
            className="text-[18px]"
          />
          <span aria-live="polite">
            {added ? "Adicionado ao carrinho" : "Adicionar ao carrinho"}
          </span>
        </button>
      </div>
      {product.fractionable && (
        <p
          id={`${qtyId}-hint`}
          className="-mt-gutter-xs font-body text-body-sm text-on-surface-variant"
        >
          Vendido fracionado: mínimo de {formatQty(min)} {unit}.
        </p>
      )}
      {unavailable && (
        <p className="font-body text-body-sm text-on-surface-variant">
          Sem estoque agora: você pode incluir no pedido e a loja confirma o
          prazo.
        </p>
      )}

      <div className="flex flex-wrap gap-gutter-sm border-t border-outline-variant pt-gutter-md">
        <CompareToggle
          variant="button"
          item={{ id: product.id, slug: product.slug, name: product.name }}
        />
      </div>
    </section>
  );
}
