"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Icon } from "@/components/ui/Icon";

export const accountButton =
  "inline-flex h-10 items-center justify-center gap-gutter-xs whitespace-nowrap rounded border border-outline-variant bg-surface-container-lowest px-2.5 font-label sm:px-gutter-md text-label-lg text-on-surface transition-colors duration-state-change hover:bg-surface-container-low";

/** "Entrar" que volta para a página atual depois do login. */
export function LoginLink() {
  const pathname = usePathname();
  const next =
    pathname && pathname !== "/" && pathname !== "/login"
      ? `?next=${encodeURIComponent(pathname)}`
      : "";
  return (
    <Link href={`/login${next}`} className={accountButton}>
      <Icon name="person" className="text-[18px]" />
      <span className="sr-only sm:not-sr-only">Entrar</span>
    </Link>
  );
}
