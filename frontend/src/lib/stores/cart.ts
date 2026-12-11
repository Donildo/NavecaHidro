"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Item do carrinho. Guardamos só o necessário; preço e estoque são relidos da API. */
export type CartItem = {
  sku: string;
  slug: string;
  name: string;
  unit: string;
  qty: number;
};

type CartState = {
  items: CartItem[];
  add: (item: Omit<CartItem, "qty">, qty?: number) => void;
  setQty: (sku: string, qty: number) => void;
  remove: (sku: string) => void;
  clear: () => void;
};

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      add: (item, qty = 1) =>
        set((s) => {
          const existing = s.items.find((i) => i.sku === item.sku);
          if (existing) {
            return {
              items: s.items.map((i) => (i.sku === item.sku ? { ...i, qty: i.qty + qty } : i)),
            };
          }
          return { items: [...s.items, { ...item, qty }] };
        }),
      setQty: (sku, qty) =>
        set((s) => ({
          items:
            qty <= 0
              ? s.items.filter((i) => i.sku !== sku)
              : s.items.map((i) => (i.sku === sku ? { ...i, qty } : i)),
        })),
      remove: (sku) => set((s) => ({ items: s.items.filter((i) => i.sku !== sku) })),
      clear: () => set({ items: [] }),
    }),
    { name: "naveca-cart", skipHydration: true },
  ),
);

/** Quantidade de itens distintos (o número do selo do carrinho). */
export const selectCount = (s: CartState) => s.items.length;
