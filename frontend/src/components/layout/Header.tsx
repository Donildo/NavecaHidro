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
  "inline-flex h-10 items-center justify-center gap-gutter-xs whitespace-nowrap rounded border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-lg text-on-surface transition-colors duration-state-change hover:bg-surface-container-low";

export function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-outline-variant bg-surface-container-lowest px-gutter-lg py-gutter-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-gutter-md">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-gutter-sm"
          aria-label="Naveca, página inicial"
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
            <span className="font-label text-label-sm text-on-surface-variant">
              Elétrica e Hidráulica
            </span>
          </span>
        </Link>

        <div className="min-w-[280px] max-w-xl flex-1">
          <Suspense fallback={<SearchBoxFallback />}>
            <SearchBox />
          </Suspense>
        </div>

        <nav
          aria-label="Ações"
          className="flex flex-wrap items-center gap-gutter-sm"
        >
          <Link href="/nao-achou" className={secondaryButton}>
            <Icon name="help_outline" className="text-[18px]" />
            Não achou?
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
