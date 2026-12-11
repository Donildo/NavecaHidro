/**
 * Regras do comparador, usadas no servidor e no navegador.
 * (Fica fora de stores/compare.ts: constantes importadas de um módulo "use client"
 * chegam ao Server Component como referência de cliente, não como valor.)
 */
export const MAX_COMPARE = 4;

export function compareHref(ids: number[]): string {
  return `/comparar?ids=${ids.join(",")}`;
}
