import Link from "next/link";

import { StockBadge } from "@/components/catalog/StockBadge";
import { Icon } from "@/components/ui/Icon";
import type { ProductDetail } from "@/lib/api/types";
import { deptIcon, deptTextClass } from "@/lib/departments";
import { formatQty, unitLabel } from "@/lib/format";

import { BuyBox } from "./BuyBox";
import { CompareSection } from "./CompareSection";
import { SpecsSection } from "./SpecsSection";

function Breadcrumb({ product }: { product: ProductDetail }) {
  const { category } = product;
  const dept = category.department;
  return (
    <nav aria-label="Você está em">
      <ol className="flex flex-wrap items-center gap-1 font-label text-label-md text-on-surface-variant">
        <li>
          <Link href="/" className="hover:text-primary hover:underline">
            Catálogo
          </Link>
        </li>
        <li aria-hidden="true">
          <Icon name="chevron_right" className="text-[16px]" />
        </li>
        <li>
          <Link
            href={`/?department=${dept.slug}`}
            className="hover:text-primary hover:underline"
          >
            {dept.name}
          </Link>
        </li>
        <li aria-hidden="true">
          <Icon name="chevron_right" className="text-[16px]" />
        </li>
        <li>
          <Link
            href={`/?department=${dept.slug}&category=${category.slug}`}
            className="hover:text-primary hover:underline"
          >
            {category.name}
          </Link>
        </li>
        <li aria-hidden="true">
          <Icon name="chevron_right" className="text-[16px]" />
        </li>
        <li aria-current="page" className="truncate text-on-surface">
          {product.name}
        </li>
      </ol>
    </nav>
  );
}

const MEDIA_LABEL: Record<string, { label: string; icon: string }> = {
  foto: { label: "Foto", icon: "photo_camera" },
  desenho: { label: "Desenho técnico", icon: "architecture" },
  datasheet: { label: "Datasheet", icon: "description" },
};

