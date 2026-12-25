import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import { check, demo } from "./db.ts";
const root = "public/uploads/products/";
export const localPhotos = {
  async save(file: File) {
    check(
      demo() && file.size > 0 && file.size <= 5000000,
      "File must be at most five megabytes",
    );
    const image = sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: 24000000,
    });
    check(
      ["jpeg", "png", "webp"].includes((await image.metadata()).format || ""),
      "Use JPG PNG or WebP",
    );
    const bytes = await image
      .rotate()
      .resize({
        width: 1600,
        height: 1600,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 88 })
      .toBuffer();
    const name = randomUUID() + ".webp";
    await mkdir(root, { recursive: true });
    await writeFile(root + name, bytes, { flag: "wx" });
    return "/uploads/products/" + name;
  },
  async remove(url: string) {
    if (demo() && /^\/uploads\/products\/[a-f0-9-]{36}\.webp$/.test(url))
      await unlink("public" + url).catch(() => {});
  },
};
export function photoLink(value: string) {
  if (/^\/images\/products\/[a-z]+\/(?:[1-9]|10)\.webp$/.test(value))
    return value;
  const url = new URL(value);
  check(
    url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      url.href.length <= 1000,
    "Use a direct public HTTPS image URL",
  );
  return url.href;
}
