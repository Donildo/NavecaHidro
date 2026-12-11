import type { Metadata } from "next";
import Link from "next/link";

import { CartView } from "@/components/cart/CartView";
import { Icon } from "@/components/ui/Icon";

export const metadata: Metadata = {
  title: "Carrinho de compras",
  robots: { index: false },
};

export default function CarrinhoPage() {
  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <nav aria-label="Você está em">
          <ol className="flex items-center gap-1 font-label text-label-md text-on-surface-variant">
            <li>
              <Link href="/" className="hover:text-primary hover:underline">
                Catálogo
              </Link>
            </li>
            <li aria-hidden="true">
              <Icon name="chevron_right" className="text-[16px]" />
            </li>
            <li aria-current="page" className="text-on-surface">
              Meu carrinho
            </li>
          </ol>
        </nav>
        <Link
          href="/"
          className="inline-flex items-center gap-1 font-label text-label-lg text-primary hover:underline"
        >
          <Icon name="arrow_back" className="text-[18px]" />
          Continuar escolhendo peças
        </Link>
      </div>
      <CartView />
    </div>
  );
}
