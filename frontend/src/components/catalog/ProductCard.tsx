import Link from "next/link";

import { Icon } from "@/components/ui/Icon";
import type { ProductCard as Product } from "@/lib/api/types";
import { deptIcon, deptTextClass } from "@/lib/departments";
import { qtyRules } from "@/lib/quantity";
import { formatBRL, formatQty, unitLabel } from "@/lib/format";
import { CompareToggle } from "@/components/product/CompareToggle";

import { AddToCartButton } from "./AddToCartButton";
import { StockBadge } from "./StockBadge";

function stockNote(p: Product): string | null {
  const s = p.stock;
  if (!s) return null;
  if (s.status === "baixo") return `${formatQty(s.qty)} ${unitLabel(p.sale_unit)} restantes`;
  if (s.status === "encomenda" && s.lead_days) return `Prazo de entrega: ${s.lead_days} dias úteis`;
  return null;
}

function PriceLine({ product }: { product: Product }) {
  const { price } = product;
  if (!price) {
    return (
      <Link href="/login" className="font-label text-label-lg text-primary hover:underline">
        Entre para ver o preço
      </Link>
    );
  }
  if (price.on_request || price.value == null) {
    return <span className="font-headline text-title-lg text-primary">Sob consulta</span>;
  }
  return (
    <span className="flex flex-col">
      <span className="font-headline text-headline-md text-on-surface">{formatBRL(price.value)}</span>
      {price.cnpj_value != null && (
        <span className="font-label text-label-sm text-success">
          CNPJ: {formatBRL(price.cnpj_value)}
        </span>
      )}
    </span>
  );
}

export function ProductCard({ product }: { product: Product }) {
  const dept = product.category.department;
  const specs = Object.values(product.attributes ?? {})
    .filter(Boolean)
    .slice(0, 3)
    .join(" · ");
  const codes = [product.sku, product.manufacturer_code].filter(Boolean).join(" · ");
  const note = stockNote(product);
  const unit = unitLabel(product.sale_unit);
  const href = `/produto/${product.slug}`;

  return (
    <article className="flex h-full flex-col justify-between gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md transition-colors duration-state-change hover:border-outline">
      <div className="flex flex-col gap-gutter-sm">
        <div className="flex items-start justify-between gap-gutter-sm">
          <span
            className={`truncate font-label text-label-sm ${deptTextClass(dept.slug)}`}
          >
            {dept.name} · {product.category.name}
          </span>
          <StockBadge stock={product.stock} />
        </div>

        <Link
          href={href}
          tabIndex={-1}
          aria-hidden="true"
          className="flex h-36 items-center justify-center rounded border border-outline-variant bg-surface-bright text-on-surface-variant"
        >
          <Icon name={deptIcon(dept.slug)} className="text-[40px]" />
        </Link>

        <div className="flex flex-col gap-0.5">
          <h3 className="font-headline text-title-md text-on-surface">
            <Link href={href} className="hover:text-primary hover:underline">
              {product.name}
            </Link>
          </h3>
          <span className="font-mono text-mono-sm tabular-nums text-on-surface-variant">
            SKU: {codes}
          </span>
          {specs && (
            <span className="font-mono text-mono-sm tabular-nums text-on-surface">{specs}</span>
          )}
          {product.technical_note && (
            <span className="line-clamp-2 font-body text-body-sm text-warning dark:text-warning-container">
              <Icon name="warning" className="mr-0.5 text-[14px]" />
              {product.technical_note}
            </span>
          )}
          {note && <span className="font-body text-body-sm text-on-surface-variant">{note}</span>}
        </div>
      </div>

      <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-sm">
        <div className="flex items-baseline justify-between gap-gutter-sm tabular-nums">
          <PriceLine product={product} />
          <span className="text-right font-body text-body-sm text-on-surface-variant">
            {product.price?.on_request ? `Por ${unit}` : unit}
            {product.pack_qty ? ` · Emb. ${product.pack_qty} ${unit}` : ""}
          </span>
        </div>
        <div className="flex items-center justify-between gap-gutter-sm">
          <CompareToggle item={{ id: product.id, slug: product.slug, name: product.name }} />
          <AddToCartButton
            qty={qtyRules(product).min}
            item={{ sku: product.sku, slug: product.slug, name: product.name, unit: product.sale_unit }}
          />
        </div>
      </div>
    </article>
  );
}
