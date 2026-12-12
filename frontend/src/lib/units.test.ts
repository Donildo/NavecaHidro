import { describe, expect, it } from "vitest";
import { awgFor, convertPressureText, parseBar } from "./units";

describe("pressão", () => {
  it("lê bar com ponto ou vírgula", () => {
    expect(parseBar("16 bar (PN16)")).toBe(16);
    expect(parseBar("Pressão 2,5 bar")).toBe(2.5);
    expect(parseBar("PN16")).toBeNull();
  });

  it("converte só o trecho em bar e mantém o resto", () => {
    expect(convertPressureText("16 bar (PN16)", "PSI")).toBe("232,1 PSI (PN16)");
    expect(convertPressureText("275 bar", "kgf/cm²")).toBe("280,4 kgf/cm²");
    expect(convertPressureText("16 bar", "bar")).toBe("16 bar");
  });

  it("texto sem bar não muda", () => {
    expect(convertPressureText("1/2\" (DN12)", "PSI")).toBe("1/2\" (DN12)");
  });
});

describe("bitola", () => {
  it("mm² da tabela vira AWG", () => {
    expect(awgFor("2,5 mm²")).toBe("14 AWG");
    expect(awgFor("120 mm²")).toBe("4/0 AWG");
  });

  it("fora da tabela não inventa equivalência", () => {
    expect(awgFor("3 mm²")).toBeNull();
    expect(awgFor("25 mm")).toBeNull();
  });
});
