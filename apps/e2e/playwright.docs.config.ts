import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.DOCS_STAGE_PORT ?? 4195);

/**
 * Takes the screenshots for the WebPlayer docs (`pnpm docs:screenshots`), on a
 * plain stage page that loads the freshly built script bundle. Run `pnpm build`
 * first. Output: docs-out/ (see docs/shot.ts).
 */
export default defineConfig({
  testDir: "docs",
  testMatch: /\.shots\.ts$/,
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 30_000 },
  reporter: "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "desktop",
      testMatch: /player\.shots\.ts$/,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1200, height: 900 },
        deviceScaleFactor: 2,
      },
    },
    {
      name: "mobile",
      testMatch: /mobile\.shots\.ts$/,
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
      },
    },
  ],
  webServer: {
    command: "node docs/serve.mjs",
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
  },
});