function MediaPanel({ product }: { product: ProductDetail }) {
  const photo = product.media.find((m) => m.type === "foto");
  return (
    <div className="flex flex-col gap-gutter-sm">
      <div className="flex h-72 items-center justify-center overflow-hidden rounded-lg border border-outline-variant bg-surface-bright text-on-surface-variant">
        {photo ? (
          // URL vem do cadastro (pode ser de outro domínio): <img> simples, sem otimização.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo.url}
            alt={product.name}
            className="h-full w-full object-contain"
          />
        ) : (
          <Icon
            name={deptIcon(product.category.department.slug)}
            className="text-[96px]"
            label="Sem foto cadastrada"
          />
        )}
      </div>
      <ul className="flex flex-wrap gap-gutter-xs">
        {Object.entries(MEDIA_LABEL).map(([type, { label, icon }]) => {
          const m = product.media.find((x) => x.type === type);
          const cls =
            "inline-flex items-center gap-1 rounded border border-outline-variant px-gutter-sm py-1 font-label text-label-md";
          return (
            <li key={type}>
              {m ? (
                <a
                  href={m.url}
                  target="_blank"
                  rel="noreferrer"
                  className={`${cls} text-on-surface hover:bg-surface-container-low`}
                >
                  <Icon name={icon} className="text-[16px]" />
                  {label}
                </a>
              ) : (
                <span
                  className={`${cls} cursor-not-allowed border-dashed text-on-surface-variant`}
                  title="Ainda não cadastrado"
                >
                  <Icon name={icon} className="text-[16px]" />
                  {label}
                  <span className="sr-only"> (ainda não cadastrado)</span>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function stockLine(p: ProductDetail): string | null {
  const s = p.stock;
  const unit = unitLabel(p.sale_unit);
  if (!s || s.status === "indisponivel") return "Sem estoque no momento";
  if (s.status === "encomenda")
    return s.lead_days
      ? `Prazo de entrega: ${s.lead_days} dias úteis`
      : "Sob encomenda";
  return `${formatQty(s.qty)} ${unit} disponíveis`;
}

function CodesGrid({ product }: { product: ProductDetail }) {
  const ean = product.codes.filter((c) => c.type === "ean");
  const equivalents = product.codes.filter((c) => c.type === "equivalente");
  const items: { label: string; value: React.ReactNode }[] = [
    { label: "SKU interno", value: product.sku },
    { label: "Cód. fabricante", value: product.manufacturer_code ?? "—" },
    {
      label: "EAN",
      value: ean.length ? ean.map((c) => c.value).join(", ") : "—",
    },
  ];
  if (equivalents.length) {
    items.push({
      label: "Equivalentes",
      value: (
        <span className="flex flex-wrap gap-x-gutter-sm">
          {equivalents.map((c) => (
            <Link
              key={c.value}
              href={`/?q=${encodeURIComponent(c.value)}`}
              className="text-primary hover:underline"
            >
              {c.value}
            </Link>
          ))}
        </span>
      ),
    });
  }
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-outline-variant bg-outline-variant sm:grid-cols-4">
      {items.map((i) => (
        <div
          key={i.label}
          className="flex flex-col gap-0.5 bg-surface-container-lowest p-gutter-sm"
        >
          <dt className="font-label text-label-sm text-on-surface-variant">
            {i.label}
          </dt>
          <dd className="break-all font-mono text-mono-sm tabular-nums text-on-surface">
            {i.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

type Props = { product: ProductDetail; replacedSlug?: string };

/** Ficha técnica completa (tela "Ficha técnica e comparador"). */
export function ProductSheet({ product, replacedSlug }: Props) {
  const dept = product.category.department;
  const line = stockLine(product);

  return (
    <article className="flex flex-col gap-section">
      <div className="flex flex-col gap-gutter-md">
        <Breadcrumb product={product} />

        {replacedSlug && (
          <p
            role="status"
            className="flex items-start gap-gutter-xs rounded-lg bg-info-container p-gutter-md font-body text-body-md text-on-info-container"
          >
            <Icon name="swap_horiz" className="text-[20px]" />A peça que você
            abriu saiu de linha. Esta é a substituta indicada pela loja.
          </p>
        )}
        {product.status === "fora_linha" && (
          <p
            role="status"
            className="flex items-start gap-gutter-xs rounded-lg bg-surface-container-high p-gutter-md font-body text-body-md text-on-surface"
          >
            <Icon name="block" className="text-[20px]" />
            Esta peça saiu de linha.
            {product.substitute && (
              <>
                {" "}
                Substituta:{" "}
                <Link
                  href={`/produto/${product.substitute.slug}`}
                  className="text-primary hover:underline"
                >
                  {product.substitute.name}
                </Link>
              </>
            )}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-gutter-xl lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <MediaPanel product={product} />

        <div className="flex flex-col gap-gutter-lg">
          <header className="flex flex-col gap-gutter-xs">
            <span
              className={`font-label text-label-md ${deptTextClass(dept.slug)}`}
            >
              {dept.name} · {product.category.name}
              {product.brand ? ` · ${product.brand}` : ""}
            </span>
            <h1 className="font-headline text-headline-lg text-on-surface">
              {product.name}
            </h1>
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <StockBadge stock={product.stock} />
              {product.status === "lancamento" && (
                <span className="rounded-full bg-secondary-container px-gutter-sm py-0.5 font-label text-label-sm text-on-secondary-container">
                  Lançamento
                </span>
              )}
              {line && (
                <span className="font-body text-body-sm text-on-surface-variant">
                  {line}
                </span>
              )}
            </div>
          </header>

          <CodesGrid product={product} />

          {product.technical_note && (
            <div
              role="note"
              aria-label="Alerta técnico"
              className="flex items-start gap-gutter-sm rounded-lg border border-warning bg-warning-container p-gutter-md text-on-warning-container"
            >
              <Icon name="warning" className="text-[22px]" />
              <div className="flex flex-col gap-0.5">
                <strong className="font-label text-label-lg">
                  Atenção na instalação
                </strong>
                <p className="font-body text-body-md">
                  {product.technical_note}
                </p>
              </div>
            </div>
          )}

          <BuyBox product={product} />
        </div>
      </div>

      <SpecsSection specs={product.specs ?? []} />
      <CompareSection current={product} />
    </article>
  );
}

export function ProductSheetSkeleton() {
  return (
    <div
      className="flex animate-pulse flex-col gap-section"
      aria-busy="true"
      aria-label="Carregando ficha técnica"
    >
      <div className="h-5 w-80 rounded bg-surface-container-low" />
      <div className="grid grid-cols-1 gap-gutter-xl lg:grid-cols-[5fr_7fr]">
        <div className="h-72 rounded-lg bg-surface-container-low" />
        <div className="flex flex-col gap-gutter-md">
          <div className="h-8 w-3/4 rounded bg-surface-container-low" />
          <div className="h-16 rounded bg-surface-container-low" />
          <div className="h-40 rounded-lg bg-surface-container-low" />
        </div>
      </div>
    </div>
  );
}
