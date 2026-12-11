"use client";

import Link from "next/link";

import { Icon } from "@/components/ui/Icon";
import { selectCount, useCart } from "@/lib/stores/cart";

export function CartButton() {
  const count = useCart(selectCount);

  return (
    <Link
      href="/carrinho"
      className="inline-flex h-10 items-center justify-center gap-gutter-sm whitespace-nowrap rounded bg-secondary px-gutter-md font-label text-label-lg text-on-secondary transition-colors duration-state-change hover:bg-secondary-container hover:text-on-secondary-container"
      aria-label={`Carrinho, ${count} ${count === 1 ? "item" : "itens"}`}
    >
      <Icon name="shopping_cart" className="text-[18px]" />
      <span>Carrinho</span>
      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-surface-container-lowest px-1.5 font-mono text-mono-sm tabular-nums text-secondary">
        {count}
      </span>
    </Link>
  );
}
