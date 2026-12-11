/**
 * Estado do catálogo <-> URL.
 *
 * Todos os filtros moram na URL (?q=&department=&attr.diametro=...&page=), então qualquer
 * busca filtrada pode ser compartilhada por link, salva nos favoritos ou aberta em outra aba.
 * Os nomes dos parâmetros são os mesmos da API, o que simplifica o repasse.
 */

export const SORT_OPTIONS = {
  relevancia: "Mais relevantes",
  nome: "Nome (A–Z)",
  menor_preco: "Menor preço",
  maior_preco: "Maior preço",
} as const;

export type Sort = keyof typeof SORT_OPTIONS;

export const PAGE_SIZE = 24;

export type CatalogQuery = {
  q: string;
  department: string;
  category: string;
  /** chave do atributo -> valores marcados (valores do mesmo atributo somam) */
  attrs: Record<string, string[]>;
  inStock: boolean;
  sort: Sort;
  page: number;
};

type RawParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const all = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);

export function parseCatalogQuery(raw: RawParams): CatalogQuery {
  const attrs: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (key.startsWith("attr.")) {
      const values = all(value).filter(Boolean);
      if (values.length) attrs[key.slice(5)] = values;
    }
  }
  const sort = first(raw.sort);
  const page = Number.parseInt(first(raw.page), 10);
  const q = first(raw.q).trim();
  return {
    q,
    department: first(raw.department),
    category: first(raw.category),
    attrs,
    inStock: first(raw.in_stock) === "true",
    sort: sort in SORT_OPTIONS ? (sort as Sort) : q ? "relevancia" : "nome",
    page: Number.isFinite(page) && page > 0 ? page : 1,
  };
}

export function toSearchParams(query: CatalogQuery): URLSearchParams {
  const sp = new URLSearchParams();
  if (query.q) sp.set("q", query.q);
  if (query.department) sp.set("department", query.department);
  if (query.category) sp.set("category", query.category);
  for (const [key, values] of Object.entries(query.attrs)) {
    for (const v of values) sp.append(`attr.${key}`, v);
  }
  if (query.inStock) sp.set("in_stock", "true");
  const defaultSort = query.q ? "relevancia" : "nome";
  if (query.sort !== defaultSort) sp.set("sort", query.sort);
  if (query.page > 1) sp.set("page", String(query.page));
  return sp;
}

/** Link para o catálogo com uma alteração. Qualquer mudança de filtro volta para a página 1. */
export function catalogHref(query: CatalogQuery, patch: Partial<CatalogQuery> = {}): string {
  const next = { ...query, page: 1, ...patch };
  if (!next.q && next.sort === "relevancia") next.sort = "nome";
  if (next.q && !query.q && patch.sort === undefined) next.sort = "relevancia";
  const qs = toSearchParams(next).toString();
  return qs ? `/?${qs}` : "/";
}

export function toggleAttr(query: CatalogQuery, key: string, value: string): CatalogQuery {
  const current = query.attrs[key] ?? [];
  const values = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
  const attrs = { ...query.attrs };
  if (values.length) attrs[key] = values;
  else delete attrs[key];
  return { ...query, attrs, page: 1 };
}

/** Query string para a API (mesmos nomes, mais o tamanho da página). */
export function toApiQueryString(query: CatalogQuery): string {
  const sp = toSearchParams(query);
  sp.set("sort", query.sort);
  sp.set("page", String(query.page));
  sp.set("page_size", String(PAGE_SIZE));
  return sp.toString();
}

export function hasActiveFilters(query: CatalogQuery): boolean {
  return Boolean(
    query.q ||
      query.department ||
      query.category ||
      query.inStock ||
      Object.keys(query.attrs).length,
  );
}

export const EMPTY_QUERY: CatalogQuery = {
  q: "",
  department: "",
  category: "",
  attrs: {},
  inStock: false,
  sort: "nome",
  page: 1,
};
