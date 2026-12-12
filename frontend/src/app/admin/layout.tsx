import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AdminNav } from "@/components/admin/AdminNav";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Icon } from "@/components/ui/Icon";
import { getAdminSummary } from "@/lib/admin";
import { getSession, profileLabel } from "@/lib/auth";
import { logout } from "@/lib/auth-actions";

export const metadata: Metadata = {
  title: { default: "Painel", template: "%s · Painel Naveca" },
  robots: { index: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}

function Brand() {
  return (
    <Link href="/admin" className="flex items-center gap-gutter-sm">
      <Image
        src="/logo-naveca.png"
        alt=""
        width={40}
        height={40}
        className="h-10 w-10 rounded bg-surface-container-low object-contain p-0.5"
      />
      <span className="flex flex-col">
        <span className="font-headline text-title-md leading-tight text-primary">
          Naveca
        </span>
        <span className="font-label text-label-sm text-on-surface-variant">
          Gestão de catálogo
        </span>
      </span>
    </Link>
  );
}

/** Só administrador. O proxy.ts já mandou para o login quem não tem sessão; aqui o backend confirma o papel. */
async function AdminShell({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login?next=/admin");
  if (session.user.role !== "admin")
    return <Forbidden name={session.user.name} />;

  const summary = await getAdminSummary();
  const initials = session.user.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <aside className="flex flex-col gap-gutter-md border-b border-outline-variant bg-surface-container-lowest p-gutter-md lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between">
          <Brand />
          <div className="lg:hidden">
            <ThemeToggle />
          </div>
        </div>
        <AdminNav total={summary?.total} pending={summary?.pending} />
        <div className="mt-auto hidden flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md lg:flex">
          <div className="flex items-center gap-gutter-sm">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-container font-label text-label-lg text-on-primary-container"
            >
              {initials}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-label text-label-lg text-on-surface">
                {session.user.name}
              </span>
              <span className="font-body text-body-sm text-on-surface-variant">
                {profileLabel(session.user)}
              </span>
            </span>
          </div>
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline"
            >
              <Icon name="storefront" className="text-[18px]" />
              Ver loja
            </Link>
            <ThemeToggle />
            <form action={logout}>
              <button
                type="submit"
                className="inline-flex items-center gap-1 font-label text-label-md text-on-surface-variant hover:text-error"
              >
                <Icon name="logout" className="text-[18px]" />
                Sair
              </button>
            </form>
          </div>
        </div>
      </aside>
      <main id="conteudo" className="min-w-0 flex-1 px-page-margin py-section">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-section">
          {children}
        </div>
      </main>
    </div>
  );
}

function Forbidden({ name }: { name: string }) {
  return (
    <main
      id="conteudo"
      className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-gutter-md px-page-margin text-center"
    >
      <Icon name="lock" className="text-[36px] text-error" />
      <h1 className="font-headline text-headline-md">
        Acesso restrito ao administrador
      </h1>
      <p className="font-body text-body-md text-on-surface-variant">
        Você entrou como {name}. Peça acesso a um administrador da loja.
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
    </main>
  );
}

function AdminSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row" aria-busy="true">
      <span className="sr-only">Carregando o painel…</span>
      <div className="h-24 border-b border-outline-variant bg-surface-container-lowest lg:h-dvh lg:w-64 lg:border-b-0 lg:border-r" />
      <div className="flex flex-1 flex-col gap-gutter-lg px-page-margin py-section">
        <div className="h-10 w-80 animate-pulse rounded bg-surface-container-low" />
        <div className="h-96 animate-pulse rounded-lg bg-surface-container-low" />
      </div>
    </div>
  );
}
