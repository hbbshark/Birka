import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60000,
  expect: { timeout: 10000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: "http://127.0.0.1:3103", ...devices["iPhone 13"], browserName: "chromium", trace: "retain-on-failure" },
  webServer: { command: "node tests/e2e/support/server.cjs", url: "http://127.0.0.1:3103/login", timeout: 180000, reuseExistingServer: false },
});
