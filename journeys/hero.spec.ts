import { test, expect } from "@playwright/test";
const titles = [
  "Shop Refurbished Laptops",
  "Our Quality Inspection Process",
  "Buy With Confidence",
  "Explore Laptop Condition Grades",
];
const destinations = [
  "/category/laptops?grade=Refurbished&sort=low",
  "/category/laptops?grade=Refurbished",
  "/category/laptops?stock=on",
  "/category/laptops",
];
for (const [view, width, height] of [
  ["desktop", 1440, 960],
  ["tablet", 820, 1080],
  ["mobile", 390, 844],
] as const) {
  test.describe(view, () => {
    test.use({
      viewport: { width, height },
      hasTouch: view !== "desktop",
      reducedMotion: "reduce",
    });
    test("carousel navigation and layout", async ({ page }) => {
      await page.goto("/");
      const hero = page.getByRole("region", { name: "Laptop highlights" });
      await expect(hero.getByLabel("Play slideshow")).toBeVisible();
      const next = hero.getByLabel("Next slide");
      const prev = hero.getByLabel("Previous slide");
      const sizes: number[] = [];
      for (const [i, title] of titles.entries()) {
        const cta = hero.getByText(title, { exact: true });
        await expect(cta).toBeVisible();
        await expect(
          hero.locator("button[aria-current=true]"),
        ).toHaveAccessibleName(new RegExp("Show slide " + (i + 1)));
        await hero
          .locator("img")
          .nth(i)
          .evaluate(async (el: HTMLImageElement) => {
            await el.decode();
            if (!el.currentSrc.endsWith(".webp")) throw Error("Expected WebP");
          });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
        const box = (await hero.boundingBox())!;
        sizes.push(box.height);
        expect(
          await hero.evaluate((el) => el.scrollWidth <= el.clientWidth),
        ).toBeTruthy();
        if (process.env.HERO_REVIEW) {
          await page.mouse.move(0, 0);
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.screenshot({
            path: "../hero-approval/" + view + "-" + (i + 1) + ".png",
            clip: {
              x: 0,
              y: 0,
              width,
              height: Math.min(height, box.y + box.height + 22),
            },
            animations: "disabled",
          });
        }
        await cta.click();
        const modal = page.getByRole("dialog");
        await expect(modal).toBeVisible();
        await expect(modal).toHaveAttribute("aria-modal", "true");
        const titleText = await modal
          .getByRole("heading", { level: 2 })
          .innerText();
        await expect(modal).toHaveAccessibleName(
          titleText.replace(/\s+/g, " "),
        );
        await expect(modal.getByRole("listitem")).toHaveCount(3);
        await expect(modal.getByRole("heading", { level: 3 })).toHaveCount(3);
        const link = modal.getByRole("link");
        await expect(link).toHaveAttribute("href", destinations[i]);
        await expect(link).toBeInViewport();
        expect(
          await modal.evaluate((el) => el.scrollWidth <= el.clientWidth),
        ).toBeTruthy();
        if (process.env.GUIDE_REVIEW)
          await page.screenshot({
            path: "../guide-review/" + view + "-" + (i + 1) + ".png",
            animations: "disabled",
          });
        await page.keyboard.press("Escape");
        await expect(modal).toBeHidden();
        await expect(cta).toBeFocused();
        await cta.press("Enter");
        await modal.getByRole("button", { name: "Close guide" }).click();
        await expect(cta).toBeFocused();
        await next.click();
      }
      console.log(view, sizes);
      await expect(
        hero.getByRole("button", { name: titles[0], exact: true }),
      ).toBeVisible();
      await prev.click();
      await expect(
        hero.getByRole("button", { name: titles[3], exact: true }),
      ).toBeVisible();
      await hero.getByLabel(/Show slide 2:/).click();
      await page.keyboard.press("ArrowLeft");
      await expect(
        hero.getByRole("button", { name: titles[0], exact: true }),
      ).toBeVisible();
      if (view === "mobile") {
        const box = (await hero.boundingBox())!;
        const session = await page.context().newCDPSession(page);
        for (const [type, x] of [
          ["touchStart", 310],
          ["touchMove", 190],
          ["touchMove", 75],
          ["touchEnd", 0],
        ] as const) {
          await session.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: x ? [{ x, y: box.y + 90 }] : [],
          });
        }
        await expect(
          hero.getByRole("button", { name: titles[1], exact: true }),
        ).toBeVisible();
      }
    });
  });
}
test("rotation and interaction pause", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  const hero = page.getByRole("region", { name: "Laptop highlights" });
  await expect(hero.getByLabel("Pause slideshow")).toBeVisible();
  await hero.hover();
  await page.clock.fastForward(7000);
  await expect(
    hero.getByRole("button", { name: titles[0], exact: true }),
  ).toBeVisible();
  await page.mouse.move(0, 0);
  await page.clock.runFor(5900);
  await expect(
    hero.getByRole("button", { name: titles[0], exact: true }),
  ).toBeVisible();
  await page.clock.runFor(200);
  await expect(
    hero.getByRole("button", { name: titles[1], exact: true }),
  ).toBeVisible();
  await hero.getByLabel("Next slide").focus();
  await page.clock.fastForward(7000);
  await expect(
    hero.getByRole("button", { name: titles[1], exact: true }),
  ).toBeVisible();
  await hero.getByLabel("Pause slideshow").click();
  await page.getByLabel("Search inventory").focus();
  await page.mouse.move(0, 0);
  await page.clock.fastForward(7000);
  await expect(
    hero.getByRole("button", { name: titles[1], exact: true }),
  ).toBeVisible();
});

test("each guide opens its laptop collection", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 360, height: 640 });
  for (const [i, href] of destinations.entries()) {
    await page.goto("/");
    await page.getByLabel("Play slideshow").waitFor();
    await page.getByLabel(new RegExp("Show slide " + (i + 1) + ":")).click();
    await page.getByRole("button", { name: titles[i], exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("link")).toBeInViewport();
    await dialog.getByRole("link").click();
    await expect(page).toHaveURL(href);
    await expect(
      page.getByRole("heading", { name: "Laptops", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".gridCards article").first()).toBeVisible();
  }
});
