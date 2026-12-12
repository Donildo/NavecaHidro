"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";

import { StockBadge } from "@/components/catalog/StockBadge";
import { Icon } from "@/components/ui/Icon";
import type { ProductDetail } from "@/lib/api/types";
import { formatBRL, formatQty, unitLabel } from "@/lib/format";
import { compareHref, useCompare } from "@/lib/stores/compare";
import { ScrollArea } from "@/components/ui/ScrollArea";

type Row = {
  key: string;
  label: string;
  cells: React.ReactNode[];
  texts: string[];
};

function priceText(p: ProductDetail): string {
  if (!p.price) return "Entre para ver";
  if (p.price.on_request || p.price.value == null) return "Sob consulta";
  const cnpj =
    p.price.cnpj_value != null
      ? ` (CNPJ: ${formatBRL(p.price.cnpj_value)})`
      : "";
  return `${formatBRL(p.price.value)}${cnpj}`;
}

function stockText(p: ProductDetail): string {
  const s = p.stock;
  if (!s) return "indisponivel";
  if (s.status === "encomenda") return `encomenda ${s.lead_days ?? ""}`;
  return `${s.status} ${formatQty(s.qty)}`;
}

function buildRows(products: ProductDetail[]): Row[] {
  const text = (
    key: string,
    label: string,
    get: (p: ProductDetail) => string,
  ): Row => {
    const texts = products.map(get);
    return { key, label, texts, cells: texts };
  };

  const rows: Row[] = [
    text("codigo", "SKU · Fabricante", (p) =>
      [p.sku, p.manufacturer_code].filter(Boolean).join(" · "),
    ),
    text(
      "categoria",
      "Categoria",
      (p) => `${p.category.department.name} · ${p.category.name}`,
    ),
    text("marca", "Marca", (p) => p.brand ?? "—"),
    text("preco", "Preço", priceText),
    {
      key: "estoque",
      label: "Estoque",
      texts: products.map(stockText),
      cells: products.map((p) => (
        <span key={p.id} className="flex flex-col items-start gap-0.5">
          <StockBadge stock={p.stock} />
          {p.stock &&
            p.stock.status !== "indisponivel" &&
            p.stock.status !== "encomenda" && (
              <span className="text-on-surface-variant">
                {formatQty(p.stock.qty)} {unitLabel(p.sale_unit)}
              </span>
            )}
        </span>
      )),
    },
    text("venda", "Unidade de venda", (p) => {
      const u = unitLabel(p.sale_unit);
      return p.pack_qty ? `${u} · Emb. ${p.pack_qty} ${u}` : u;
    }),
  ];

  // Especificações: união dos rótulos, na ordem em que aparecem.
  const labels = new Map<string, string>();
  for (const p of products)
    for (const s of p.specs ?? [])
      if (!labels.has(s.key)) labels.set(s.key, s.label);
  for (const [key, label] of labels) {
    rows.push(
      text(
        `spec-${key}`,
        label,
        (p) => p.specs?.find((s) => s.key === key)?.value ?? "—",
      ),
    );
  }
  return rows;
}

type Props = {
  products: ProductDetail[];
  /** Coluna fixa (a peça da ficha), sem botão de remover. */
  pinnedId?: number;
  /** Na página /comparar, remover também atualiza ?ids= na URL. */
  syncUrl?: boolean;
};

/** Tabela lado a lado. Linhas com valores diferentes ficam destacadas. */
export function CompareTable({ products, pinnedId, syncUrl = false }: Props) {
  const [onlyDiff, setOnlyDiff] = useState(false);
  const remove = useCompare((s) => s.remove);
  const router = useRouter();
  const toggleId = useId();

  const rows = buildRows(products);
  const differs = (r: Row) => new Set(r.texts).size > 1;
  const visible = onlyDiff ? rows.filter(differs) : rows;

  function onRemove(id: number) {
    remove(id);
    if (syncUrl) {
      const rest = products.filter((p) => p.id !== id).map((p) => p.id);
      router.replace(rest.length ? compareHref(rest) : "/comparar", {
        scroll: false,
      });
    }
  }

  return (
    <div className="flex flex-col gap-gutter-sm">
      {products.length > 1 && (
        <label
          htmlFor={toggleId}
          className="flex cursor-pointer items-center gap-gutter-xs self-start"
        >
          <input
            id={toggleId}
            type="checkbox"
            checked={onlyDiff}
            onChange={(e) => setOnlyDiff(e.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          <span className="font-label text-label-md text-on-surface">
            Mostrar só o que muda
          </span>
        </label>
      )}

      <ScrollArea label="Tabela de comparação">
        <table className="w-full min-w-[640px] border-collapse text-left">
          <caption className="sr-only">
            Comparação de {products.length} peças. Linhas destacadas têm valores
            diferentes.
          </caption>
          <thead>
            <tr className="bg-surface-container-low">
              <th
                scope="col"
                className="sticky left-0 z-10 w-44 bg-surface-container-low p-gutter-sm font-label text-label-md text-on-surface-variant"
              >
                Peça
              </th>
              {products.map((p) => (
                <th
                  key={p.id}
                  scope="col"
                  className="min-w-48 p-gutter-sm align-top"
                >
                  <div className="flex items-start justify-between gap-gutter-xs">
                    <Link
                      href={`/produto/${p.slug}`}
                      className="font-headline text-title-sm text-on-surface hover:text-primary hover:underline"
                    >
                      {p.name}
                    </Link>
                    {p.id === pinnedId ? (
                      <span className="shrink-0 rounded-full bg-primary-container px-gutter-xs font-label text-label-sm text-on-primary-container">
                        Esta peça
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onRemove(p.id)}
                        className="shrink-0 rounded-full p-0.5 text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                      >
                        <Icon
                          name="close"
                          className="text-[18px]"
                          label={`Remover ${p.name} da comparação`}
                        />
                      </button>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => {
              const diff = products.length > 1 && differs(r);
              return (
                <tr
                  key={r.key}
                  data-diff={diff || undefined}
                  className={`border-t border-outline-variant bg-surface-container-lowest`}
                >
                  <th
                    scope="row"
                    className={`sticky left-0 z-10 p-gutter-sm font-label text-label-md text-on-surface-variant ${diff ? "bg-warning-container" : "bg-surface-container-lowest"}`}
                  >
                    {r.label}
                    {diff && <span className="sr-only"> (diferente)</span>}
                  </th>
                  {r.cells.map((c, i) => (
                    <td
                      key={products[i].id}
                      className="p-gutter-sm font-mono text-mono-sm tabular-nums text-on-surface"
                    >
                      {c}
                    </td>
                  ))}
                </tr>
              );
            })}
            {visible.length === 0 && (
              <tr>
                <td
                  colSpan={products.length + 1}
                  className="p-gutter-md font-body text-body-md text-on-surface-variant"
                >
                  Nenhuma diferença entre as peças nas informações cadastradas.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </ScrollArea>
    </div>
  );
}
