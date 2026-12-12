import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Testes de unidade das regras em src/lib (sem navegador nem API).
// Os testes de ponta a ponta ficam em e2e/ e rodam com o Playwright.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
