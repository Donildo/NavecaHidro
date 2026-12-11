"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

import { MAX_COMPARE } from "@/lib/compare";

export { compareHref, MAX_COMPARE } from "@/lib/compare";

export type CompareItem = { id: number; slug: string; name: string };

type CompareState = {
  items: CompareItem[];
  /** Marca/desmarca. Devolve false se já houver MAX_COMPARE peças. */
  toggle: (item: CompareItem) => boolean;
  remove: (id: number) => void;
  clear: () => void;
};

export const useCompare = create<CompareState>()(
  persist(
    (set, get) => ({
      items: [],
      toggle: (item) => {
        const { items } = get();
        if (items.some((i) => i.id === item.id)) {
          set({ items: items.filter((i) => i.id !== item.id) });
          return true;
        }
        if (items.length >= MAX_COMPARE) return false;
        set({ items: [...items, item] });
        return true;
      },
      remove: (id) =>
        set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
      clear: () => set({ items: [] }),
    }),
    { name: "naveca-compare", skipHydration: true },
  ),
);
