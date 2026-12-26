import { test, expect } from "@playwright/test";
const titles = [
  "Shop Refurbished Laptops",
  "Our Quality Inspection Process",
  "Buy With Confidence",
  "Explore Laptop Condition Grades",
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
        if (i === 0)
          await expect(cta).toHaveAttribute("href", "/category/laptops");
        else {
          await cta.click();
          await expect(page.getByRole("dialog")).toBeVisible();
          await page.keyboard.press("Escape");
          await expect(page.getByRole("dialog")).toBeHidden();
        }
        await next.click();
      }
      console.log(view, sizes);
      await expect(hero.getByText(titles[0])).toBeVisible();
      await prev.click();
      await expect(hero.getByText(titles[3])).toBeVisible();
      await hero.getByLabel(/Show slide 2:/).click();
      await page.keyboard.press("ArrowLeft");
      await expect(hero.getByText(titles[0])).toBeVisible();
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
        await expect(hero.getByText(titles[1])).toBeVisible();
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
  await expect(hero.getByText(titles[0])).toBeVisible();
  await page.mouse.move(0, 0);
  await page.clock.runFor(5900);
  await expect(hero.getByText(titles[0])).toBeVisible();
  await page.clock.runFor(200);
  await expect(hero.getByText(titles[1])).toBeVisible();
  await hero.getByLabel("Next slide").focus();
  await page.clock.fastForward(7000);
  await expect(hero.getByText(titles[1])).toBeVisible();
  await hero.getByLabel("Pause slideshow").click();
  await page.getByLabel("Search inventory").focus();
  await page.mouse.move(0, 0);
  await page.clock.fastForward(7000);
  await expect(hero.getByText(titles[1])).toBeVisible();
});
