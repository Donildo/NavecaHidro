import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { loginAs, PRODUCTS } from "./helpers";

/**
 * Varredura automática de acessibilidade (axe, regras WCAG 2.1 A e AA) e de largura:
 * nenhuma página pode rolar para o lado. Roda no computador e no celular.
 */
async function check(page: Page, path: string) {
  await page.goto(path);
  await page.locator("main").first().waitFor();
  await page.waitForLoadState("networkidle");

  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const report = violations.map(
    (v) =>
      `${v.impact} ${v.id}: ${v.help}\n` +
      v.nodes
        .slice(0, 4)
        .map((n) => `    ${n.target.join(" ")}  ${n.failureSummary?.split("\n")[1]?.trim() ?? ""}`)
        .join("\n"),
  );
  expect(report, `problemas de acessibilidade em ${path}`).toEqual([]);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `${path} rola para o lado`).toBeLessThanOrEqual(0);
}

const STORE = [
  "/",
  "/?q=disjuntor",
  "/?department=hidraulica",
  `/produto/${PRODUCTS.cabo.slug}`,
  `/produto/${PRODUCTS.disjuntor.slug}`,
  "/comparar?ids=13,6,9,8",
  "/carrinho",
  "/login",
  "/nao-achou",
];

for (const path of STORE) {
  test(`loja ${path}`, async ({ page }) => {
    await check(page, path);
  });
}

test("carrinho com peças", async ({ page }) => {
  await page.goto(`/produto/${PRODUCTS.disjuntor.slug}`);
  await page.getByRole("button", { name: "Adicionar ao carrinho" }).click();
  await expect(page.getByRole("button", { name: /Carrinho 1 item/ })).toBeVisible();
  await check(page, "/carrinho");
});

test("gaveta do carrinho aberta", async ({ page }) => {
  await page.goto(`/produto/${PRODUCTS.joelho.slug}`);
  await page.getByRole("button", { name: "Adicionar ao carrinho" }).click();
  await page.getByRole("button", { name: /Carrinho 1 item/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const { violations } = await new AxeBuilder({ page })
    .include("dialog")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
});

test("loja no tema escuro", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("naveca-theme", "dark"));
  await check(page, "/");
  await check(page, `/produto/${PRODUCTS.cabo.slug}`);
});

const ADMIN = ["/admin", "/admin/pendencias", "/admin/importacao", "/admin/relatorios"];

for (const path of ADMIN) {
  test(`painel ${path}`, async ({ page }) => {
    await loginAs(page, "admin");
    await check(page, path);
  });
}

test("painel: prévia de um lote", async ({ page }) => {
  await loginAs(page, "admin");
  await page.goto("/admin/importacao");
  const first = page.locator('tbody a[href^="/admin/importacao/"]').first();
  const href = await first.getAttribute("href");
  test.skip(!href, "nenhuma importação no histórico");
  await check(page, href!);
});
