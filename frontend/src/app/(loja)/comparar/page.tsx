import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { CompareTable } from "@/components/product/CompareTable";
import { Icon } from "@/components/ui/Icon";
import { userApi } from "@/lib/api/server";
import { MAX_COMPARE } from "@/lib/compare";

export const metadata: Metadata = { title: "Comparar peças" };

export default function CompararPage({ searchParams }: PageProps<"/comparar">) {
  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-on-surface">
          Comparar peças
        </h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Até {MAX_COMPARE} peças lado a lado. As linhas destacadas mostram o
          que muda entre elas.
        </p>
      </div>
      <Suspense
        fallback={
          <div
            className="h-96 animate-pulse rounded-lg bg-surface-container-low"
            aria-busy="true"
          />
        }
      >
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function parseIds(raw: string | string[] | undefined): number[] {
  const text = Array.isArray(raw) ? raw.join(",") : (raw ?? "");
  const ids = text
    .split(",")
    .map((x) => Number(x.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
  return [...new Set(ids)].slice(0, MAX_COMPARE);
}

async function Results({
  searchParams,
}: Pick<PageProps<"/comparar">, "searchParams">) {
  const ids = parseIds((await searchParams).ids);
  if (!ids.length) return <Empty />;

  const api = await userApi();
  const { data, error } = await api.GET("/catalog/compare", {
    params: { query: { ids: ids.join(",") } },
    cache: "no-store",
  });
  if (error || !data) {
    return (
      <p
        role="alert"
        className="rounded border border-error bg-error-container p-gutter-md font-body text-body-md text-on-error-container"
      >
        Não foi possível carregar a comparação agora. Tente novamente em
        instantes.
      </p>
    );
  }
  if (!data.length) return <Empty />;
  // Mantém a ordem em que o cliente marcou as peças.
  const products = ids.flatMap((id) => data.filter((p) => p.id === id));
  return <CompareTable products={products} syncUrl />;
}

function Empty() {
  return (
    <div className="flex flex-col items-center gap-gutter-md rounded-lg border border-dashed border-outline-variant py-gutter-xl text-center">
      <Icon name="compare_arrows" className="text-[32px] text-primary" />
      <p className="max-w-md font-body text-body-lg text-on-surface-variant">
        Nenhuma peça selecionada. No catálogo, marque{" "}
        <strong className="text-on-surface">Comparar</strong> em duas ou mais
        peças.
      </p>
      <Link
        href="/"
        className="font-label text-label-lg text-primary hover:underline"
      >
        Ir para o catálogo
      </Link>
    </div>
  );
}
