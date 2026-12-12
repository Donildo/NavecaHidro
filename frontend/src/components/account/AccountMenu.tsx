"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { logout } from "@/lib/auth-actions";
import { Icon } from "@/components/ui/Icon";

import { accountButton } from "./LoginLink";

type Props = { name: string; email: string; profile: string; isAdmin: boolean };

/** Botão com o nome do usuário e um menu com perfil, painel (admin) e Sair. */
export function AccountMenu({ name, email, profile, isAdmin }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const first = name.split(" ")[0] || name;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
        className={accountButton}
      >
        <Icon name="account_circle" className="text-[18px]" />
        <span className="max-w-32 truncate">{first}</span>
        <Icon
          name={open ? "expand_less" : "expand_more"}
          className="text-[18px]"
        />
      </button>
      {open && (
        <div
          id={menuId}
          className="absolute right-0 z-30 mt-1 flex w-64 flex-col gap-gutter-xs rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-sm shadow-lg"
        >
          <div className="flex flex-col gap-0.5 border-b border-outline-variant px-gutter-xs pb-gutter-sm">
            <span className="font-label text-label-lg text-on-surface">
              {name}
            </span>
            <span className="truncate font-body text-body-sm text-on-surface-variant">
              {email}
            </span>
            <span className="mt-1 self-start rounded-full bg-primary-container px-gutter-sm py-0.5 font-label text-label-sm text-on-primary-container">
              {profile}
            </span>
          </div>
          {isAdmin && (
            <Link
              href="/admin"
              onClick={() => setOpen(false)}
              className="flex items-center gap-gutter-xs rounded px-gutter-xs py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low"
            >
              <Icon name="dashboard" className="text-[18px]" />
              Painel administrativo
            </Link>
          )}
          <form action={logout}>
            <button
              type="submit"
              className="flex w-full items-center gap-gutter-xs rounded px-gutter-xs py-1.5 font-label text-label-lg text-on-surface hover:bg-error-container hover:text-on-error-container"
            >
              <Icon name="logout" className="text-[18px]" />
              Sair
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
