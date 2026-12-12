import { describe, expect, it } from "vitest";
import { clampQty, qtyRules } from "./quantity";

describe("qtyRules", () => {
  it("peça inteira: mínimo 1, passo 1", () => {
    expect(qtyRules({ fractionable: false })).toEqual({ min: 1, step: 1, decimals: false });
    expect(qtyRules(null)).toEqual({ min: 1, step: 1, decimals: false });
  });

  it("cabo vendido por metro com mínimo de 5 m anda de 1 em 1", () => {
    expect(qtyRules({ fractionable: true, min_fraction: "5.000" })).toEqual({
      min: 5,
      step: 1,
      decimals: true,
    });
  });

  it("fração menor que 1 vira o próprio passo", () => {
    expect(qtyRules({ fractionable: true, min_fraction: "0.5" })).toEqual({
      min: 0.5,
      step: 0.5,
      decimals: true,
    });
  });

  it("fracionável sem mínimo informado usa 0,1", () => {
    expect(qtyRules({ fractionable: true, min_fraction: null }).min).toBe(0.1);
  });
});

describe("clampQty", () => {
  const inteira = qtyRules({ fractionable: false });
  const metro = qtyRules({ fractionable: true, min_fraction: "5" });

  it("arredonda peça inteira", () => {
    expect(clampQty(2.6, inteira)).toBe(3);
  });

  it("mantém até 2 casas em peça fracionada", () => {
    expect(clampQty(7.456, metro)).toBe(7.46);
  });

  it("nunca fica abaixo do mínimo", () => {
    expect(clampQty(0, inteira)).toBe(1);
    expect(clampQty(2, metro)).toBe(5);
  });

  it("valor inválido volta ao mínimo", () => {
    expect(clampQty(Number.NaN, metro)).toBe(5);
    expect(clampQty(Number.POSITIVE_INFINITY, inteira)).toBe(1);
  });
});
