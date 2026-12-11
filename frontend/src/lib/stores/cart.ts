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

export type Delivery = "retirada" | "entrega";
export type Payment = "pix" | "cartao" | "boleto";

/** Opções escolhidas na tela do carrinho (ficam salvas para o próximo pedido). */
export type Checkout = {
  delivery: Delivery;
  payment: Payment;
  name: string;
  address: string;
  note: string;
};

export const EMPTY_CHECKOUT: Checkout = {
  delivery: "retirada",
  payment: "pix",
  name: "",
  address: "",
  note: "",
};

type CartState = {
  items: CartItem[];
  checkout: Checkout;
  add: (item: Omit<CartItem, "qty">, qty?: number) => void;
  setQty: (sku: string, qty: number) => void;
  remove: (sku: string) => void;
  /** Troca uma peça por outra mantendo a quantidade (peça fora de linha -> substituta). */
  replace: (sku: string, item: Omit<CartItem, "qty">) => void;
  clear: () => void;
  setCheckout: (patch: Partial<Checkout>) => void;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      checkout: EMPTY_CHECKOUT,
      add: (item, qty = 1) =>
        set((s) => {
          const existing = s.items.find((i) => i.sku === item.sku);
          if (existing) {
            return {
              items: s.items.map((i) =>
                i.sku === item.sku ? { ...i, qty: round2(i.qty + qty) } : i,
              ),
            };
          }
          return { items: [...s.items, { ...item, qty: round2(qty) }] };
        }),
      setQty: (sku, qty) =>
        set((s) => ({
          items:
            qty <= 0
              ? s.items.filter((i) => i.sku !== sku)
              : s.items.map((i) =>
                  i.sku === sku ? { ...i, qty: round2(qty) } : i,
                ),
        })),
      remove: (sku) =>
        set((s) => ({ items: s.items.filter((i) => i.sku !== sku) })),
      replace: (sku, item) =>
        set((s) => {
          const old = s.items.find((i) => i.sku === sku);
          if (!old) return s;
          const rest = s.items.filter((i) => i.sku !== sku);
          const dup = rest.find((i) => i.sku === item.sku);
          if (dup) {
            return {
              items: rest.map((i) =>
                i.sku === item.sku ? { ...i, qty: round2(i.qty + old.qty) } : i,
              ),
            };
          }
          return {
            items: s.items.map((i) =>
              i.sku === sku ? { ...item, qty: old.qty } : i,
            ),
          };
        }),
      clear: () => set({ items: [] }),
      setCheckout: (patch) =>
        set((s) => ({ checkout: { ...s.checkout, ...patch } })),
    }),
    { name: "naveca-cart", skipHydration: true },
  ),
);

/** Quantidade de itens distintos (o número do selo do carrinho). */
export const selectCount = (s: CartState) => s.items.length;

/** Gaveta lateral do carrinho (estado de tela, não é salvo). */
export const useCartDrawer = create<{
  open: boolean;
  setOpen: (open: boolean) => void;
}>()((set) => ({ open: false, setOpen: (open) => set({ open }) }));
