"use client";

import { useId, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import type { CartQuote } from "@/lib/api/types";
import { WHATSAPP_NUMBER } from "@/lib/env";
import { formatPhone } from "@/lib/phone";
import { useCart } from "@/lib/stores/cart";
import {
  buildOrderMessage,
  DELIVERY_OPTIONS,
  hasInvalidQty,
  orderLines,
  PAYMENT_OPTIONS,
  whatsappUrl,
} from "@/lib/whatsapp";

import { CartTotals } from "./CartTotals";

const field =
  "h-10 w-full rounded border border-outline-variant bg-surface-container-lowest px-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:outline-none";
const fieldLabel = "font-label text-label-md text-on-surface";

/** Coluna "Opções para finalizar": entrega, pagamento, nome/obra e envio pelo WhatsApp. */
export function CheckoutPanel({
  quote,
  updating,
}: {
  quote?: CartQuote;
  updating: boolean;
}) {
  const checkout = useCart((s) => s.checkout);
  const setCheckout = useCart((s) => s.setCheckout);
  const clear = useCart((s) => s.clear);
  const [sent, setSent] = useState(false);
  const ids = useId();

  const lines = quote ? orderLines(quote) : [];
  const invalid = quote ? hasInvalidQty(quote) : false;
  const ready =
    !!quote && !updating && lines.length > 0 && !invalid && !!WHATSAPP_NUMBER;
  const href = ready
    ? whatsappUrl(WHATSAPP_NUMBER, buildOrderMessage(quote, checkout))
    : undefined;

  let blocker: string | null = null;
  if (!WHATSAPP_NUMBER) blocker = "WhatsApp da loja não configurado.";
  else if (quote && !updating && lines.length === 0)
    blocker = "Nenhuma peça do carrinho pode ir no pedido.";
  else if (invalid) blocker = "Ajuste as quantidades destacadas em vermelho.";

  return (
    <aside
      aria-label="Opções do pedido e envio no WhatsApp"
      className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg lg:sticky lg:top-gutter-md"
    >
      <h2 className="font-headline text-title-lg text-on-surface">
        Opções para finalizar
      </h2>

      <fieldset className="flex flex-col gap-gutter-xs">
        <legend className={`${fieldLabel} mb-gutter-xs`}>
          Como deseja receber?
        </legend>
        {DELIVERY_OPTIONS.map((o) => (
          <label
            key={o.value}
            className={`flex cursor-pointer items-start gap-gutter-sm rounded border p-gutter-sm ${
              checkout.delivery === o.value
                ? "border-primary bg-primary-container/40"
                : "border-outline-variant"
            }`}
          >
            <input
              type="radio"
              name={`${ids}-delivery`}
              value={o.value}
              checked={checkout.delivery === o.value}
              onChange={() => setCheckout({ delivery: o.value })}
              className="mt-1 h-4 w-4 accent-primary"
            />
            <span className="flex flex-col">
              <span className="font-body text-body-md text-on-surface">
                {o.label}
              </span>
              <span className="font-body text-body-sm text-on-surface-variant">
                {o.hint}
              </span>
            </span>
          </label>
        ))}
      </fieldset>

      {checkout.delivery === "entrega" && (
        <label className="flex flex-col gap-1">
          <span className={fieldLabel}>Endereço ou bairro da entrega</span>
          <input
            type="text"
            autoComplete="street-address"
            maxLength={200}
            value={checkout.address}
            onChange={(e) => setCheckout({ address: e.target.value })}
            placeholder="Ex.: Rua das Flores, 120 · Centro"
            className={field}
          />
        </label>
      )}

      <label className="flex flex-col gap-1">
        <span className={fieldLabel}>Forma de pagamento preferida</span>
        <select
          value={checkout.payment}
          onChange={(e) =>
            setCheckout({ payment: e.target.value as typeof checkout.payment })
          }
          className={field}
        >
          {PAYMENT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className={fieldLabel}>Seu nome ou obra (opcional)</span>
        <input
          type="text"
          autoComplete="name"
          maxLength={120}
          value={checkout.name}
          onChange={(e) => setCheckout({ name: e.target.value })}
          placeholder="Ex.: João · Obra Residencial Ipê"
          className={field}
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className={fieldLabel}>Observação (opcional)</span>
        <textarea
          rows={2}
          maxLength={500}
          value={checkout.note}
          onChange={(e) => setCheckout({ note: e.target.value })}
          placeholder="Ex.: preciso até sexta; pode mandar marca equivalente"
          className={`${field} h-auto py-gutter-xs`}
        />
      </label>

      <div className="border-t border-outline-variant pt-gutter-md">
        <CartTotals quote={quote} updating={updating} />
      </div>

      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-disabled={!ready}
        onClick={(e) => {
          if (!ready) e.preventDefault();
          else setSent(true);
        }}
        className={`inline-flex h-12 items-center justify-center gap-gutter-xs rounded px-gutter-md font-label text-label-lg transition-opacity ${
          ready
            ? "bg-success text-on-success hover:opacity-90"
            : "cursor-not-allowed bg-surface-container-high text-on-surface-variant"
        }`}
      >
        <Icon name="chat" className="text-[20px]" />
        Finalizar e enviar no WhatsApp
      </a>
      {blocker && (
        <p role="status" className="font-body text-body-sm text-error">
          {blocker}
        </p>
      )}
      {WHATSAPP_NUMBER && (
        <p className="text-center font-body text-body-sm text-on-surface-variant">
          Abre o WhatsApp da loja: {formatPhone(WHATSAPP_NUMBER)}. A loja
          confirma preço, estoque e prazo antes de fechar.
        </p>
      )}

      {sent && (
        <div
          role="status"
          className="flex flex-col gap-gutter-xs rounded bg-success-container p-gutter-md text-on-success-container"
        >
          <span className="flex items-center gap-gutter-xs font-label text-label-lg">
            <Icon name="check_circle" className="text-[20px]" />
            Pedido aberto no WhatsApp
          </span>
          <span className="font-body text-body-sm">
            É só tocar em enviar na conversa. Depois de enviado, você pode
            esvaziar o carrinho.
          </span>
          <button
            type="button"
            onClick={() => {
              clear();
              setSent(false);
            }}
            className="self-start font-label text-label-md underline"
          >
            Esvaziar carrinho
          </button>
        </div>
      )}
    </aside>
  );
}
