"use client";

import Link from "next/link";

import { Icon } from "@/components/ui/Icon";
import type { CartLine } from "@/lib/api/types";
import { deptIcon } from "@/lib/departments";
import { formatBRL, formatQty, unitLabel } from "@/lib/format";
import { qtyRules } from "@/lib/quantity";
import { type CartItem, useCart } from "@/lib/stores/cart";

import { QtyStepper } from "./QtyStepper";

/** Texto de cada aviso que o backend manda em warnings. */
export function warningText(code: string, line: CartLine): string {
  const p = line.product;
  const unit = unitLabel(p?.sale_unit ?? "UN");
  switch (code) {
    case "sob_consulta":
      return "Preço sob consulta: a loja informa no WhatsApp.";
    case "sem_estoque":
      return "Sem estoque agora: a loja confirma o prazo.";
    case "estoque_insuficiente":
      return `Temos ${formatQty(p?.stock?.qty)} ${unit} em estoque; o restante a loja confirma.`;
    case "encomenda":
      return p?.stock?.lead_days
        ? `Sob encomenda: ${p.stock.lead_days} dias úteis.`
        : "Sob encomenda: a loja confirma o prazo.";
    case "abaixo_fracao_minima":
      return `Quantidade mínima: ${formatQty(line.min_fraction)} ${unit}.`;
    case "nao_fraciona":
      return "Vendido só em quantidade inteira.";
    default:
      return code;
  }
}

const BLOCKING = new Set(["abaixo_fracao_minima", "nao_fraciona"]);

type Props = {
  item: CartItem;
  line?: CartLine;
  /** Preço CNPJ no subtotal (revenda). */
  cnpj: boolean;
  compact?: boolean;
  onNavigate?: () => void;
};

export function CartLineRow({
  item,
  line,
  cnpj,
  compact = false,
  onNavigate,
}: Props) {
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const replace = useCart((s) => s.replace);
  const p = line?.product;
  const unit = unitLabel(p?.sale_unit ?? item.unit);
  const href = `/produto/${p?.slug ?? item.slug}`;

  const removeBtn = (
    <button
      type="button"
      onClick={() => remove(item.sku)}
      className="rounded p-1 text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
    >
      <Icon
        name="delete"
        className="text-[20px]"
        label={`Remover ${item.name} do carrinho`}
      />
    </button>
  );

  // Peça que saiu de linha ou sumiu do catálogo: não entra no pedido.
  if (line && line.status !== "ok") {
    const sub = line.substitute;
    return (
      <li className="flex flex-wrap items-center justify-between gap-gutter-sm bg-surface-container-low p-gutter-md">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="font-body text-title-sm text-on-surface line-through decoration-on-surface-variant">
            {item.name}
          </span>
          <span role="status" className="font-body text-body-sm text-error">
            {line.status === "fora_linha"
              ? "Saiu de linha: não vai no pedido."
              : "Não está mais no catálogo: não vai no pedido."}
          </span>
        </div>
        <div className="flex items-center gap-gutter-xs">
          {sub && (
            <button
              type="button"
              onClick={() =>
                replace(item.sku, {
                  sku: sub.sku,
                  slug: sub.slug,
                  name: sub.name,
                  unit: item.unit,
                })
              }
              className="inline-flex items-center gap-1 rounded border border-primary px-gutter-sm py-1 font-label text-label-md text-primary hover:bg-primary-container"
            >
              <Icon name="swap_horiz" className="text-[16px]" />
              Trocar por {sub.name}
            </button>
          )}
          {removeBtn}
        </div>
      </li>
    );
  }

  const price = p?.price;
  const unitPrice = cnpj ? (price?.cnpj_value ?? price?.value) : price?.value;
  const subtotal = cnpj ? line?.cnpj_subtotal : line?.subtotal;
  const warnings = line?.warnings ?? [];

  return (
    <li className="flex flex-col gap-gutter-xs p-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div
          className={`flex min-w-0 items-center gap-gutter-sm ${compact ? "" : "min-w-[220px] flex-1"}`}
        >
          {!compact && (
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded border border-outline-variant bg-surface-bright text-on-surface-variant">
              <Icon
                name={deptIcon(p?.category.department.slug ?? "")}
                className="text-[24px]"
              />
            </span>
          )}
          <div className="flex min-w-0 flex-col">
            <Link
              href={href}
              onClick={onNavigate}
              className="font-body text-title-sm text-on-surface hover:text-primary hover:underline"
            >
              {item.name}
            </Link>
            <span className="font-mono text-mono-sm tabular-nums text-on-surface-variant">
              {item.sku}
              {unitPrice != null && ` · ${formatBRL(unitPrice)} / ${unit}`}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-gutter-sm">
          <QtyStepper
            value={item.qty}
            rules={qtyRules(line)}
            onChange={(q) => setQty(item.sku, q)}
            name={item.name}
            unit={unit}
            disabled={!line}
            size={compact ? "sm" : "md"}
          />
          <span className="w-24 text-right font-headline text-title-md tabular-nums text-on-surface">
            {!line ? (
              <span className="inline-block h-4 w-16 animate-pulse rounded bg-surface-container" />
            ) : !price ? (
              "—"
            ) : subtotal != null ? (
              formatBRL(subtotal)
            ) : (
              <span className="font-label text-label-md text-primary">
                Sob consulta
              </span>
            )}
          </span>
          {removeBtn}
        </div>
      </div>

      {warnings.filter((w) => w !== "sob_consulta").length > 0 && (
        <ul className="flex flex-col gap-0.5">
          {warnings
            .filter((w) => w !== "sob_consulta")
            .map((w) => (
              <li
                key={w}
                className={`flex items-center gap-1 font-body text-body-sm ${BLOCKING.has(w) ? "text-error" : "text-on-surface-variant"}`}
              >
                <Icon
                  name={BLOCKING.has(w) ? "error" : "info"}
                  className="text-[14px]"
                />
                {warningText(w, line!)}
              </li>
            ))}
        </ul>
      )}
    </li>
  );
}
