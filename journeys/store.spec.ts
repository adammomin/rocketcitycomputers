import { test, expect } from "@playwright/test";
test("PocketBase verification unit and private pickup receipt", async ({
  page,
  browser,
}) => {
  test.skip(process.env.RCC_STORE_TEST !== "1");
  await page.goto("/product/RCC-TEST-001");
  await expect(page.locator("main")).toContainText("$1.00");
  const prior = await page
    .getByLabel("Product quantity")
    .locator("option")
    .count();
  await page.getByRole("button", { name: "Add to Cart" }).click();
  await page.getByRole("button", { name: "Cash on Pickup" }).click();
  await page.locator("[name=name]").fill("Test Buyer");
  await page.getByLabel("Email address").fill("test@example.test");
  await page.getByLabel("Phone number").fill("2025550145");
  await expect(page.locator(".grand")).toContainText("$1.09");
  await page.getByRole("button", { name: "Ship to Address" }).click();
  await expect(page.getByLabel("Cash on Pickup", { exact: true })).toHaveCount(
    0,
  );
  await expect(page.getByLabel(/Credit or Debit Card/)).toBeChecked();
  await page.getByRole("button", { name: /Local Pickup/ }).click();
  await page.getByLabel("Cash on Pickup", { exact: true }).check();
  const rejected = await page.request.post("/api/orders/create", {
    headers: { Origin: "http://127.0.0.1:35491" },
    data: {
      cartItems: [{ id: "RCC-TEST-001", qty: 1 }],
      customerInfo: {
        name: "Test",
        phone: "2025550123",
        email: "demo@example.test",
      },
      paymentMethod: "cash_pickup",
      fulfillmentMethod: "shipping",
    },
  });
  expect(rejected.status()).toBe(400);
  await page
    .getByRole("button", { name: "Place Pickup Order (Pay Cash)" })
    .click();
  await expect(page.locator(".receipt")).toContainText(
    "Amount Due at Pickup: $1.09 Cash",
  );
  await expect(page.locator(".receipt")).toContainText("Pickup Code · RCC-");
  const second = await browser.newPage();
  await second.goto(page.url());
  await expect(second.locator("body")).not.toContainText("Test Buyer");
  await second.close();
  await page.goto("/product/RCC-TEST-001");
  await expect(page.locator("main")).toContainText(prior - 1 + " available");
});
