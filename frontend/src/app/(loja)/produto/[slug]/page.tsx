import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";

import {
  ProductSheet,
  ProductSheetSkeleton,
} from "@/components/product/ProductSheet";
import { Icon } from "@/components/ui/Icon";
import { getProductForViewer, getProductMeta } from "@/lib/api/products";

export async function generateMetadata({
  params,
}: PageProps<"/produto/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const meta = await getProductMeta(slug);
  if (!meta) return { title: "Peça não encontrada" };
  const where = `${meta.department} · ${meta.category}${meta.brand ? ` · ${meta.brand}` : ""}`;
  return {
    title: meta.name,
    description: `${meta.name} (${where}). Ficha técnica, códigos e disponibilidade na Naveca.`,
  };
}

export default function ProdutoPage({
  params,
  searchParams,
}: PageProps<"/produto/[slug]">) {
  return (
    <Suspense fallback={<ProductSheetSkeleton />}>
      <Sheet params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Sheet({ params, searchParams }: PageProps<"/produto/[slug]">) {
  const { slug } = await params;
  const { substitui } = await searchParams;
  const result = await getProductForViewer(slug);

  switch (result.kind) {
    case "moved":
      // Peça fora de linha: leva para a substituta avisando o cliente.
      permanentRedirect(
        `/produto/${result.slug}?substitui=${encodeURIComponent(slug)}`,
      );
    case "not_found":
      notFound();
    case "error":
      return (
        <p
          role="alert"
          className="flex items-center gap-gutter-sm rounded border border-error bg-error-container p-gutter-md font-body text-body-md text-on-error-container"
        >
          <Icon name="cloud_off" className="text-[20px]" />
          Não foi possível carregar esta peça agora. Tente novamente em
          instantes.
        </p>
      );
    case "ok":
      return (
        <ProductSheet
          product={result.product}
          replacedSlug={typeof substitui === "string" ? substitui : undefined}
        />
      );
  }
}
