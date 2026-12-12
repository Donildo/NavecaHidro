import { describe, expect, it } from "vitest";
import { formatBRL, formatQty, unitLabel } from "./format";
import { formatPhone } from "./phone";

// O Intl usa espaço não separável entre "R$" e o número.
const brl = (s: string) => s.replace(/\s/g, " ");

describe("formatBRL", () => {
  it("aceita o decimal em texto que vem da API", () => {
    expect(brl(formatBRL("48.90"))).toBe("R$ 48,90");
    expect(brl(formatBRL("1800"))).toBe("R$ 1.800,00");
    expect(brl(formatBRL(2.39))).toBe("R$ 2,39");
  });

  it("sem preço mostra travessão", () => {
    expect(formatBRL(null)).toBe("—");
    expect(formatBRL(undefined)).toBe("—");
    expect(formatBRL("")).toBe("—");
    expect(formatBRL("abc")).toBe("—");
  });
});

describe("formatQty", () => {
  it("usa vírgula e no máximo 2 casas", () => {
    expect(formatQty("7.500")).toBe("7,5");
    expect(formatQty(1250)).toBe("1.250");
    expect(formatQty("0.333")).toBe("0,33");
  });

  it("vazio ou inválido vira 0", () => {
    expect(formatQty(null)).toBe("0");
    expect(formatQty("x")).toBe("0");
  });
});

describe("unitLabel", () => {
  it("traduz as unidades conhecidas e mantém as outras", () => {
    expect(unitLabel("MT")).toBe("m");
    expect(unitLabel("BR")).toBe("barra");
    expect(unitLabel("UN")).toBe("UN");
    expect(unitLabel("GL")).toBe("GL");
  });
});

describe("formatPhone", () => {
  it("formata celular e fixo com ou sem DDI", () => {
    expect(formatPhone("5511999999999")).toBe("(11) 99999-9999");
    expect(formatPhone("1133334444")).toBe("(11) 3333-4444");
  });

  it("número fora do padrão fica como está", () => {
    expect(formatPhone("123")).toBe("123");
  });
});
