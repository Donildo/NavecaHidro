"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { useCart } from "@/lib/stores/cart";
import { useCompare } from "@/lib/stores/compare";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },
      }),
  );

  // Carrinho e comparador ficam no localStorage; só lemos depois de montar,
  // para não divergir do HTML que veio do servidor.
  useEffect(() => {
    void useCart.persist.rehydrate();
    void useCompare.persist.rehydrate();
  }, []);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
