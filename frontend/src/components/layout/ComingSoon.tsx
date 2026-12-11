import Link from "next/link";

import { Icon } from "@/components/ui/Icon";

/** Página provisória das rotas que ainda serão construídas. */
export function ComingSoon({ title, phase }: { title: string; phase: string }) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-gutter-md py-gutter-xl text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-container text-primary">
        <Icon name="construction" className="text-[28px]" />
      </span>
      <h1 className="font-headline text-headline-lg">{title}</h1>
      <p className="font-body text-body-lg text-on-surface-variant">
        Esta página está em construção ({phase}).
      </p>
      <Link href="/" className="font-label text-label-lg text-primary hover:underline">
        Voltar ao catálogo
      </Link>
    </div>
  );
}
