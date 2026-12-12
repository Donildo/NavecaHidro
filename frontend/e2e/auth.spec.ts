import { expect, test } from "@playwright/test";
import { loginAs, PRODUCTS, USERS } from "./helpers";

test.describe("login e perfis", () => {
  test("senha errada mostra o erro", async ({ page }) => {
    await page.goto("/login");
    // E-mail que não existe: não gasta as tentativas dos usuários de teste.
    await page.getByLabel("E-mail").fill("ninguem@naveca.local");
    await page.getByLabel("Senha", { exact: true }).fill("errada123");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("revenda entra pela tela e vê o preço CNPJ", async ({ page }) => {
    await page.goto(`/login?next=/produto/${PRODUCTS.disjuntor.slug}`);
    await page.getByLabel("E-mail").fill(USERS.revenda.email);
    await page.getByLabel("Senha", { exact: true }).fill(USERS.revenda.password);
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page).toHaveURL(new RegExp(`/produto/${PRODUCTS.disjuntor.slug}$`));
    const buy = page.getByRole("region", { name: "Preço e compra" });
    await expect(buy).toContainText("CNPJ");

    // Seletor de preço: ver como cliente comum e voltar
    const toggle = page.getByRole("radiogroup", { name: "Preço exibido" });
    await toggle.getByRole("radio", { name: /Público/ }).click();
    await expect(toggle.getByRole("radio", { name: /Público/ })).toHaveAttribute("aria-checked", "true");
    await expect(buy).not.toContainText("CNPJ");
    await toggle.getByRole("radio", { name: /CNPJ/ }).click();
    await expect(buy).toContainText("CNPJ");
  });

  test("cliente comum não vê preço CNPJ nem seletor", async ({ page }) => {
    await loginAs(page, "cliente");
    await page.goto(`/produto/${PRODUCTS.disjuntor.slug}`);
    await expect(page.getByRole("region", { name: "Preço e compra" })).toContainText("R$");
    await expect(page.getByRole("region", { name: "Preço e compra" })).not.toContainText("CNPJ");
    await expect(page.getByRole("radiogroup", { name: "Preço exibido" })).toHaveCount(0);
  });

  test("sair pelo menu da conta", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/");
    await page.getByRole("button", { name: /Rafael/ }).click();
    await expect(page.getByRole("link", { name: "Painel administrativo" })).toBeVisible();
    await page.getByRole("button", { name: "Sair" }).click();
    await expect(page.getByRole("link", { name: "Entrar" })).toBeVisible();
  });
});
