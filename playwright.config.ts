import { defineConfig, devices } from "@playwright/test";

/** Testa a versão de produção (pasta out/). Rode `npm run build` antes. */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 3,
  reporter: [["list"]],
  use: {
    ...devices["Pixel 7"],
    viewport: { width: 360, height: 740 },
    baseURL: "http://localhost:4173",
    channel: "chrome",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    screenshot: "only-on-failure",
  },
  webServer: { command: "node scripts/serve.mjs", env: { PORT: "4173" }, url: "http://localhost:4173", reuseExistingServer: true },
});
