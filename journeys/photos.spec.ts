import { test, expect } from "@playwright/test";
import { seed } from "../lib/seed";
test("20 galleries render ten local views apiece", async ({ page }) => {
  test.setTimeout(180000);
  for (const [i, p] of seed().entries()) {
    await page.goto("/product/" + p.id);
    const buttons = page.locator(".viewer .thumbs button");
    await expect(buttons).toHaveCount(10);
    await expect
      .poll(() =>
        buttons
          .locator("img")
          .evaluateAll(
            (images) =>
              images.filter((x) => (x as HTMLImageElement).naturalWidth > 0)
                .length,
          ),
      )
      .toBe(10);
    if (i === 0) {
      await buttons.nth(4).click();
      await expect(page.locator(".magnify img")).toHaveAttribute(
        "src",
        p.photos[4].url,
      );
      await page.getByRole("button", { name: "Next image" }).click();
      await page.getByLabel("Enlarge image").click();
      await expect(page.locator("dialog img")).toHaveAttribute(
        "src",
        p.photos[5].url,
      );
      await page.keyboard.press("ArrowLeft");
      await expect(page.locator("dialog img")).toHaveAttribute(
        "src",
        p.photos[4].url,
      );
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Previous image" }).click();
      await expect(buttons.nth(3)).toHaveAttribute("aria-pressed", "true");
    }
  }
});
test("replace a full gallery, reorder, delete, and add by URL", async ({
  page,
}) => {
  test.setTimeout(240000);
  await page.goto("/account");
  await page.getByText("Enter local demo admin").click();
  const id = "RCC-LAP-0005",
    row = page.locator("#" + id),
    editor = row.locator(".photo-editor");
  await row.locator("summary").first().click();
  await expect(editor.locator(".thumbs button")).toHaveCount(10);
  await editor
    .getByRole("button", { name: "Edit photo 3", exact: true })
    .click();
  await expect(editor.getByText("Slot 3", { exact: true })).toBeVisible();
  await editor.locator("[name=photo]").setInputFiles("public/laptop.webp");
  await editor.locator("[name=alt]").fill("Test upload");
  await editor.locator("[name=source]").selectOption("actual");
  await editor.getByText("Replace photo").click();
  await expect(row.locator("summary").first()).toContainText("Mixed Photos");
  const uploaded = editor.locator('img[alt="Test upload"]');
  await uploaded.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      uploaded.evaluate((el) => (el as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  const url = await uploaded.getAttribute("src");
  expect(url).toMatch(/^\/uploads\/products\//);
  for (const [from, action, to] of [
    [3, "Move left", 2],
    [2, "Move right", 3],
    [3, "Make primary", 1],
  ] as const) {
    await editor
      .getByRole("button", { name: "Edit photo " + from, exact: true })
      .click();
    await editor.getByRole("button", { name: action }).click();
    await expect(
      editor
        .locator(".thumbs button")
        .nth(to - 1)
        .locator("img"),
    ).toHaveAttribute("src", url!);
  }
  await page.goto("/product/" + id);
  await expect(page.locator(".magnify img")).toHaveAttribute("src", url!);
  await page.goto("/admin?edit=" + id);
  page.once("dialog", (d) => d.accept());
  await editor.getByRole("button", { name: "Delete" }).click();
  await expect(row.locator("summary").first()).toContainText(
    "Stock Photos · 9/10",
  );
  await editor.getByRole("button", { name: "Edit photo 10" }).click();
  await editor.locator("[name=url]").fill("/images/products/latitude/3.webp");
  await editor.locator("[name=alt]").fill("Keyboard view");
  await editor.getByText("Add photo").click();
  await expect(row.locator("summary").first()).toContainText(
    "Stock Photos · 10/10",
  );
  await expect(editor.locator('img[alt="Keyboard view"]')).toHaveCount(1);
});
