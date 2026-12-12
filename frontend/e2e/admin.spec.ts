import path from "node:path";
import { expect, test } from "@playwright/test";
import { API_URL, loginAs } from "./helpers";

const SHEET = path.resolve(__dirname, "../../backend/amostras/planilha_baguncada.xlsx");

test.describe("acesso ao painel", () => {
  test("visitante vai para o login", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);
  });

  for (const role of ["cliente", "vendedor"] as const) {
    test(`${role} vê acesso restrito`, async ({ page }) => {
      await loginAs(page, role);
      await page.goto("/admin");
      await expect(page.getByRole("heading", { name: "Acesso restrito ao administrador" })).toBeVisible();
    });
  }

  test("exportação sem login é negada", async ({ request }) => {
    const res = await request.get("/api/backend/admin/products/export.csv");
    expect([401, 403]).toContain(res.status());
  });
});

test.describe("painel do administrador", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, "admin");
  });

  test("lista de peças com números e filtros", async ({ page }) => {
    await page.goto("/admin");
    for (const kpi of ["Peças ativas", "Cadastros incompletos", "Fora de linha"]) {
      await expect(page.getByText(kpi).first()).toBeVisible();
    }
    const rows = page.locator("tbody tr");
    const total = await rows.count();
    expect(total).toBeGreaterThan(0);

    await page.getByLabel("Departamento").selectOption("hidraulica");
    await page.getByRole("button", { name: "Filtrar" }).click();
    await expect(page).toHaveURL(/department=hidraulica/);
    const hid = await rows.allInnerTexts();
    expect(hid.length).toBeLessThan(total);
    for (const r of hid) expect(r).toContain("Hidráulica");

    await page.goto("/admin?status=fora_linha");
    await expect(page.getByText("Substituta:").first()).toBeVisible();
  });

  test("pendências e exportação", async ({ page }) => {
    await page.goto("/admin/pendencias");
    const rows = await page.locator("tbody tr").allInnerTexts();
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r).toContain("Falta:");

    const href = await page.getByRole("link", { name: /Baixar em planilha/ }).getAttribute("href");
    const res = await page.request.get(href!);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/csv");
    const lines = (await res.text()).trim().split("\n");
    expect(lines[0]).toContain("SKU;Nome");
    expect(lines.length - 1).toBe(rows.length);
  });

  test("importação: prévia, abas e gravação", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto("/admin/importacao");
    // Se o arquivo for escolhido antes de a página ficar interativa, a escolha se perde: repete.
    const analyze = page.getByRole("button", { name: "Analisar e ver a prévia" });
    await expect(async () => {
      await page.locator('input[type="file"]').setInputFiles(SHEET);
      await expect(analyze).toBeEnabled({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await analyze.click();

    // A mesma planilha já foi enviada antes: o painel pede confirmação.
    const again = page.getByRole("button", { name: "Analisar mesmo assim" });
    await expect(page.getByText("Linhas da planilha").or(again)).toBeVisible({ timeout: 30_000 });
    if (await again.isVisible()) await again.click();

    await expect(page).toHaveURL(/\/admin\/importacao\/\d+$/, { timeout: 30_000 });
    await expect(page.getByText("Prévia pronta").first()).toBeVisible();
    await expect(page.getByText("Linhas lidas")).toBeVisible();

    const lot = page.url();
    await page.locator('a[href*="acao=erro"]').click();
    await expect(page).toHaveURL(/acao=erro/);
    expect(await page.locator("tbody tr").count()).toBeGreaterThan(0);

    await page.goto(lot);
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: /no catálogo$/ }).click();
    await expect(page.getByText("Concluído").first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole("button", { name: /no catálogo$/ })).toHaveCount(0);
  });

  test("relatórios de busca trocam de período", async ({ page }) => {
    await page.goto("/admin/relatorios");
    await expect(page.getByText("Buscas nos últimos 30 dias")).toBeVisible();
    await page.getByRole("link", { name: "7 dias" }).click();
    await expect(page).toHaveURL(/dias=7/);
    await expect(page.getByText("Buscas nos últimos 7 dias")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Termos mais buscados" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Buscas sem resultado" })).toBeVisible();
  });

  test("API do painel recusa token de cliente", async () => {
    const login = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      body: new URLSearchParams({ username: "cliente@naveca.local", password: "cliente123" }),
    });
    const { access_token } = await login.json();
    const res = await fetch(`${API_URL}/admin/summary`, { headers: { Authorization: `Bearer ${access_token}` } });
    expect(res.status).toBe(403);
  });
});
