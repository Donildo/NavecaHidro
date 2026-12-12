"use client";

import { Icon } from "@/components/ui/Icon";
import { selectCount, useCart, useCartDrawer } from "@/lib/stores/cart";

/** Abre a gaveta do carrinho (a página /carrinho fica no botão "Finalizar pedido"). */
export function CartButton() {
  const count = useCart(selectCount);
  const setOpen = useCartDrawer((s) => s.setOpen);

  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-haspopup="dialog"
      className="inline-flex h-10 items-center justify-center gap-gutter-sm whitespace-nowrap rounded bg-secondary px-2.5 font-label sm:px-gutter-md text-label-lg text-on-secondary transition-colors duration-state-change hover:bg-secondary-container hover:text-on-secondary-container"
    >
      <Icon name="shopping_cart" className="text-[18px]" />
      <span className="sr-only sm:not-sr-only">Carrinho</span>
      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-surface-container-lowest px-1.5 font-mono text-mono-sm tabular-nums text-secondary">
        {count}
        <span className="sr-only">{count === 1 ? " item" : " itens"}</span>
      </span>
    </button>
  );
}
