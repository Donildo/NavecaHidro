/**
 * Regras de quantidade de venda, iguais na ficha e no carrinho.
 * Peça fracionável (cabo, mangueira) aceita decimais a partir da fração mínima;
 * os botões + e − andam de 1 em 1 (ou da própria fração, se ela for menor que 1).
 */
export type QtyRules = { min: number; step: number; decimals: boolean };

type Fractionable = { fractionable?: boolean; min_fraction?: string | null };

export function qtyRules(p: Fractionable | null | undefined): QtyRules {
  if (!p?.fractionable) return { min: 1, step: 1, decimals: false };
  const min = Number(p.min_fraction ?? "") || 0.1;
  return { min, step: min < 1 ? min : 1, decimals: true };
}

/** Arredonda a 2 casas (o backend recusa mais que isso) e respeita o mínimo. */
export function clampQty(value: number, rules: QtyRules): number {
  if (!Number.isFinite(value)) return rules.min;
  const v = rules.decimals ? Math.round(value * 100) / 100 : Math.round(value);
  return Math.max(rules.min, v);
}
