import { test, expect } from "@playwright/test";
import { pickup } from "../lib/pickup";
import { catalogListings } from "../lib/listings";
test("pickup details appear only in the last home card", async ({ page }) => {
  const details = [pickup.business, pickup.address, pickup.phone];
  await page.goto("/");
  const card = page.locator(
    "main > .split:last-child > #pickup-info:last-child",
  );
  await expect(
    card.getByRole("heading", { name: "Pickup Info" }),
  ).toBeVisible();
  for (const value of details) {
    await expect(card).toContainText(value);
    await expect(page.getByText(value)).toHaveCount(1);
  }
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 850 });
    const [shipping, info] = await page
      .locator(".split section")
      .evaluateAll((nodes) =>
        nodes.slice(-2).map((node) => node.getBoundingClientRect().toJSON()),
      );
    if (width === 1440) {
      expect(info.left).toBeGreaterThan(shipping.right);
      expect(info.top).toEqual(shipping.top);
    } else {
      expect(info.top).toBeGreaterThan(shipping.bottom);
      expect(info.right).toBeLessThanOrEqual(width);
    }
  }
  for (const route of [
    "/shop",
    "/search?q=under+100",
    "/product/RCC-LAP-0001",
    "/pickup",
    "/contact",
    "/about",
    "/faq",
    "/cart",
    "/checkout",
    "/wishlist",
  ]) {
    await page.goto(route);
    await expect(page.locator("main")).toBeVisible();
    for (const value of details)
      await expect(page.locator("body")).not.toContainText(value);
    await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
  }
});
test("header search, independent filters and clear controls", async ({
  page,
}) => {
  await page.goto("/");
  const input = page.getByLabel("Search inventory");
  async function search(query: string) {
    await input.fill(query);
    await input.press("Enter");
    await expect(page.locator(".search-summary")).toBeVisible();
    await expect(input).toHaveValue(query);
  }
  for (const [query, max] of [
    ["laptop under 300", 300],
    ["under 100", 100],
  ] as const) {
    await search(query);
    await expect(page.locator(".search-summary")).toContainText(
      "Max Price: $" + max,
    );
    for (const field of ["Brand", "Model"])
      await expect(page.getByLabel(field, { exact: true })).toHaveValue("");
    const products = catalogListings().filter(
      (p) => p.price <= max * 100 && (max === 100 || p.category === "Laptops"),
    );
    await expect(page.locator(".gridCards article h3")).toHaveText(
      products.map((p) => p.name),
    );
  }
  await page.getByRole("button", { name: "Clear search text" }).click();
  await expect(page.locator(".search-summary")).toHaveCount(0);
  await page.getByLabel("Brand", { exact: true }).fill("Dell");
  await page.getByLabel("Model", { exact: true }).fill("Latitude");
  await page.getByRole("button", { name: "Apply" }).click();
  await page.waitForURL(/brand=Dell/);
  await search("available laptop under 300");
  await page.getByRole("link", { name: "Clear search", exact: true }).click();
  await expect(input).toHaveValue("");
  await expect(page.getByLabel("Brand", { exact: true })).toHaveValue("Dell");
  await expect(page.getByLabel("Model", { exact: true })).toHaveValue(
    "Latitude",
  );
  await search("noresultsxyz");
  await expect(page.locator(".empty-search")).toContainText("under 100");
});
