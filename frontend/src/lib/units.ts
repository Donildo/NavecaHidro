/**
 * Conversões técnicas da ficha (RF13).
 *
 * Só convertemos o que tem equivalência exata ou tabela padronizada:
 * - pressão: bar <-> PSI <-> kgf/cm² (física, exata);
 * - bitola: mm² -> AWG (tabela de equivalência comercial, aproximada).
 * Diâmetro em polegada <-> DN/mm NÃO é convertido automaticamente: a equivalência muda
 * entre linhas (soldável, roscável, PPR...), e um valor errado aqui levaria a compra errada.
 */

export const PRESSURE_UNITS = ["bar", "PSI", "kgf/cm²"] as const;
export type PressureUnit = (typeof PRESSURE_UNITS)[number];

const FROM_BAR: Record<PressureUnit, number> = {
  bar: 1,
  PSI: 14.5038,
  "kgf/cm²": 1.01972,
};

const BAR_RE = /(\d+(?:[.,]\d+)?)\s*bar\b/i;

/** "16 bar (PN16)" -> 16. Devolve null se o texto não tiver pressão em bar. */
export function parseBar(text: string): number | null {
  const m = text.match(BAR_RE);
  return m ? Number(m[1].replace(",", ".")) : null;
}

const nf = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** Troca só o trecho "N bar" do texto, mantendo o resto ("16 bar (PN16)" -> "232 PSI (PN16)"). */
export function convertPressureText(text: string, unit: PressureUnit): string {
  if (unit === "bar") return text;
  return text.replace(BAR_RE, (_, n: string) => {
    const bar = Number(n.replace(",", "."));
    return `${nf.format(bar * FROM_BAR[unit])} ${unit}`;
  });
}

// Seção nominal (mm²) -> AWG mais próximo, conforme tabelas comerciais de condutores.
const MM2_TO_AWG: [number, string][] = [
  [0.5, "20"],
  [0.75, "18"],
  [1, "17"],
  [1.5, "16"],
  [2.5, "14"],
  [4, "12"],
  [6, "10"],
  [10, "8"],
  [16, "6"],
  [25, "4"],
  [35, "2"],
  [50, "1"],
  [70, "2/0"],
  [95, "3/0"],
  [120, "4/0"],
];

/** "2,5 mm²" -> "14 AWG" (só para seções da tabela). */
export function awgFor(text: string): string | null {
  const m = text.match(/(\d+(?:[.,]\d+)?)\s*mm²/);
  if (!m) return null;
  const mm2 = Number(m[1].replace(",", "."));
  const hit = MM2_TO_AWG.find(([v]) => v === mm2);
  return hit ? `${hit[1]} AWG` : null;
}
