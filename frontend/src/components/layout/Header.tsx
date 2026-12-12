import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

import {
  AccountArea,
  AccountAreaFallback,
} from "@/components/account/AccountArea";
import { Icon } from "@/components/ui/Icon";

import { CartButton } from "./CartButton";
import { SearchBox, SearchBoxFallback } from "./SearchBox";
import { ThemeToggle } from "./ThemeToggle";

const secondaryButton =
  "inline-flex h-10 items-center justify-center gap-gutter-xs whitespace-nowrap rounded border border-outline-variant bg-surface-container-lowest px-2.5 font-label text-label-lg text-on-surface transition-colors duration-state-change hover:bg-surface-container-low sm:px-gutter-md";

export function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm sm:px-gutter-lg sm:py-gutter-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-gutter-sm gap-y-gutter-sm sm:gap-x-gutter-md">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-gutter-sm"
        >
          <Image
            src="/logo-naveca.png"
            alt=""
            width={44}
            height={44}
            className="h-11 w-11 shrink-0 rounded bg-surface-container-low object-contain p-1"
            priority
          />
          <span className="flex flex-col">
            <span className="font-headline text-title-lg leading-tight text-primary">
              Naveca
            </span>
            <span className="hidden font-label text-label-sm text-on-surface-variant sm:block">
              Elétrica e Hidráulica
            </span>
          </span>
          <span className="sr-only">, página inicial</span>
        </Link>

        {/* No celular a busca vai para a segunda linha, de ponta a ponta. */}
        <div className="order-last w-full md:order-none md:w-auto md:min-w-[280px] md:max-w-xl md:flex-1">
          <Suspense fallback={<SearchBoxFallback />}>
            <SearchBox />
          </Suspense>
        </div>

        <nav
          aria-label="Ações"
          className="flex flex-wrap items-center justify-end gap-gutter-xs sm:gap-gutter-sm"
        >
          <Link href="/nao-achou" className={secondaryButton}>
            <Icon name="help_outline" className="text-[18px]" />
            <span className="sr-only sm:not-sr-only">Não achou?</span>
          </Link>
          <Suspense fallback={<AccountAreaFallback />}>
            <AccountArea />
          </Suspense>
          <ThemeToggle />
          <CartButton />
        </nav>
      </div>
    </header>
  );
}
