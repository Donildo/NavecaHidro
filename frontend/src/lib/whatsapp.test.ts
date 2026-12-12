import { describe, expect, it } from "vitest";
import type { CartLine, CartQuote } from "@/lib/api/types";
import { EMPTY_CHECKOUT } from "@/lib/stores/cart";
import { buildOrderMessage, hasInvalidQty, orderLines, whatsappUrl } from "./whatsapp";

function line(over: Partial<CartLine> & { sku: string; name?: string; unit?: string; price?: string | null; cnpj?: string | null }): CartLine {
  const { name = "Peça", unit = "UN", price = "10.00", cnpj = null, ...rest } = over;
  return {
    qty: "1",
    status: "ok",
    fractionable: false,
    warnings: [],
    subtotal: price,
    cnpj_subtotal: cnpj,
    product: {
      sku: over.sku,
      name,
      sale_unit: unit,
      price: price == null ? null : { value: price, cnpj_value: cnpj },
    },
    ...rest,
  } as unknown as CartLine;
}

const quote = (lines: CartLine[], over: Partial<CartQuote> = {}): CartQuote => ({
  lines,
  total: "100.00",
  cnpj_total: null,
  has_on_request: false,
  prices_visible: true,
  ...over,
});

describe("mensagem do pedido", () => {
  it("lista as peças com preço público e total", () => {
    const q = quote(
      [
        line({ sku: "ELE-CAB-25-AZ", name: "Cabo Flexível 2,5 mm²", unit: "MT", qty: "10", price: "2.39", subtotal: "23.90" }),
        line({ sku: "HID-JOE-25", name: "Joelho 90", qty: "4", price: "2.35", subtotal: "9.40" }),
      ],
      { total: "33.30" },
    );
    const msg = buildOrderMessage(q, EMPTY_CHECKOUT).replace(/\s/g, " ");
    expect(msg).toContain("1) 10 m · Cabo Flexível 2,5 mm²");
    expect(msg).toContain("SKU ELE-CAB-25-AZ · R$ 2,39/m = R$ 23,90");
    expect(msg).toContain("2) 4 UN · Joelho 90");
    expect(msg).toContain("Total estimado: R$ 33,30");
    expect(msg).toContain("Recebimento: Retirar na loja Naveca");
    expect(msg).toContain("Pagamento: PIX");
  });

  it("revenda vê preço e total CNPJ", () => {
    const q = quote([line({ sku: "A", price: "10.00", cnpj: "8.50", cnpj_subtotal: "8.50" })], {
      cnpj_total: "8.50",
    });
    const msg = buildOrderMessage(q, EMPTY_CHECKOUT).replace(/\s/g, " ");
    expect(msg).toContain("R$ 8,50/UN = R$ 8,50");
    expect(msg).toContain("Total estimado (preço CNPJ): R$ 8,50");
  });

  it("peça fora de linha não entra; sob consulta e encomenda são avisadas", () => {
    const q = quote(
      [
        line({ sku: "OK", warnings: ["encomenda"] }),
        line({ sku: "SC", warnings: ["sob_consulta"] }),
        line({ sku: "FORA", status: "fora_de_linha" }),
      ],
      { has_on_request: true },
    );
    expect(orderLines(q).map((l) => l.sku)).toEqual(["OK", "SC"]);
    const msg = buildOrderMessage(q, EMPTY_CHECKOUT);
    expect(msg).toContain("(sob encomenda)");
    expect(msg).toContain("sob consulta");
    expect(msg).toContain("+ itens sob consulta");
    expect(msg).not.toContain("FORA");
  });

  it("sem preços visíveis a loja informa o total", () => {
    const msg = buildOrderMessage(quote([line({ sku: "A" })], { prices_visible: false, total: null }), EMPTY_CHECKOUT);
    expect(msg).toContain("Total: a loja informa os preços.");
  });

  it("entrega leva endereço, cliente e observação", () => {
    const msg = buildOrderMessage(quote([line({ sku: "A" })]), {
      delivery: "entrega",
      payment: "boleto",
      name: " Obra Silva ",
      address: "Rua A, 10",
      note: "Portão azul",
    });
    expect(msg).toContain("Recebimento: Entrega na obra / endereço");
    expect(msg).toContain("Endereço: Rua A, 10");
    expect(msg).toContain("Pagamento: Boleto / faturado CNPJ");
    expect(msg).toContain("Cliente/obra: Obra Silva");
    expect(msg).toContain("Observação: Portão azul");
  });

  it("endereço não aparece quando é retirada", () => {
    const msg = buildOrderMessage(quote([line({ sku: "A" })]), { ...EMPTY_CHECKOUT, address: "Rua A" });
    expect(msg).not.toContain("Endereço");
  });
});

describe("quantidade inválida", () => {
  it("bloqueia fração abaixo do mínimo", () => {
    expect(hasInvalidQty(quote([line({ sku: "A", warnings: ["abaixo_fracao_minima"] })]))).toBe(true);
    expect(hasInvalidQty(quote([line({ sku: "A", warnings: ["encomenda"] })]))).toBe(false);
  });
});

describe("whatsappUrl", () => {
  it("codifica o texto", () => {
    expect(whatsappUrl("5511999999999", "Olá & tchau")).toBe(
      "https://wa.me/5511999999999?text=Ol%C3%A1%20%26%20tchau",
    );
    expect(whatsappUrl("5511999999999")).toBe("https://wa.me/5511999999999");
  });
});
