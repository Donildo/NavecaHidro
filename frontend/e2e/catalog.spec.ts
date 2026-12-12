import { expect, test } from "@playwright/test";
import { PRODUCTS } from "./helpers";

test.describe("catálogo e busca", () => {
  test("página inicial lista as peças", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Catálogo de Peças");
    await expect(page.getByRole("button", { name: /^Adicionar .+ ao carrinho$/ }).first()).toBeVisible();
  });

  test("busca pelo cabeçalho com sugestões", async ({ page }) => {
    await page.goto("/");
    const box = page.getByRole("combobox", { name: /Buscar peças/ });
    await box.fill("disj");
    await expect(page.getByRole("listbox", { name: "Sugestões" })).toBeVisible();
    await expect(page.getByRole("option").first()).toContainText(/disjuntor/i);

    await box.fill("disjuntor");
    await box.press("Enter");
    await expect(page).toHaveURL(/[?&]q=disjuntor/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Resultado da busca");
    await expect(page.getByRole("link", { name: PRODUCTS.disjuntor.name }).first()).toBeVisible();
  });

  test("busca pelo código do fabricante e sem acento", async ({ page }) => {
    await page.goto("/?q=MDW-C20-2");
    await expect(page.getByRole("link", { name: PRODUCTS.disjuntor.name }).first()).toBeVisible();
    await page.goto("/?q=soldavel");
    await expect(page.getByRole("link", { name: PRODUCTS.joelho.name }).first()).toBeVisible();
  });

  test("filtro de departamento fica na URL", async ({ page }) => {
    await page.goto("/?department=hidraulica");
    await expect(page.getByRole("link", { name: PRODUCTS.joelho.name }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: PRODUCTS.disjuntor.name })).toHaveCount(0);
  });

  test("busca sem resultado leva ao Não achou?", async ({ page }) => {
    await page.goto("/?q=xyzpecainexistente");
    await expect(page.getByRole("link", { name: /Não achou/ }).first()).toBeVisible();
  });
});

test.describe("ficha técnica", () => {
  test("mostra nome, SKU e preço público para visitante", async ({ page }) => {
    await page.goto(`/produto/${PRODUCTS.disjuntor.slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(PRODUCTS.disjuntor.name);
    await expect(page.getByText(PRODUCTS.disjuntor.sku).first()).toBeVisible();
    await expect(page.getByRole("region", { name: "Preço e compra" })).toContainText("R$");
  });

  test("conversor de pressão troca bar por PSI", async ({ page }) => {
    await page.goto("/produto/mangueira-r2-1-2-pol");
    await expect(page.getByText("275 bar").first()).toBeVisible();
    await page.getByRole("group", { name: "Unidade de pressão" }).getByRole("button", { name: "PSI" }).click();
    await expect(page.getByText(/3\.988,5 PSI/).first()).toBeVisible();
  });

  test("peça que não existe mostra página própria", async ({ page }) => {
    // A página chega em streaming, então o status fica 200; o Next marca noindex.
    await page.goto("/produto/peca-que-nao-existe");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Peça não encontrada");
    await expect(page.locator('head meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });
});

test("comparador lado a lado", async ({ page }) => {
  await page.goto(`/produto/${PRODUCTS.disjuntor.slug}`);
  await page.getByRole("button", { name: "Comparar", exact: true }).click();
  await page.goto("/produto/quadro-12-disjuntores-serie-pro");
  await page.getByRole("button", { name: "Comparar", exact: true }).click();

  const bar = page.getByRole("complementary", { name: "Peças para comparar" });
  await expect(bar).toContainText("Comparar (2/4)");
  await bar.getByRole("link", { name: /Comparar lado a lado/ }).click();

  await expect(page).toHaveURL(/\/comparar\?ids=/);
  const table = page.getByRole("table");
  await expect(table).toContainText(PRODUCTS.disjuntor.name);
  await expect(table).toContainText("Quadro 12 Disjuntores Série Pro");
});
