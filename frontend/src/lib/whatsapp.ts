import type { CartLine, CartQuote } from "@/lib/api/types";
import { formatBRL, formatQty, unitLabel } from "@/lib/format";
import type { Checkout, Delivery, Payment } from "@/lib/stores/cart";

export const DELIVERY_OPTIONS: {
  value: Delivery;
  label: string;
  hint: string;
}[] = [
  {
    value: "retirada",
    label: "Retirar na loja Naveca",
    hint: "Grátis · separamos em até 1h",
  },
  {
    value: "entrega",
    label: "Entrega na obra / endereço",
    hint: "Frete e prazo combinados no WhatsApp",
  },
];

export const PAYMENT_OPTIONS: { value: Payment; label: string }[] = [
  { value: "pix", label: "PIX" },
  { value: "cartao", label: "Cartão (na loja ou na entrega)" },
  { value: "boleto", label: "Boleto / faturado CNPJ" },
];

const label = <T extends string>(opts: { value: T; label: string }[], v: T) =>
  opts.find((o) => o.value === v)?.label ?? v;

/** O revendedor paga o preço CNPJ; os demais, o público. */
export function usesCnpj(quote: CartQuote): boolean {
  return quote.cnpj_total != null;
}

/** Linhas que entram no pedido (peça fora de linha ou removida do catálogo fica de fora). */
export function orderLines(quote: CartQuote): CartLine[] {
  return quote.lines.filter((l) => l.status === "ok" && l.product);
}

/** Quantidade que precisa ser corrigida antes de enviar. */
export function hasInvalidQty(quote: CartQuote): boolean {
  return orderLines(quote).some((l) =>
    l.warnings.some(
      (w) => w === "abaixo_fracao_minima" || w === "nao_fraciona",
    ),
  );
}

function lineText(l: CartLine, i: number, cnpj: boolean): string {
  const p = l.product!;
  const unit = unitLabel(p.sale_unit);
  const head = `${i + 1}) ${formatQty(l.qty)} ${unit} · ${p.name}`;
  const unitPrice = cnpj
    ? (p.price?.cnpj_value ?? p.price?.value)
    : p.price?.value;
  const subtotal = cnpj ? l.cnpj_subtotal : l.subtotal;

  let price: string;
  if (!p.price) price = "preço a informar";
  else if (l.warnings.includes("sob_consulta") || unitPrice == null)
    price = "sob consulta";
  else price = `${formatBRL(unitPrice)}/${unit} = ${formatBRL(subtotal)}`;

  const notes: string[] = [];
  if (l.warnings.includes("encomenda")) notes.push("sob encomenda");
  if (
    l.warnings.includes("sem_estoque") ||
    l.warnings.includes("estoque_insuficiente")
  ) {
    notes.push("confirmar estoque");
  }
  const extra = notes.length ? ` (${notes.join(", ")})` : "";
  return `${head}\n   SKU ${p.sku} · ${price}${extra}`;
}

/** Texto do pedido enviado ao WhatsApp da loja. */
export function buildOrderMessage(
  quote: CartQuote,
  checkout: Checkout,
): string {
  const cnpj = usesCnpj(quote);
  const lines = orderLines(quote).map((l, i) => lineText(l, i, cnpj));
  const out = ["Olá, Naveca! Quero fazer este pedido:", "", ...lines, ""];

  if (quote.prices_visible && quote.total != null) {
    const total = cnpj ? quote.cnpj_total : quote.total;
    const suffix = quote.has_on_request ? " + itens sob consulta" : "";
    out.push(
      `Total estimado${cnpj ? " (preço CNPJ)" : ""}: ${formatBRL(total)}${suffix}`,
    );
  } else {
    out.push("Total: a loja informa os preços.");
  }
  out.push(`Recebimento: ${label(DELIVERY_OPTIONS, checkout.delivery)}`);
  if (checkout.delivery === "entrega" && checkout.address.trim()) {
    out.push(`Endereço: ${checkout.address.trim()}`);
  }
  out.push(`Pagamento: ${label(PAYMENT_OPTIONS, checkout.payment)}`);
  if (checkout.name.trim()) out.push(`Cliente/obra: ${checkout.name.trim()}`);
  if (checkout.note.trim()) out.push(`Observação: ${checkout.note.trim()}`);
  return out.join("\n");
}

export function whatsappUrl(number: string, text?: string): string {
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
