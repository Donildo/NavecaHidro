import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Icon } from "@/components/ui/Icon";
import { getSession } from "@/lib/auth";
import { logout } from "@/lib/auth-actions";

export const metadata: Metadata = {
  title: { default: "Painel", template: "%s · Painel Naveca" },
  robots: { index: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-outline-variant bg-surface-container-lowest px-gutter-lg py-gutter-sm">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-gutter-md">
          <Link href="/admin" className="flex items-center gap-gutter-sm">
            <Image
              src="/logo-naveca.png"
              alt=""
              width={36}
              height={36}
              className="h-9 w-9 rounded bg-surface-container-low object-contain p-0.5"
            />
            <span className="font-headline text-title-md text-primary">
              Painel Naveca
            </span>
          </Link>
          <div className="flex items-center gap-gutter-sm">
            <Link
              href="/"
              className="inline-flex items-center gap-1 font-label text-label-lg text-primary hover:underline"
            >
              <Icon name="storefront" className="text-[18px]" />
              Ver loja
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main
        id="conteudo"
        className="mx-auto w-full max-w-[1440px] flex-1 px-page-margin py-section"
      >
        <Suspense
          fallback={
            <div
              className="h-64 animate-pulse rounded-lg bg-surface-container-low"
              aria-busy="true"
            />
          }
        >
          <AdminGate>{children}</AdminGate>
        </Suspense>
      </main>
    </div>
  );
}

/** Só administrador. O proxy.ts já mandou para o login quem não tem sessão; aqui o backend confirma o papel. */
async function AdminGate({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login?next=/admin");
  if (session.user.role !== "admin") {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-gutter-md py-gutter-xl text-center">
        <Icon name="lock" className="text-[36px] text-error" />
        <h1 className="font-headline text-headline-md">
          Acesso restrito ao administrador
        </h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Você entrou como {session.user.name}. Peça acesso a um administrador
          da loja.
        </p>
        <div className="flex gap-gutter-md">
          <Link
            href="/"
            className="font-label text-label-lg text-primary hover:underline"
          >
            Voltar à loja
          </Link>
          <form action={logout}>
            <button
              type="submit"
              className="font-label text-label-lg text-on-surface-variant hover:underline"
            >
              Sair
            </button>
          </form>
        </div>
      </div>
    );
  }
  return children;
}
