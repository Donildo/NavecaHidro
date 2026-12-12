import { expect, test } from "@playwright/test";
import { loginAs, PRODUCTS } from "./helpers";

// Roda nos dois projetos; no celular confere o que muda de layout.
test.describe("uso no celular", () => {
  test("buscar, abrir a peça e pôr no carrinho", async ({ page }) => {
    await page.goto("/");
    const box = page.getByRole("combobox", { name: /Buscar peças/ });
    await box.fill("joelho");
    await box.press("Enter");
    await page.getByRole("link", { name: PRODUCTS.joelho.name }).first().click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(PRODUCTS.joelho.name);

    const add = page.getByRole("button", { name: "Adicionar ao carrinho" });
    await add.scrollIntoViewIfNeeded();
    await add.click();
    await page.getByRole("button", { name: /^Carrinho 1 item/ }).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText(PRODUCTS.joelho.name);

    // A gaveta cabe na tela
    const box2 = await drawer.boundingBox();
    const vw = page.viewportSize()!.width;
    expect(box2!.x).toBeGreaterThanOrEqual(0);
    expect(box2!.x + box2!.width).toBeLessThanOrEqual(vw + 1);

    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
  });

  test("botões têm área de toque confortável", async ({ page, isMobile }) => {
    test.skip(!isMobile, "só no celular");
    await page.goto(`/produto/${PRODUCTS.disjuntor.slug}`);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("main button, header button")]
        .filter((b) => b.offsetParent)
        .map((b) => ({ name: (b.getAttribute("aria-label") ?? b.innerText).trim(), ...b.getBoundingClientRect().toJSON() }))
        .filter((r) => r.height < 24 || r.width < 24)
        .map((r) => `${r.name} ${Math.round(r.width)}x${Math.round(r.height)}`),
    );
    expect(small).toEqual([]);
  });

  test("cabeçalho cabe em uma linha mais a busca", async ({ page, isMobile }) => {
    test.skip(!isMobile, "só no celular");
    await loginAs(page, "revenda");
    await page.goto("/");
    const header = await page.locator("header").boundingBox();
    expect(header!.height).toBeLessThan(130);
  });

  test("revenda troca o preço pelo menu da conta", async ({ page, isMobile }) => {
    test.skip(!isMobile, "só no celular");
    await loginAs(page, "revenda");
    await page.goto(`/produto/${PRODUCTS.disjuntor.slug}`);
    const buy = page.getByRole("region", { name: "Preço e compra" });
    await expect(buy).toContainText("CNPJ");

    await page.getByRole("button", { name: /Instaladora/ }).click();
    const toggle = page.getByRole("radiogroup", { name: "Preço exibido" });
    await toggle.getByRole("radio", { name: /Público/ }).click();
    await expect(buy).not.toContainText("CNPJ");
    await toggle.getByRole("radio", { name: /CNPJ/ }).click();
    await expect(buy).toContainText("CNPJ");
  });

  test("menu do painel mostra as 4 seções", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/admin");
    const nav = page.getByRole("navigation").filter({ hasText: "Importação" });
    for (const name of ["Peças e produtos", "Pendências", "Importação", "Relatórios de busca"]) {
      await expect(nav.getByRole("link", { name: new RegExp(name) })).toBeAttached();
    }
    await nav.getByRole("link", { name: /Relatórios de busca/ }).click();
    await expect(page).toHaveURL(/\/admin\/relatorios/);
  });
});
