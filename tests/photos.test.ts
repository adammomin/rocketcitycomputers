import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { seed } from "../lib/seed.ts";
import { categories, photoStatus } from "../lib/catalog.ts";
import { initial } from "../lib/db.ts";
import { migrate } from "../lib/migrate.ts";
import { photoLink } from "../lib/photo-storage.ts";
test("seed has 20 distinct products with 200 valid image references", async () => {
  const units = seed();
  assert.equal(new Set(units.map((u) => u.name)).size, 20);
  assert.deepEqual(
    categories
      .slice(0, 5)
      .map((c) => units.filter((u) => u.category === c).length),
    [10, 4, 2, 2, 2],
  );
  for (const u of units) {
    assert.equal(u.photos.length, 10);
    assert.equal(new Set(u.photos.map((p) => p.url)).size, 10);
    assert.equal(photoStatus(u.photos), "Stock Photos");
    for (const p of u.photos)
      assert.equal((await sharp("public" + p.url).metadata()).format, "webp");
  }
});
test("migration preserves changed records and is idempotent", () => {
  const s = initial();
  s.units = s.units.slice(0, 1);
  s.units[0].name = "Custom";
  delete s.catalogVersion;
  migrate(s);
  migrate(s);
  assert.equal(s.units.length, 20);
  assert.equal(s.units[0].name, "Custom");
});
test("external photos require HTTPS without credentials", () => {
  assert.equal(
    photoLink("https://example.org/file.jpg"),
    "https://example.org/file.jpg",
  );
  for (const url of [
    "javascript:alert(1)",
    "http://example.org/image",
    "https://user:password@example.com/a",
  ])
    assert.throws(() => photoLink(url));
});
test("local storage converts JPEG, PNG and WebP, strips metadata and cleans up", async () => {
  const { localPhotos } = await import("../lib/photo-storage.ts");
  for (const format of ["jpeg", "png", "webp"] as const) {
    const bytes = await sharp("public/laptop.webp")
      .resize(120)
      .withMetadata()
      .toFormat(format)
      .toBuffer();
    const url = await localPhotos.save(
      new File([new Uint8Array(bytes)], "demo." + format),
    );
    try {
      const meta = await sharp(readFileSync("public" + url)).metadata();
      assert.equal(meta.format, "webp");
      assert.equal(meta.exif, undefined);
    } finally {
      await localPhotos.remove(url);
      assert.equal(existsSync("public" + url), false);
    }
  }
  await assert.rejects(localPhotos.save(new File(["not a photo"], "bad.jpg")));
});
