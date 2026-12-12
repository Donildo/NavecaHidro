import Link from "next/link";

import { Icon } from "@/components/ui/Icon";
import type { AdminSummary } from "@/lib/api/types";
import { formatInt } from "@/lib/admin-labels";

function Card({
  title,
  icon,
  tone,
  value,
  detail,
  href,
}: {
  title: string;
  icon: string;
  tone: string;
  value: number;
  detail: React.ReactNode;
  href?: string;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-gutter-sm">
        <h2 className="font-label text-label-lg text-on-surface-variant">
          {title}
        </h2>
        <Icon name={icon} className={`text-[22px] ${tone}`} />
      </div>
      <span className="font-headline text-display-lg-mobile tabular-nums text-on-surface">
        {formatInt(value)}
      </span>
      <span className="font-body text-body-sm text-on-surface-variant">
        {detail}
      </span>
    </>
  );
  const cls =
    "flex flex-col gap-1 rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md";
  return href ? (
    <Link
      href={href}
      className={`${cls} transition-colors hover:border-outline hover:bg-surface-container-low`}
    >
      {body}
    </Link>
  ) : (
    <article className={cls}>{body}</article>
  );
}

/** Resumo do catálogo no topo do painel (RF23, RF24, RF25). */
export function KpiCards({ summary }: { summary: AdminSummary }) {
  const byDept = summary.active_by_department
    .map((d) => `${formatInt(d.count)} ${d.name}`)
    .join(" · ");
  return (
    <section
      aria-label="Resumo do catálogo"
      className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 xl:grid-cols-4"
    >
      <Card
        title="Peças ativas"
        icon="check_circle"
        tone="text-success"
        value={summary.active}
        detail={byDept || "—"}
      />
      <Card
        title="Cadastros incompletos"
        icon="warning"
        tone="text-warning"
        value={summary.pending}
        detail="Ver o que falta em cada peça"
        href="/admin/pendencias"
      />
      <Card
        title="Fora de linha"
        icon="published_with_changes"
        tone="text-on-surface-variant"
        value={summary.discontinued}
        detail={`${formatInt(summary.discontinued_with_substitute)} com substituta indicada`}
        href="/admin?status=fora_linha"
      />
      <Card
        title="Buscas sem resultado (30 dias)"
        icon="search_off"
        tone="text-error"
        value={summary.no_result_searches}
        detail={
          summary.top_no_result_term
            ? `Mais procurada: “${summary.top_no_result_term}”`
            : "Nenhuma no período"
        }
        href="/admin/relatorios"
      />
    </section>
  );
}
