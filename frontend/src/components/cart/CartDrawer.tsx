"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { Icon } from "@/components/ui/Icon";
import { useCart, useCartDrawer } from "@/lib/stores/cart";
import { usesCnpj } from "@/lib/whatsapp";

import { CartLineRow } from "./CartLineRow";
import { CartTotals } from "./CartTotals";
import { useCartQuote } from "./useCartQuote";

/** Gaveta lateral do carrinho. <dialog> nativo: prende o foco, fecha com Esc. */
export function CartDrawer() {
  const open = useCartDrawer((s) => s.open);
  const setOpen = useCartDrawer((s) => s.setOpen);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="cart-drawer-title"
      onClose={() => setOpen(false)}
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false); // clique no fundo escuro
      }}
      className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-dvh w-full max-w-md bg-surface-container-lowest p-0 text-on-surface shadow-xl backdrop:bg-black/40"
    >
      {open && <DrawerContent close={() => setOpen(false)} />}
    </dialog>
  );
}

function DrawerContent({ close }: { close: () => void }) {
  const { data: quote, items, hydrated, updating, isError } = useCartQuote();
  const clear = useCart((s) => s.clear);
  const bySku = new Map(quote?.lines.map((l) => [l.sku, l]));
  const cnpj = quote ? usesCnpj(quote) : false;

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b border-outline-variant p-gutter-md">
        <h2
          id="cart-drawer-title"
          className="flex items-center gap-gutter-xs font-headline text-title-lg"
        >
          <Icon name="shopping_cart" className="text-[22px] text-secondary" />
          Meu carrinho
        </h2>
        <button
          type="button"
          onClick={close}
          className="rounded p-1 text-on-surface-variant hover:bg-surface-container"
          autoFocus
        >
          <Icon name="close" className="text-[22px]" label="Fechar carrinho" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto">
        {!hydrated ? null : items.length === 0 ? (
          <div className="flex flex-col items-center gap-gutter-sm p-gutter-xl text-center">
            <Icon
              name="remove_shopping_cart"
              className="text-[40px] text-on-surface-variant"
            />
            <p className="font-body text-body-md text-on-surface-variant">
              Seu carrinho está vazio.
            </p>
            <button
              type="button"
              onClick={close}
              className="font-label text-label-lg text-primary hover:underline"
            >
              Continuar escolhendo peças
            </button>
          </div>
        ) : (
          <>
            {isError && (
              <p
                role="alert"
                className="m-gutter-md rounded bg-error-container p-gutter-sm font-body text-body-sm text-on-error-container"
              >
                Não foi possível atualizar preços e estoque agora.
              </p>
            )}
            <ul className="divide-y divide-outline-variant">
              {items.map((it) => (
                <CartLineRow
                  key={it.sku}
                  item={it}
                  line={bySku.get(it.sku)}
                  cnpj={cnpj}
                  compact
                  onNavigate={close}
                />
              ))}
            </ul>
          </>
        )}
      </div>

      {hydrated && items.length > 0 && (
        <footer className="flex flex-col gap-gutter-sm border-t border-outline-variant p-gutter-md">
          <CartTotals quote={quote} updating={updating} />
          <Link
            href="/carrinho"
            onClick={close}
            className="inline-flex h-11 items-center justify-center gap-gutter-xs rounded bg-secondary px-gutter-md font-label text-label-lg text-on-secondary hover:opacity-90"
          >
            Finalizar pedido
            <Icon name="arrow_forward" className="text-[18px]" />
          </Link>
          <div className="flex justify-between">
            <button
              type="button"
              onClick={close}
              className="font-label text-label-md text-primary hover:underline"
            >
              Continuar escolhendo
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Tirar todas as peças do carrinho?"))
                  clear();
              }}
              className="font-label text-label-md text-on-surface-variant hover:text-error hover:underline"
            >
              Esvaziar carrinho
            </button>
          </div>
        </footer>
      )}
    </div>
  );
}
