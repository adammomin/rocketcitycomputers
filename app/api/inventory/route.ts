import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { z } from "zod";
import {
  adminCookie,
  backend,
  inventoryDay,
  inventoryRequest,
  isStaff,
} from "../../../lib/inventory";
import { categories } from "../../../lib/catalog";
import { photoLink } from "../../../lib/photo-storage";
import { mysqlEnabled, storeEnabled } from "../../../lib/store";
const integer = z.number().int().nonnegative();
const amount = integer.max(99999999);
const item = z.object({
  id: z
    .string()
    .regex(/^RCC-[A-Z]+-\d+$/)
    .optional(),
  revision: integer,
  previousStock: integer,
  name: z.string().trim().min(1).max(150),
  specs: z.string().trim().min(1).max(350),
  notes: z.string().trim().max(5000),
  grade: z.enum(["Used", "Refurbished"]),
  cosmetic: z.enum(["A", "B"]),
  category: z.string().refine((v) => categories.includes(v)),
  stock: integer.max(99999),
  enabled: z.boolean(),
  sample: z.boolean().optional(),
  price: amount.positive(),
  originalCents: amount,
  photos: z
    .array(
      z.object({
        upload: z.boolean(),
        url: z.string().max(1000),
        alt: z.string().trim().min(1).max(180),
        source: z.enum(["stock", "actual"]),
      }),
    )
    .min(1)
    .max(10),
});
const fail = (error: string, status = 400) =>
  NextResponse.json({ error }, { status });
const attempts = new Map<string, number>();
let minute = 0;
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    (process.env.RCC_ORIGIN
      ? origin !== process.env.RCC_ORIGIN
      : !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
        new URL(origin).host !== req.headers.get("host"))
  )
    return fail("Invalid origin", 403);
  const action = req.nextUrl.searchParams.get("action");
  const size = Number(req.headers.get("content-length"));
  const token = req.cookies.get(adminCookie)?.value;
  if (action === "logout") {
    if (token && mysqlEnabled())
      await (await import("../../../lib/mysql")).logout(token);
    const res = NextResponse.json({ ok: true });
    res.cookies.delete(adminCookie);
    return res;
  }
  if (!storeEnabled())
    return fail("Connect the store database to manage inventory.", 503);
  try {
    if (action === "login") {
      if (
        size > 4096 ||
        !req.headers.get("content-type")?.startsWith("application/json")
      )
        return fail("Invalid login request");
      const { email, password } = await req.json();
      if (
        typeof email !== "string" ||
        typeof password !== "string" ||
        !password ||
        !email
      )
        return fail("Enter your email and password.");
      const bucket = Math.floor(Date.now() / 60000);
      if (minute !== bucket) {
        attempts.clear();
        minute = bucket;
      }
      const key = email.trim().toLowerCase();
      const n = attempts.get(key) || 0;
      if (n >= 8 || attempts.size > 500)
        return fail("Please wait a minute before signing in again.", 429);
      attempts.set(key, n + 1);
      const auth = mysqlEnabled()
        ? await (await import("../../../lib/mysql")).login(key, password)
        : await fetch(
            backend("/api/collections/inventory_admins/auth-with-password"),
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ identity: key, password }),
              redirect: "error",
              cache: "no-store",
              signal: AbortSignal.timeout(10000),
            },
          );
      if (!auth.ok)
        return fail(
          "Check your credentials or ask the owner to activate your inventory account.",
          401,
        );
      const data = await auth.json();
      if (!data.record?.active || !(await isStaff(data.token)))
        return fail("Inventory access unavailable.", 403);
      attempts.delete(key);
      const res = NextResponse.json({ ok: true });
      res.cookies.set(adminCookie, data.token, {
        httpOnly: true,
        secure: origin.startsWith("https:"),
        sameSite: "strict",
        path: "/",
        maxAge: 3600,
      });
      return res;
    }
    if (!token || !(await isStaff(token)))
      return fail("Sign in again to edit inventory.", 401);
    if (
      action !== "save" ||
      !req.headers.get("content-type")?.startsWith("multipart/form-data")
    )
      return fail("Invalid request.");
    if (!size || size > 42000000)
      return fail("Reduce the image sizes and retry.", 413);
    const body = await req.formData();
    const parsed = item.safeParse(JSON.parse(String(body.get("item"))));
    if (!parsed.success)
      return fail("Check product fields, price and image labels.");
    const data = parsed.data;
    const form = new FormData();
    for (const [i, photo] of data.photos.entries()) {
      if (photo.upload) {
        const f = body.get("photo" + i);
        if (!(f instanceof File) || !f.size || f.size > 12000000)
          return fail("Select a photo under 12 MB.");
        try {
          const im = sharp(Buffer.from(await f.arrayBuffer()), {
            limitInputPixels: 50000000,
          });
          if (
            !["jpeg", "png", "webp", "heif", "avif"].includes(
              (await im.metadata()).format || "",
            )
          )
            throw Error();
          const bytes = await im
            .rotate()
            .resize({
              width: 1800,
              height: 1800,
              fit: "inside",
              withoutEnlargement: true,
            })
            .webp({ quality: 88 })
            .toBuffer();
          if (bytes.length > 4000000) throw Error();
          form.append(
            "photo" + i,
            new Blob([new Uint8Array(bytes)], { type: "image/webp" }),
            "item.webp",
          );
        } catch {
          return fail(
            "Cannot read image " +
              (i + 1) +
              ". Try a smaller JPEG, PNG or WebP.",
          );
        }
      } else if (
        !/^\/api\/item-photo\/[a-z0-9]{15}\/[\w-]+\.webp$/.test(photo.url)
      ) {
        try {
          photo.url = photoLink(photo.url);
        } catch {
          return fail("Use a public HTTPS image URL.");
        }
      }
    }
    form.set("payload", JSON.stringify({ ...data, day: inventoryDay() }));
    const result = await inventoryRequest(token, form);
    if (!result.ok)
      return fail(
        result.status === 400
          ? "Save rejected. Check stock and images, or reload if the item changed."
          : "Save failed. Check your session and refresh inventory.",
        result.status,
      );
    return NextResponse.json(await result.json());
  } catch {
    return fail(
      "Could not complete the request. Refresh inventory before retrying.",
      503,
    );
  }
}
