import { expect, test } from "@playwright/test";
import { plain, PRODUCTS } from "./helpers";

test.describe("carrinho e pedido pelo WhatsApp", () => {
  test("cabo vendido por metro começa no mínimo de 5 m", async ({ page }) => {
    await page.goto(`/produto/${PRODUCTS.cabo.slug}`);
    const qty = page.getByRole("spinbutton", { name: "Quantidade (m)" });
    const add = page.getByRole("button", { name: "Adicionar ao carrinho" });
    await expect(qty).toHaveValue("5");
    await qty.fill("2");
    await expect(qty).toHaveAttribute("aria-invalid", "true");
    await expect(add).toBeDisabled();
    await qty.fill("7.5");
    await expect(qty).toHaveAttribute("aria-invalid", "false");
    await expect(add).toBeEnabled();
  });

  test("adiciona, ajusta a quantidade e monta a mensagem", async ({ page }) => {
    await page.goto(`/produto/${PRODUCTS.disjuntor.slug}`);
    await page.getByRole("button", { name: "Adicionar ao carrinho" }).click();
    await page.goto(`/produto/${PRODUCTS.cabo.slug}`);
    await page.getByRole("button", { name: "Adicionar ao carrinho" }).click();

    // Gaveta
    await page.getByRole("button", { name: /^Carrinho 2 itens/ }).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer).toContainText(PRODUCTS.disjuntor.name);
    await expect(drawer).toContainText(PRODUCTS.cabo.name);
    await drawer.getByRole("link", { name: /Finalizar pedido/ }).click();

    // Página do carrinho
    await expect(page).toHaveURL(/\/carrinho$/);
    const qty = page.getByRole("textbox", { name: `Quantidade de ${PRODUCTS.disjuntor.name} em UN` });
    await qty.fill("3");
    await qty.blur();
    await expect(qty).toHaveValue("3");

    await page.getByPlaceholder(/João · Obra/).fill("Obra Teste");
    const send = page.getByRole("link", { name: /Finalizar e enviar no WhatsApp/ });
    await expect(send).toHaveAttribute("href", /^https:\/\/wa\.me\/\d+\?text=/);
    const href = (await send.getAttribute("href"))!;
    const text = plain(new URL(href).searchParams.get("text"));
    expect(text).toContain(`3 UN · ${PRODUCTS.disjuntor.name}`);
    expect(text).toContain(`5 m · ${PRODUCTS.cabo.name}`);
    expect(text).toContain(`SKU ${PRODUCTS.cabo.sku}`);
    expect(text).toContain("Total estimado: R$");
    expect(text).toContain("Cliente/obra: Obra Teste");
  });

  test("remover a última peça deixa o carrinho vazio", async ({ page }) => {
    await page.goto(`/produto/${PRODUCTS.joelho.slug}`);
    await page.getByRole("button", { name: "Adicionar ao carrinho" }).click();
    await page.goto("/carrinho");
    await page.getByRole("button", { name: `Remover ${PRODUCTS.joelho.name} do carrinho` }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Seu carrinho está vazio");
  });

  test("carrinho continua depois de recarregar", async ({ page }) => {
    await page.goto(`/produto/${PRODUCTS.joelho.slug}`);
    await page.getByRole("button", { name: "Adicionar ao carrinho" }).click();
    await page.reload();
    await expect(page.getByRole("button", { name: /^Carrinho 1 item/ })).toBeVisible();
  });
});
