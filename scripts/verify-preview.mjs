import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const baseURL = "http://127.0.0.1:35493";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ baseURL });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (/paypal\.com|stripe\.com/.test(r.url()))
      errors.push("Payment network request");
  });
  await page.goto("/");
  await page
    .getByText(/Preview catalog.*20/)
    .first()
    .waitFor();
  await page.goto("/product/RCC-LAP-0001");
  await page.getByLabel("Add to Wishlist").first().click();
  await page.getByLabel("Remove from wishlist").first().waitFor();
  await page.getByRole("button", { name: "Add to Cart" }).click();
  await page.getByRole("dialog").waitFor();
  await page.goto("/wishlist");
  await page
    .locator("main")
    .getByText("Dell Latitude 5420", { exact: true })
    .first()
    .waitFor();
  await page.goto("/cart");
  await page.getByText("Proceed to Checkout", { exact: true }).first().click();
  await page
    .getByText(/Online checkout is currently in preview mode/)
    .waitFor();
  await page.locator("[name=deliverystate]").selectOption("AL");
  await page.locator("[name=deliveryzip]").fill("35801");
  await page.locator(".grand strong").filter({ hasText: "$" }).waitFor();
  console.log("Delivery", await page.locator(".grand").innerText());
  await page.getByRole("button", { name: "Local Pickup inquiry" }).click();
  await page
    .locator('a[href="/#pickup-info"]')
    .filter({ hasText: "Local Pickup inquiry" })
    .waitFor();
  console.log("Pickup", await page.locator(".grand").innerText());
  assert.equal(
    await page
      .locator('iframe,button:has-text("PayPal"),button:has-text("Pay Now")')
      .count(),
    0,
  );
  for (const action of ["create", "capture"]) {
    const res = await page.request.post(baseURL + "/api/orders/" + action, {
      data: {},
      headers: { origin: baseURL },
    });
    assert.equal(res.status(), 503);
  }
  assert.deepEqual(errors, []);
  console.log("Preview passed");
} finally {
  await browser.close();
}
