import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "journeys",
  workers: 1,
  timeout: 90000,
  use: {
    baseURL: "http://127.0.0.1:35491",
    channel: process.env.CI ? undefined : "chrome",
  },
  webServer: {
    command: "npm run dev -- --port 35491",
    env: { RCC_TEST_DB: String(Date.now()) },
    url: "http://127.0.0.1:35491",
    reuseExistingServer: false,
    timeout: 120000,
  },
});
