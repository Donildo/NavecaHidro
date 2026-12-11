"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";

import { browserApi } from "@/lib/api/browser";
import type { CartQuote } from "@/lib/api/types";
import { useCart } from "@/lib/stores/cart";

/** true depois que o carrinho foi lido do localStorage (evita piscar "carrinho vazio"). */
export function useCartHydrated(): boolean {
  return useSyncExternalStore(
    (cb) => useCart.persist.onFinishHydration(cb),
    () => useCart.persist.hasHydrated(),
    () => false,
  );
}

/** Espera o cliente parar de clicar no + / − antes de recalcular. */
function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Preço, estoque e avisos do carrinho, sempre relidos do backend (POST /cart/quote). */
export function useCartQuote() {
  const items = useCart((s) => s.items);
  const hydrated = useCartHydrated();
  // Chave em texto: estável entre renders (um array novo a cada render reiniciaria o debounce).
  const current = JSON.stringify(items.map((i) => [i.sku, i.qty]));
  const debounced = useDebounced(current, 250);
  const key = JSON.parse(debounced) as [string, number][];

  const query = useQuery({
    queryKey: ["cart-quote", debounced],
    enabled: hydrated && key.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 0,
    queryFn: async (): Promise<CartQuote> => {
      const { data, error } = await browserApi.POST("/cart/quote", {
        body: { items: key.map(([sku, qty]) => ({ sku, qty })) },
      });
      if (error || !data) throw new Error("quote");
      return data;
    },
  });

  // Enquanto a resposta nova não chega, avisamos que o total está sendo recalculado.
  const settled = debounced === current;
  return { ...query, hydrated, items, updating: query.isFetching || !settled };
}
