import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
const mysqlTest =
  process.env.RCC_BACKEND !== "pocketbase" &&
  /^mysql:\/\/root:[a-f0-9]+@127\.0\.0\.1:\d+\/inventory_qa$/.test(
    process.env.DATABASE_URL || "",
  );
const baseURL = process.env.RCC_ORIGIN;
const password = process.env.QA_PASSWORD;
assert.ok(
  password &&
    [baseURL, process.env.RCC_STORE_URL].every((value) =>
      /^http:\/\/127\.0\.0\.1:\d+$/.test(value),
    ),
  "Use an isolated inventory test server.",
);
const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  baseURL,
  viewport: { width: 390, height: 844 },
  hasTouch: true,
});
const page = await context.newPage();
page.setDefaultTimeout(30000);
const api = context.request;
const endpoint = "/api/inventory?action=";
const headers = { origin: baseURL };
const name = "Latitude QA " + randomUUID().slice(0, 6);
const button = (text) => page.getByRole("button", { name: text, exact: true });
const shot = async (slug) =>
  page.screenshot({ path: "test-results/inventory/" + slug + ".png" });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.goto("/admin");
  await expect(page.getByText("Inventory sign in")).toBeVisible();
  assert.equal(
    (await api.post(endpoint + "save", { headers, data: {} })).status(),
    401,
  );
  assert.equal(
    (
      await api.post(endpoint + "login", {
        headers,
        data: { email: "inactive@example.test", password },
      })
    ).status(),
    401,
  );
  await page.getByLabel("Admin email").fill("active@example.test");
  await page.getByLabel("Password").fill(password);
  await button("Sign in").click();
  await button("Add Item").click();
  await expect(page.getByLabel("Item number")).not.toBeEditable();
  await page.getByLabel("Title").fill(name);
  await page.getByLabel("Short specs").fill("Core i5 · 16 GB RAM · 256 GB SSD");
  await page
    .getByLabel("Detailed notes")
    .fill("Light marks on lid. Includes charger.");
  await page.getByLabel("Sale price").fill("199");
  await page.getByLabel("Original price").fill("249");
  await shot("add-mobile");
  const photos = Array.from(
    { length: 10 },
    (_, i) => "public/images/products/latitude/" + (i + 1) + ".webp",
  );
  await expect(
    page.locator('dialog input[accept="image/*"][capture=environment]'),
  ).toHaveCount(1);
  await page.getByLabel("Add main image").setInputFiles(photos);
  await page.getByLabel("Image label 1", { exact: true }).fill("Dell · Front");
  await expect(
    page.locator("dialog input[accept='image/*'][capture=environment]"),
  ).toHaveCount(0);
  await page
    .getByLabel("Image label 2", { exact: true })
    .scrollIntoViewIfNeeded();
  await shot("photos-mobile");
  const save = async (label, expectedName = name) => {
    const response = page.waitForResponse(
      (res) => res.url().includes("inventory?action=save"),
      { timeout: 18000 },
    );
    await button(label).click();
    const r = await response;
    if (!r.ok()) throw Error("Save " + r.status() + " " + (await r.text()));
    await page.waitForURL(/saved=/);
    let data;
    if (mysqlTest) {
      const mysql = (await import("mysql2/promise")).default;
      const db = await mysql.createConnection(process.env.DATABASE_URL);
      try {
        const [rows] = await db.query("SELECT * FROM rcc_products");
        data = rows
          .map((row) => ({
            ...JSON.parse(row.details),
            id: row.sku,
            itemNumber: row.number_id,
            stock: row.stock,
            revision: row.revision,
            enabled: !!row.enabled,
          }))
          .find((p) => p.name === expectedName);
      } finally {
        await db.end();
      }
    } else {
      const auth = await api.post(
        process.env.RCC_STORE_URL +
          "/api/collections/inventory_admins/auth-with-password",
        { data: { identity: "active@example.test", password } },
      );
      const result = await api.get(
        process.env.RCC_STORE_URL + "/api/rcc/inventory",
        {
          headers: {
            Authorization: (await auth.json()).token,
            "X-Store-Key": process.env.RCC_STORE_KEY,
          },
        },
      );
      data = (await result.json()).find((p) => p.name === name);
    }
    assert.ok(data);
    await expect(page.getByRole("status")).toContainText(data.itemNumber);
    return data;
  };
  const first = await save("Save Item");
  assert.match(first.itemNumber, mysqlTest ? /^\d{6}021$/ : /^\d{6}001$/);
  assert.equal(first.photos.length, 10);
  assert.equal(first.photos[0].alt, "Dell · Front");
  for (const p of first.photos)
    assert.equal((await api.get(p.url)).status(), 200);
  console.log("10 photos persisted", first.itemNumber);
  await page.goto("/");
  const card = page.locator("article").filter({ hasText: name });
  await expect(card).toContainText("Refurbished · Grade A");
  await expect(card).toContainText(first.itemNumber);
  await expect(card.locator("s")).toHaveText("$249.00");
  await expect(card.getByText("Edit Item")).toBeVisible();
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({ path: "test-results/inventory/card.png" });
  await card.getByRole("button", { name: "Add to Wishlist" }).click();
  await expect(
    card.getByRole("button", { name: "Remove from wishlist" }),
  ).toBeVisible();
  await card.getByRole("link", { name: "Preview" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.locator(".thumbs button")).toHaveCount(10);
  await page.getByLabel("View image 10").click();
  await shot("preview-mobile");
  await expect(page.getByText(/Light marks/)).toBeVisible();
  await button("Add to Cart").click();
  await expect(
    page.getByRole("dialog", { name: "Added to Cart" }),
  ).toContainText("$199.00");
  await button("Close cart").click();
  await page.getByRole("link", { name: "Edit Item" }).click();
  await expect(page.getByLabel("Item number")).toHaveValue(first.itemNumber);
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.getByRole("combobox", { name: "Condition" }).selectOption("Used");
  await page
    .getByRole("combobox", { name: "Grade", exact: true })
    .selectOption("B");
  await page.getByLabel("Sale price").fill("249");
  await shot("edit-desktop");
  await button("Move image 2 up").click();
  await button("Delete image 3").click();
  await page
    .getByLabel("Replace image 2", { exact: true })
    .setInputFiles(photos[4]);
  await page.getByLabel("Image URL").fill("https://example.test/sample.webp");
  await button("Apply URL").click();
  const updated = await save("Update Item");
  assert.equal(updated.itemNumber, first.itemNumber);
  assert.equal(updated.photos.length, 10);
  assert.equal(updated.photos[0].url, first.photos[1].url);
  assert.notEqual(updated.photos[1].url, first.photos[0].url);
  assert.equal(updated.photos[9].url, "https://example.test/sample.webp");
  for (const p of updated.photos.slice(0, 9))
    assert.equal((await api.get(p.url)).status(), 200);
  await page.goto("/product/" + first.id);
  await expect(page.getByText("Used · Grade B")).toBeVisible();
  await expect(page.locator(".item-price s")).toHaveCount(0);
  await expect(page.locator(".item-price")).toHaveText("$249.00");
  if (mysqlTest) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/admin/items");
    await expect(
      page.getByRole("button", { name: "Edit Item", exact: true }),
    ).toHaveCount(21);
    await page.getByLabel("Find inventory").fill("RCC-LAP-0001");
    await button("Edit Item").click();
    const number = await page.getByLabel("Item number").inputValue();
    await page.getByLabel("Title", { exact: true }).fill("Updated Latitude QA");
    await page.getByLabel("Short specs").fill("32 GB RAM · 512 GB SSD");
    await page.getByLabel("Detailed notes").fill("Checked sample description");
    await page.getByLabel("Sale price").fill("185");
    await page.getByLabel("Original price").fill("235");
    await page.locator('input[name="stock"]').fill("4");
    await button("Move image 2 up").click();
    await button("Delete image 3").click();
    await page
      .getByLabel("Replace image 1", { exact: true })
      .setInputFiles(photos[3]);
    const edited = await save("Update Item", "Updated Latitude QA");
    assert.equal(edited.itemNumber, number);
    assert.equal(edited.stock, 4);
    assert.equal(edited.photos.length, 9);
    assert.equal(edited.photos[1].url, "/images/products/latitude/1.webp");
    assert.ok(edited.photos[0].url.startsWith("/api/item-photo/"));
    assert.equal(edited.sample, true);
    const { pool, seedCatalog } = await import("../lib/mysql.ts");
    try {
      const snapshot = async () =>
        (await pool().query("SELECT * FROM rcc_products ORDER BY sku"))[0];
      const before = await snapshot();
      assert.equal(before.length, 21);
      await Promise.all([seedCatalog(), seedCatalog()]);
      assert.deepEqual(await snapshot(), before);
    } finally {
      await pool().end();
    }
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Edit Item", exact: true }),
    ).toHaveCount(21);
    await page.goto("/");
    await expect(page.locator(".gridCards article")).toHaveCount(21);
    await expect(
      page.locator("article").filter({ hasText: "Updated Latitude QA" }),
    ).toContainText("$185.00");
    await page.goto("/product/RCC-LAP-0001");
    await page.reload();
    await expect(page.locator(".item-price s")).toHaveText("$235.00");
    await expect(page.getByText("Checked sample description")).toBeVisible();
    await expect(page.locator(".thumbs button")).toHaveCount(9);
    assert.equal((await api.get(edited.photos[0].url)).status(), 200);
    console.log(
      "21 listings retained after sample edit, concurrent reseed and refresh",
    );
  }
  const postItem = async (item) =>
    api.post(endpoint + "save", {
      headers,
      multipart: { item: JSON.stringify(item) },
    });
  const input = {
    ...updated,
    previousStock: updated.stock,
    revision: first.revision,
    photos: [
      {
        upload: false,
        url: "https://example.test/sample.webp",
        alt: "Front",
        source: "stock",
      },
    ],
  };
  assert.equal((await postItem(input)).status(), 400);
  assert.equal(
    (
      await postItem({ ...input, photos: Array(11).fill(input.photos[0]) })
    ).status(),
    400,
  );
  assert.equal(
    (
      await postItem({
        ...input,
        photos: [
          { ...input.photos[0], url: "http://example.test/invalid.jpg" },
        ],
      })
    ).status(),
    400,
  );
  console.log(
    "Edit, preservation, reordering, deletion, price and cart verified",
  );
  const added = await Promise.all(
    Array.from({ length: 6 }, (_, i) =>
      postItem({
        ...input,
        enabled: false,
        id: undefined,
        revision: 0,
        name: name + " hidden " + i,
      }),
    ),
  );
  console.log(
    "Concurrent save responses",
    added.map((x) => x.status()),
  );
  const numbers = await Promise.all(
    added.map(async (r) => (await r.json()).itemNumber),
  );
  assert.ok(added.every((x) => x.ok()));
  assert.equal(new Set(numbers).size, 6);
  assert.deepEqual(
    numbers.map(Number).sort(),
    Array.from({ length: 6 }, (_, i) => Number(first.itemNumber) + 1 + i),
  );
  await page.goto("/admin/items");
  await button("Sign out").click();
  await expect(page.getByText("Inventory sign in")).toBeVisible();
  await page.goto("/product/" + first.id);
  await expect(page.getByText("Edit Item")).toHaveCount(0);
  assert.equal((await postItem(input)).status(), 401);
  assert.deepEqual(errors, []);
  console.log("Admin inventory tests passed");
} catch (e) {
  await shot("last-error");
  throw e;
} finally {
  await browser.close();
}
