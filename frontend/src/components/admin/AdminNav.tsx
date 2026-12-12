"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Icon } from "@/components/ui/Icon";
import { formatInt } from "@/lib/admin-labels";

type Props = { total?: number; pending?: number };

/** Menu do painel. "Ativo" pela rota atual (inclusive subpáginas, ex.: um lote de importação). */
export function AdminNav({ total, pending }: Props) {
  const pathname = usePathname();
  const items = [
    {
      href: "/admin",
      icon: "inventory_2",
      label: "Peças e produtos",
      count: total,
      exact: true,
    },
    {
      href: "/admin/pendencias",
      icon: "fact_check",
      label: "Pendências",
      count: pending,
      alert: true,
    },
    { href: "/admin/importacao", icon: "upload_file", label: "Importação" },
    {
      href: "/admin/relatorios",
      icon: "query_stats",
      label: "Relatórios de busca",
    },
  ];

  return (
    <nav
      aria-label="Menu do painel"
      className="flex gap-1 overflow-x-auto lg:flex-col"
    >
      {items.map((it) => {
        const active = it.exact
          ? pathname === it.href
          : pathname.startsWith(it.href);
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center gap-gutter-sm rounded px-gutter-sm py-2 font-label text-label-lg transition-colors duration-state-change ${
              active
                ? "bg-primary text-on-primary"
                : "text-on-surface hover:bg-surface-container-low"
            }`}
          >
            <Icon name={it.icon} className="text-[20px]" />
            <span className="flex-1 whitespace-nowrap">{it.label}</span>
            {it.count != null && it.count > 0 && (
              <span
                className={`rounded-full px-1.5 font-mono text-mono-sm tabular-nums ${
                  it.alert && !active
                    ? "bg-warning-container text-on-warning-container"
                    : active
                      ? "bg-on-primary/20"
                      : "text-on-surface-variant"
                }`}
              >
                {formatInt(it.count)}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
