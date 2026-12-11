"use client";

import { useEffect, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { type CartItem, useCart } from "@/lib/stores/cart";

type Props = {
  item: Omit<CartItem, "qty">;
  /** Quantidade adicionada a cada clique (peça fracionada começa na fração mínima). */
  qty?: number;
  className?: string;
};

export function AddToCartButton({ item, qty = 1, className = "" }: Props) {
  const add = useCart((s) => s.add);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!added) return;
    const t = setTimeout(() => setAdded(false), 1500);
    return () => clearTimeout(t);
  }, [added]);

  return (
    <button
      type="button"
      onClick={() => {
        add(item, qty);
        setAdded(true);
      }}
      className={`inline-flex items-center gap-gutter-xs rounded px-gutter-sm py-1.5 font-label text-label-md transition-colors duration-state-change ${
        added
          ? "bg-success text-on-success"
          : "bg-secondary text-on-secondary hover:bg-secondary-container hover:text-on-secondary-container"
      } ${className}`}
    >
      <Icon name={added ? "check" : "add_shopping_cart"} className="text-[16px]" />
      <span aria-live="polite">{added ? "Adicionado" : "Adicionar"}</span>
      <span className="sr-only"> {item.name} ao carrinho</span>
    </button>
  );
}
