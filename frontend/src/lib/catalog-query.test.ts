import { describe, expect, it } from "vitest";
import {
  catalogHref,
  EMPTY_QUERY,
  hasActiveFilters,
  parseCatalogQuery,
  toApiQueryString,
  toggleAttr,
} from "./catalog-query";

describe("parseCatalogQuery", () => {
  it("vazio: ordena por nome, página 1", () => {
    expect(parseCatalogQuery({})).toEqual(EMPTY_QUERY);
  });

  it("com busca: ordena por relevância", () => {
    const q = parseCatalogQuery({ q: "  disjuntor " });
    expect(q.q).toBe("disjuntor");
    expect(q.sort).toBe("relevancia");
  });

  it("lê atributos repetidos, estoque e página", () => {
    const q = parseCatalogQuery({
      "attr.diametro": ["25mm", "32mm"],
      "attr.cor": "",
      in_stock: "true",
      page: "3",
    });
    expect(q.attrs).toEqual({ diametro: ["25mm", "32mm"] });
    expect(q.inStock).toBe(true);
    expect(q.page).toBe(3);
  });

  it("ignora ordenação e página inválidas", () => {
    const q = parseCatalogQuery({ sort: "hackeado", page: "-2" });
    expect(q.sort).toBe("nome");
    expect(q.page).toBe(1);
  });
});

describe("links do catálogo", () => {
  it("ida e volta pela URL dá o mesmo filtro", () => {
    const q = parseCatalogQuery({
      q: "cabo",
      department: "eletrica",
      "attr.secao": ["2,5 mm²"],
      sort: "menor_preco",
    });
    const href = catalogHref(q);
    const back = parseCatalogQuery(Object.fromEntries(new URLSearchParams(href.slice(2))));
    expect(back).toEqual(q);
  });

  it("mudar filtro volta para a página 1", () => {
    const q = { ...EMPTY_QUERY, page: 4 };
    expect(catalogHref(q, { department: "hidraulica" })).toBe("/?department=hidraulica");
  });

  it("buscar a partir do catálogo passa a ordenar por relevância", () => {
    expect(catalogHref(EMPTY_QUERY, { q: "joelho" })).toBe("/?q=joelho");
  });

  it("limpar a busca volta para ordem por nome", () => {
    const q = parseCatalogQuery({ q: "joelho" });
    expect(catalogHref(q, { q: "" })).toBe("/");
  });

  it("marca e desmarca valor de atributo", () => {
    const on = toggleAttr(EMPTY_QUERY, "diametro", "25mm");
    expect(on.attrs).toEqual({ diametro: ["25mm"] });
    expect(toggleAttr(on, "diametro", "25mm").attrs).toEqual({});
  });

  it("a API sempre recebe ordem, página e tamanho", () => {
    const sp = new URLSearchParams(toApiQueryString(EMPTY_QUERY));
    expect(sp.get("sort")).toBe("nome");
    expect(sp.get("page")).toBe("1");
    expect(sp.get("page_size")).toBe("24");
  });

  it("detecta filtro ativo", () => {
    expect(hasActiveFilters(EMPTY_QUERY)).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_QUERY, inStock: true })).toBe(true);
  });
});
