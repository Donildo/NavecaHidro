import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { LoginForm } from "@/components/account/LoginForm";
import { Icon } from "@/components/ui/Icon";
import { getSession, profileLabel } from "@/lib/auth";
import { logout } from "@/lib/auth-actions";
import { WHATSAPP_NUMBER } from "@/lib/env";
import { whatsappUrl } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Entrar", robots: { index: false } };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-gutter-lg py-gutter-lg">
      <div className="flex flex-col gap-gutter-xs text-center">
        <h1 className="font-headline text-headline-lg text-on-surface">
          Entrar
        </h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Revenda com CNPJ aprovado vê o preço de revenda. Vendedores e
          administradores entram aqui também.
        </p>
      </div>
      <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
        <Suspense
          fallback={
            <div
              className="h-64 animate-pulse rounded bg-surface-container-low"
              aria-busy="true"
            />
          }
        >
          <LoginContent searchParams={searchParams} />
        </Suspense>
      </div>
      {WHATSAPP_NUMBER && (
        <p className="text-center font-body text-body-sm text-on-surface-variant">
          Ainda não tem cadastro de revenda?{" "}
          <a
            href={whatsappUrl(
              WHATSAPP_NUMBER,
              "Olá, Naveca! Quero me cadastrar como revenda (CNPJ) no catálogo.",
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="font-label text-label-md text-primary hover:underline"
          >
            Peça pelo WhatsApp
          </a>
        </p>
      )}
    </div>
  );
}

async function LoginContent({
  searchParams,
}: Pick<PageProps<"/login">, "searchParams">) {
  const { next } = await searchParams;
  const target = typeof next === "string" ? next : "/";
  const session = await getSession();

  if (session) {
    return (
      <div className="flex flex-col items-center gap-gutter-md text-center">
        <Icon name="verified_user" className="text-[36px] text-success" />
        <p className="font-body text-body-md text-on-surface">
          Você já entrou como <strong>{session.user.name}</strong> (
          {profileLabel(session.user)}).
        </p>
        <div className="flex flex-wrap justify-center gap-gutter-md">
          <Link
            href={
              target.startsWith("/") && !target.startsWith("//") ? target : "/"
            }
            className="font-label text-label-lg text-primary hover:underline"
          >
            Continuar
          </Link>
          <form action={logout}>
            <button
              type="submit"
              className="font-label text-label-lg text-on-surface-variant hover:text-error hover:underline"
            >
              Sair e entrar com outra conta
            </button>
          </form>
        </div>
      </div>
    );
  }
  return <LoginForm next={target} />;
}
