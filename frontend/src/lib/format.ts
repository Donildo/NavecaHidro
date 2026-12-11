const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const qty = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

/** "48.90" (a API manda decimais como texto) -> "R$ 48,90". */
export function formatBRL(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? brl.format(n) : "—";
}

export function formatQty(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "0";
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? qty.format(n) : "0";
}

/** Unidades de venda como aparecem para o cliente. */
const UNIT_LABELS: Record<string, string> = {
  UN: "UN",
  MT: "m",
  RL: "RL",
  CX: "CX",
  PCT: "PCT",
  KG: "kg",
  BR: "barra",
  KIT: "KIT",
  CJ: "CJ",
  LT: "L",
};

export function unitLabel(unit: string): string {
  return UNIT_LABELS[unit] ?? unit;
}
