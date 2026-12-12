import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/admin/PageHeader";
import { Icon } from "@/components/ui/Icon";
import { firstParam } from "@/lib/admin";
import { formatInt } from "@/lib/admin-labels";
import { userApi } from "@/lib/api/server";
import type { SearchReport } from "@/lib/api/types";

export const metadata: Metadata = { title: "Relatórios de busca" };

const PERIODS = [7, 30, 90] as const;

function TermList({
  title,
  icon,
  tone,
  terms,
  empty,
  bar,
  noResults,
}: {
  title: string;
  icon: string;
  tone: string;
  terms: SearchReport["top_terms"];
  empty: string;
  bar: string;
  noResults?: boolean;
}) {
  const max = Math.max(1, ...terms.map((t) => t.count));
  return (
    <article className="flex flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <header className="flex items-center justify-between">
        <h2 className="font-headline text-title-lg text-on-surface">{title}</h2>
        <Icon name={icon} className={`text-[22px] ${tone}`} />
      </header>
      {terms.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">
          {empty}
        </p>
      ) : (
        <ol className="flex flex-col gap-gutter-sm">
          {terms.map((t) => (
            <li key={t.term} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-gutter-sm">
                <span className="font-mono text-mono-md text-on-surface">
                  {t.term}
                </span>
                <span className="shrink-0 font-body text-body-sm tabular-nums text-on-surface-variant">
                  {formatInt(t.count)} {t.count === 1 ? "busca" : "buscas"}
                </span>
              </div>
              <div
                className="h-1.5 overflow-hidden rounded-full bg-surface-container-high"
                aria-hidden="true"
              >
                <div
                  className={`h-full ${bar}`}
                  style={{ width: `${(100 * t.count) / max}%` }}
                />
              </div>
              <Link
                href={`/?q=${encodeURIComponent(t.term)}`}
                target="_blank"
                className="inline-flex items-center gap-1 self-start font-label text-label-sm text-primary hover:underline"
              >
                {noResults ? "Conferir na loja" : "Ver resultados na loja"}
                <Icon name="open_in_new" className="text-[14px]" />
              </Link>
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}

export default async function RelatoriosPage({
  searchParams,
}: PageProps<"/admin/relatorios">) {
  const raw = Number(firstParam((await searchParams).dias));
  const days = (PERIODS as readonly number[]).includes(raw) ? raw : 30;
  const api = await userApi();
  const { data } = await api.GET("/admin/reports/searches", {
    params: { query: { days, limit: 15 } },
    cache: "no-store",
  });

  const pct =
    data && data.total_searches
      ? Math.round((100 * data.no_results_total) / data.total_searches)
      : 0;

  return (
    <>
      <PageHeader
        title="Relatórios de busca"
        description="O que os clientes procuram no catálogo. As buscas sem resultado mostram peças que faltam cadastrar ou nomes que o cliente usa e o cadastro não tem (vale incluir como código equivalente ou no nome)."
        actions={
          <nav
            aria-label="Período"
            className="flex rounded border border-outline-variant p-0.5"
          >
            {PERIODS.map((d) => (
              <Link
                key={d}
                href={`/admin/relatorios?dias=${d}`}
                aria-current={d === days ? "page" : undefined}
                className={`rounded-sm px-gutter-sm py-1.5 font-label text-label-md ${
                  d === days
                    ? "bg-primary text-on-primary"
                    : "text-on-surface-variant hover:bg-surface-container-low"
                }`}
              >
                {d} dias
              </Link>
            ))}
          </nav>
        }
      />

      {!data ? (
        <p
          role="alert"
          className="rounded bg-error-container p-gutter-md text-on-error-container"
        >
          Não foi possível carregar o relatório.
        </p>
      ) : (
        <>
          <section
            aria-label="Totais do período"
            className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2"
          >
            <div className="flex flex-col rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
              <span className="font-label text-label-lg text-on-surface-variant">
                Buscas nos últimos {days} dias
              </span>
              <span className="font-headline text-display-lg-mobile tabular-nums text-on-surface">
                {formatInt(data.total_searches)}
              </span>
            </div>
            <div className="flex flex-col rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
              <span className="font-label text-label-lg text-on-surface-variant">
                Sem nenhum resultado
              </span>
              <span className="font-headline text-display-lg-mobile tabular-nums text-on-surface">
                {formatInt(data.no_results_total)}
                <span className="ml-gutter-sm font-body text-body-md text-on-surface-variant">
                  ({pct}% das buscas)
                </span>
              </span>
            </div>
          </section>
          <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
            <TermList
              title="Termos mais buscados"
              icon="trending_up"
              tone="text-primary"
              bar="bg-primary"
              terms={data.top_terms}
              empty="Nenhuma busca no período."
            />
            <TermList
              title="Buscas sem resultado"
              icon="search_off"
              tone="text-error"
              bar="bg-error"
              terms={data.no_results}
              empty="Nenhuma busca ficou sem resultado no período."
              noResults
            />
          </div>
        </>
      )}
    </>
  );
}
