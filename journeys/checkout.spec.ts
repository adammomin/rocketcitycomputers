import { test, expect } from "@playwright/test";
for (const cash of [true, false])
  test(
    cash ? "Cash pickup and wishlist" : "PayPal checkout and coupon",
    async ({ page }) => {
      page.setDefaultTimeout(25000);
      await page.setViewportSize({ width: cash ? 375 : 1440, height: 920 });
      await page.goto(cash ? "/product/RCC-CHA-0008" : "/product/RCC-DOC-0006");
      const qty = page.getByLabel("Product quantity");
      await expect(qty).toHaveValue("1");
      await expect(qty.locator("option")).toHaveCount(cash ? 5 : 3);
      if (cash) {
        await page.getByRole("button", { name: "Add to Wishlist" }).click();
        await expect(page.getByText("Added to wishlist")).toBeVisible();
        await expect(page.locator('header a[href="/wishlist"] b')).toHaveText(
          "1",
        );
        await page.getByText("View wishlist").click();
        await expect(page).toHaveURL(/wishlist$/);
        await page.reload();
        await page.locator("article h3").click();
        await expect(
          page.getByRole("button", { name: "Remove from wishlist" }),
        ).toBeVisible();
      }
      await qty.selectOption("2");
      await page.getByRole("button", { name: "Add to Cart" }).click();
      const modal = page.getByRole("dialog", { name: "Added to Cart" });
      await expect(modal).toContainText(cash ? "$38.00" : "$138.00");
      await modal.locator("select").selectOption("1");
      await expect(page.locator('header a[href="/cart"] b')).toHaveText("1");
      await modal.locator("select").selectOption("2");
      await expect(page.locator('header a[href="/cart"] b')).toHaveText("2");
      await modal
        .getByRole("button", {
          name: cash ? "Cash on Pickup" : "PayPal / PayPal Pay Later",
        })
        .click();
      await expect(page).toHaveURL(
        cash ? /fulfillment=pickup&method=cash/ : /method=paypal/,
      );
      await page.locator("[name=name]").fill("Test Buyer");
      await page.getByLabel("Email address").fill("demo@example.test");
      await page.getByLabel("Phone number").fill("2025550145");
      await page
        .getByLabel("Coupon / Promo Code")
        .fill(cash ? "MADISON15" : "ROCKET10");
      await page.getByRole("button", { name: "Apply" }).click();
      await expect(page.locator(".grand")).toContainText(cash ? "$25.07" : "—");
      if (cash) {
        await expect(
          page.getByLabel("Cash on Pickup", { exact: true }),
        ).toBeChecked();
        await expect(page.locator("[name=deliverystreet]")).toHaveCount(0);
        await expect(page.locator("main")).toContainText("8470 Hwy 72 W");
        await page
          .getByRole("button", { name: "Place Pickup Order (Pay Cash)" })
          .click();
      } else {
        await expect(page.getByLabel("PayPal", { exact: true })).toBeChecked();
        await page.getByLabel("PayPal Pay Later", { exact: true }).check();
        for (const [k, v] of Object.entries({
          street: "100 Sample St",
          city: "Test",

          zip: "35801",
        }))
          await page.locator("[name=delivery" + k + "]").fill(v);
        await page.locator("[name=deliverystate]").selectOption("AL");
        await expect(page.locator(".grand")).toContainText("$145.88");
        await page.locator("[name=deliveryzip]").fill("35203");
        await expect(page.locator(".grand")).toContainText("$147.12");
        await page.locator("[name=deliverystate]").selectOption("HI");
        await page.locator("[name=deliveryzip]").fill("96815");
        await expect(page.locator(".grand")).toContainText("$143.70");
        await expect(page.locator("aside")).toContainText("Out-of-State");
        await page.getByRole("button", { name: /Simulate Payment/ }).click();
      }
      await expect(page).toHaveURL(/checkout\/success\/RCC-[A-F0-9]{10}$/);
      await expect(page.locator(".receipt")).toContainText(
        cash ? "Order Reserved – Pay Cash at Pickup" : "Payment Confirmed",
      );
      await expect(page.locator(".receipt")).toContainText(
        cash ? "Balance due at pickup $25.07" : "PayPal Pay Later",
      );
      await expect(page.locator(".receipt")).toContainText(
        cash ? "Get Directions" : "SIM-",
      );
      await expect(page.locator('header a[href="/cart"] b')).toHaveText("0");
      expect(await page.evaluate(() => document.body.scrollWidth)).toBe(
        cash ? 375 : 1440,
      );
      await page.reload();
      await expect(page.locator(".receipt")).toContainText(
        cash ? "AL Sales Tax (9.0%)" : "Zones 7–8",
      );
      await expect(page.locator(".receipt")).toContainText(
        cash ? "HP 90W" : "Dell WD19S",
      );
    },
  );
