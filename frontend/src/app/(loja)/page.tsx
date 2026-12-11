import Link from "next/link";
import { Suspense } from "react";

import { ActiveFilters } from "@/components/catalog/ActiveFilters";
import { FilterPanel } from "@/components/catalog/FilterPanel";
import { Pagination } from "@/components/catalog/Pagination";
import { ProductCard } from "@/components/catalog/ProductCard";
import { SortSelect } from "@/components/catalog/SortSelect";
import { Icon } from "@/components/ui/Icon";
import { publicApi, userApi } from "@/lib/api/server";
import {
  type CatalogQuery,
  catalogHref,
  EMPTY_QUERY,
  hasActiveFilters,
  parseCatalogQuery,
  toApiQueryString,
} from "@/lib/catalog-query";

export default function CatalogPage({ searchParams }: PageProps<"/">) {
  // searchParams só é lido dentro do Suspense: o resto da página sai pronto do build.
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <Catalog searchParams={searchParams} />
    </Suspense>
  );
}

async function Catalog({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const query = parseCatalogQuery(await searchParams);
  const api = await userApi(); // com o cookie de login: o preço depende do perfil

  const [products, filters] = await Promise.all([
    api.GET("/catalog/products", {
      querySerializer: () => toApiQueryString(query),
      cache: "no-store",
    }),
    publicApi.GET("/catalog/filters", {
      params: {
        query: {
          q: query.q || undefined,
          department: query.department || undefined,
          category: query.category || undefined,
        },
      },
      cache: "no-store",
    }),
  ]);

  if (!products.data || !filters.data) return <ApiError />;

  const { items, total } = products.data;
  const filtering = hasActiveFilters(query);

  return (
    <div className="flex flex-col gap-section">
      {!filtering && <Hero />}

      <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12">
        <aside className="lg:sticky lg:top-24 lg:col-span-3">
          <FilterPanel filters={filters.data} query={query} />
        </aside>

        <section className="flex flex-col gap-gutter-md lg:col-span-9" aria-labelledby="resultado">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm">
            <div className="flex items-baseline gap-gutter-sm">
              <h1 id="resultado" className="font-headline text-title-md text-on-surface">
                {query.q ? "Resultado da busca" : "Catálogo de Peças"}
              </h1>
              <span
                className="font-body text-body-sm tabular-nums text-on-surface-variant"
                role="status"
              >
                {total} {total === 1 ? "peça encontrada" : "peças encontradas"}
              </span>
            </div>
            <SortSelect query={query} />
          </div>

          <ActiveFilters
            query={query}
            filters={filters.data}
            categoryName={items.find((p) => p.category.slug === query.category)?.category.name}
          />

          {items.length ? (
            <ul className="grid grid-cols-1 items-stretch gap-gutter-md md:grid-cols-2 xl:grid-cols-3">
              {items.map((p) => (
                <li key={p.id}>
                  <ProductCard product={p} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState query={query} />
          )}

          <Pagination query={query} total={total} />
        </section>
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section className="rounded-lg bg-primary px-gutter-xl py-gutter-lg text-on-primary">
      <h2 className="font-display text-display-lg-mobile md:text-display-lg">
        Peças de Elétrica e Hidráulica para sua obra
      </h2>
      <p className="mt-gutter-sm max-w-2xl font-body text-body-lg opacity-90">
        Escolha os materiais, adicione ao carrinho e envie o pedido direto para nossa equipe pelo
        WhatsApp.
      </p>
    </section>
  );
}

function EmptyState({ query }: { query: CatalogQuery }) {
  return (
    <div className="flex flex-col items-center gap-gutter-sm rounded-lg border border-dashed border-outline-variant bg-surface-container-lowest px-gutter-lg py-gutter-xl text-center">
      <Icon name="search_off" className="text-[40px] text-on-surface-variant" />
      <h2 className="font-headline text-headline-sm">Nenhuma peça encontrada</h2>
      <p className="max-w-md font-body text-body-md text-on-surface-variant">
        {query.q
          ? `Não encontramos nada para “${query.q}” com esses filtros. Tente outro termo, um código do fabricante ou uma medida.`
          : "Nenhuma peça corresponde a esses filtros."}
      </p>
      <div className="mt-gutter-xs flex flex-wrap justify-center gap-gutter-sm">
        <Link
          href={catalogHref(EMPTY_QUERY, { q: query.q })}
          className="inline-flex h-10 items-center rounded border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-lg hover:bg-surface-container-low"
        >
          Limpar filtros
        </Link>
        <Link
          href="/nao-achou"
          className="inline-flex h-10 items-center gap-gutter-xs rounded bg-secondary px-gutter-md font-label text-label-lg text-on-secondary hover:bg-secondary-container hover:text-on-secondary-container"
        >
          <Icon name="help_outline" className="text-[18px]" />
          Pedir para a loja localizar
        </Link>
      </div>
    </div>
  );
}

function ApiError() {
  return (
    <p
      role="alert"
      className="flex items-center gap-gutter-sm rounded border border-error bg-error-container p-gutter-md font-body text-body-md text-on-error-container"
    >
      <Icon name="cloud_off" className="text-[20px]" />
      Não foi possível carregar o catálogo agora. Tente novamente em instantes.
    </p>
  );
}

function CatalogSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-12" aria-busy="true">
      <span className="sr-only">Carregando o catálogo…</span>
      <div className="h-96 animate-pulse rounded-lg bg-surface-container lg:col-span-3" />
      <div className="flex flex-col gap-gutter-md lg:col-span-9">
        <div className="h-12 animate-pulse rounded-lg bg-surface-container" />
        <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-[380px] animate-pulse rounded-lg bg-surface-container" />
          ))}
        </div>
      </div>
    </div>
  );
}
