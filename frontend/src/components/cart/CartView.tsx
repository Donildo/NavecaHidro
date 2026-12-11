"use client";

import Link from "next/link";

import { Icon } from "@/components/ui/Icon";
import { useCart } from "@/lib/stores/cart";
import { usesCnpj } from "@/lib/whatsapp";

import { CartLineRow } from "./CartLineRow";
import { CheckoutPanel } from "./CheckoutPanel";
import { useCartQuote } from "./useCartQuote";

/** Tela "Carrinho de compras e envio WhatsApp". */
export function CartView() {
  const { data: quote, items, hydrated, updating, isError } = useCartQuote();
  const clear = useCart((s) => s.clear);

  if (!hydrated) {
    return (
      <div
        className="h-96 animate-pulse rounded-lg bg-surface-container-low"
        aria-busy="true"
        aria-label="Carregando carrinho"
      />
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-gutter-md rounded-lg border border-dashed border-outline-variant py-gutter-xl text-center">
        <Icon
          name="remove_shopping_cart"
          className="text-[40px] text-on-surface-variant"
        />
        <h1 className="font-headline text-headline-md text-on-surface">
          Seu carrinho está vazio
        </h1>
        <p className="max-w-md font-body text-body-md text-on-surface-variant">
          Procure as peças pelo nome, código ou medida e toque em{" "}
          <strong>Adicionar</strong>.
        </p>
        <Link
          href="/"
          className="font-label text-label-lg text-primary hover:underline"
        >
          Ir para o catálogo
        </Link>
      </div>
    );
  }

  const bySku = new Map(quote?.lines.map((l) => [l.sku, l]));
  const cnpj = quote ? usesCnpj(quote) : false;
  const n = items.length;

  return (
    <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12">
      <section
        aria-labelledby="cart-title"
        className="overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest lg:col-span-8"
      >
        <header className="flex flex-wrap items-baseline justify-between gap-gutter-sm border-b border-outline-variant p-gutter-md">
          <h1
            id="cart-title"
            className="font-headline text-headline-md text-on-surface"
          >
            Itens selecionados
          </h1>
          <span className="font-body text-body-sm text-on-surface-variant">
            {n} {n === 1 ? "peça" : "peças"} no carrinho
          </span>
        </header>
        {isError && (
          <p
            role="alert"
            className="m-gutter-md rounded bg-error-container p-gutter-sm font-body text-body-sm text-on-error-container"
          >
            Não foi possível atualizar preços e estoque agora. Tente recarregar
            a página.
          </p>
        )}
        <ul className="divide-y divide-outline-variant">
          {items.map((it) => (
            <CartLineRow
              key={it.sku}
              item={it}
              line={bySku.get(it.sku)}
              cnpj={cnpj}
            />
          ))}
        </ul>
        <div className="flex justify-end border-t border-outline-variant p-gutter-sm">
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Tirar todas as peças do carrinho?")) clear();
            }}
            className="inline-flex items-center gap-1 font-label text-label-md text-on-surface-variant hover:text-error hover:underline"
          >
            <Icon name="delete_sweep" className="text-[18px]" />
            Esvaziar carrinho
          </button>
        </div>
      </section>

      <div className="lg:col-span-4">
        <CheckoutPanel quote={quote} updating={updating} />
      </div>
    </div>
  );
}
