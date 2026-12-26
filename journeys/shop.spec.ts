import { test, expect } from "@playwright/test";
for (const width of [375, 768, 1440])
  test("layout " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 920 });
    await page.goto("/");
    await expect(
      page.getByRole("region", { name: "Laptop highlights" }),
    ).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus")).toHaveCount(1);
    await page.screenshot({ path: "test-results/" + width + ".png" });
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    expect(await page.content()).not.toContain("SAMPLE-");
  });
test("shop and pay", async ({ page, browser }) => {
  page.setDefaultTimeout(30000);
  await page.goto("/");
  await page.getByLabel("Search inventory").fill("65W");
  await page.getByRole("button", { name: "Search" }).click();
  await page.locator("[name=stock]").check();
  await page.getByText("Apply", { exact: true }).click();
  await page.getByText("Lenovo 65W USB-C AC Adapter", { exact: true }).click();
  await page.getByText("Add to cart").click();
  await page.getByRole("button", { name: "Proceed to Checkout" }).click();
  await expect(page.getByLabel("Credit/Debit Card")).toBeChecked();
  await page.getByLabel("Billing address same as shipping").uncheck();
  for (const [k, v] of Object.entries({
    email: "demo@example.test",
    phone: "2025550145",
    name: "Demo Shopper",
    deliverystreet: "100 Sample St",
    deliverycity: "Test",
    deliverystate: "AL",
    deliveryzip: "35801",
    billingname: "Demo Shopper",
    billingstreet: "102 Sample St",
    billingcity: "Test",
    billingstate: "AL",
    billingzip: "35801",
  }))
    if (k.endsWith("state"))
      await page.locator("[name=" + k + "]").selectOption(v);
    else await page.locator("[name=" + k + "]").fill(v);
  await page.getByRole("button", { name: /Simulate Payment/ }).click();
  await expect(page.getByText("Payment Confirmed")).toBeVisible();
  await expect(page.getByText(/100 Sample St/)).toBeVisible();
  await expect(page.locator(".receipt")).not.toContainText("102 Sample St");
  const guest = await browser.newPage();
  await guest.goto(page.url());
  await expect(guest.getByRole("heading", { name: "404" })).toBeVisible();
  expect(await guest.content()).not.toContain("100 Sample St");
  await guest.goto("/admin");
  await expect(guest.getByText(/Restricted/)).toBeVisible();
  await guest.getByText(/Restricted/).click();
  await guest.getByText("Enter local demo admin").click();
  const id = page.url().split("/").pop()!;
  const order = guest
    .locator("details")
    .filter({ hasText: id })
    .filter({ hasText: "Preview demo label" })
    .first();
  await order.locator("summary").first().click();
  await order.getByText(/Preview demo label/).click();
  await order.locator("[name=tracking]").fill("DEMO-TRACK");
  await order.locator("[name=label]").fill("500");
  await order.getByText("Simulate label & shipment").click();
  await expect(guest.getByText(/web · shipped/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/DEMO-TRACK/)).toBeVisible();
  await guest.close();
});
