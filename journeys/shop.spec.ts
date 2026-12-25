import { test, expect } from "@playwright/test";
for (const width of [375, 768, 1440])
  test("layout " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 920 });
    await page.goto("/");
    await expect(page.getByText("Shop laptops")).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus")).toHaveCount(1);
    await page.screenshot({ path: "test-results/" + width + ".png" });
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    expect(await page.content()).not.toContain("SAMPLE-");
  });
test("shop and pay", async ({ page, browser }) => {
  await page.goto("/");
  await page.getByLabel("Search inventory").fill("M100");
  await page.getByRole("button", { name: "Search" }).click();
  await page.locator("[name=stock]").check();
  await page.getByText("Apply", { exact: true }).click();
  await page.getByText("Logitech M100", { exact: true }).click();
  await page.getByText("Add to cart").click();
  await page.getByText("Checkout", { exact: true }).click();
  const d = page.locator("details").filter({ hasText: "USPS" });
  await d.locator("summary").click();
  for (const [k, v] of Object.entries({
    street: "100 Sample St",
    city: "Test",
    state: "AL",
    zip: "35801",
  }))
    await d.locator("[name=" + k + "]").fill(v);
  await d.getByRole("button").click();
  await page.getByText("Simulate payment").click();
  await expect(page.getByText("Order · paid")).toBeVisible();
  const guest = await browser.newPage();
  await guest.goto(page.url());
  await expect(guest.getByRole("heading", { name: "404" })).toBeVisible();
  expect(await guest.content()).not.toContain("Logitech M100");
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
