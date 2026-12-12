import { defineConfig, devices } from "@playwright/test";
import { BASE_URL } from "./e2e/helpers";

/**
 * Testes de ponta a ponta (e2e/). Precisam do backend no ar com os dados de exemplo:
 *   cd ../backend && docker compose up -d && make seed
 * O frontend sobe sozinho (build de produção na porta 3000) ou é reaproveitado se já
 * estiver rodando. Para testar outro endereço: E2E_BASE_URL=http://... npm run test:e2e
 *
 * Por padrão usa o Google Chrome instalado na máquina. Sem ele:
 *   npx playwright install chromium && PW_BUNDLED=1 npm run test:e2e
 */
const baseURL = BASE_URL;
const channel = process.env.PW_BUNDLED ? undefined : "chrome";

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  // Os testes do painel gravam no banco de desenvolvimento; um de cada vez evita corrida.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  timeout: 45_000,
  use: {
    baseURL,
    locale: "pt-BR",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel } },
    {
      name: "celular",
      use: { ...devices["Pixel 7"], channel },
      // No celular, só o que muda de layout.
      testMatch: /(mobile|a11y)\.spec\.ts/,
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npm run build && npm run start",
        url: baseURL,
        reuseExistingServer: true,
        timeout: 240_000,
      },
});
