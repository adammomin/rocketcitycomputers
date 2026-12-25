import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "journeys",
  workers: 1,
  timeout: 150000,
  expect: { timeout: 30000 },
  use: {
    baseURL: "http://127.0.0.1:35491",
    channel: process.env.CI ? undefined : "chrome",
  },
  webServer: {
    command: "npm run dev -- --port 35491",
    env: {
      RCC_TEST_DB: String(Date.now()),
      NEXT_PUBLIC_PAYMENTS_ENABLED: "true",
      PAYPAL_ENVIRONMENT: "sandbox",
      NEXT_PUBLIC_PAYPAL_CLIENT_ID: "",
      PAYPAL_CLIENT_SECRET: "",
      RCC_STORE_URL: "http://127.0.0.1:8091",
      RCC_ORIGIN: "http://127.0.0.1:35491",
    },
    url: "http://127.0.0.1:35491",
    reuseExistingServer: false,
    timeout: 120000,
  },
});
