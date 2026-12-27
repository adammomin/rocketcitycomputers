import mysql, {
  type PoolConnection,
  type RowDataPacket,
  type Pool,
} from "mysql2/promise";
import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { catalogListings } from "./listings.ts";
import { inventoryDay } from "./inventory.ts";
import type { AdminItem } from "./inventory.ts";
import type { Listing, Stored } from "./store.ts";

const globals = globalThis as typeof globalThis & { rccPool?: Pool };
export function pool() {
  let {
    MYSQL_HOST: host,
    MYSQL_DATABASE: database,
    MYSQL_USER: user,
    MYSQL_PASSWORD: password,
  } = process.env;
  let port = Number(process.env.MYSQL_PORT || 3306);
  if (process.env.DATABASE_URL) {
    const url = new URL(process.env.DATABASE_URL);
    if (url.protocol !== "mysql:")
      throw Error("Expected a MySQL connection URL");
    host = url.hostname;
    database = decodeURIComponent(url.pathname.slice(1));
    user = decodeURIComponent(url.username);
    password = decodeURIComponent(url.password);
    port = Number(url.port || 3306);
  }
  if (!host || !database || !user || !password)
    throw Error("Incomplete MySQL configuration");
  return (globals.rccPool ??= mysql.createPool({
    host,
    database,
    user,
    password,
    port,
    charset: "utf8mb4",
    connectionLimit: 5,
    queueLimit: 40,
    connectTimeout: 8000,
    ssl:
      process.env.MYSQL_SSL === "true"
        ? { rejectUnauthorized: true }
        : undefined,
  }));
}
async function transaction<T>(run: (c: PoolConnection) => Promise<T>) {
  const c = await pool().getConnection();
  try {
    await c.beginTransaction();
    const out = await run(c);
    await c.commit();
    return out;
  } catch (err) {
    await c.rollback();
    throw err;
  } finally {
    c.release();
  }
}
const hash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export async function login(email: string, password: string) {
  const [rows] = await pool().execute<RowDataPacket[]>(
    "SELECT salt,digest FROM rcc_admins WHERE email=? AND active=1",
    [email],
  );
  const row = rows[0];
  const derived = (await promisify(scrypt)(
    password,
    row?.salt ?? "0".repeat(32),
    64,
  )) as Buffer;
  if (!row || !timingSafeEqual(derived, Buffer.from(row.digest, "hex")))
    return Response.json({}, { status: 401 });
  const token = randomBytes(32).toString("hex");
  await pool().execute("DELETE FROM rcc_sessions WHERE expires<=?", [
    Date.now(),
  ]);
  await pool().execute(
    "INSERT INTO rcc_sessions(token,email,expires) VALUES(?,?,?)",
    [hash(token), email, Date.now() + 3600000],
  );
  return Response.json({ token, record: { active: true } });
}
export async function logout(token: string) {
  await pool().execute("DELETE FROM rcc_sessions WHERE token=?", [hash(token)]);
}
// Serialize first reads from multiple Next.js workers with the same counter
// row used by admin creates. Existing SKUs (including hidden rows) win.
export async function seedCatalog() {
  const day = inventoryDay();
  const defaults = catalogListings();
  await transaction(async (c) => {
    await c.execute(
      "INSERT INTO rcc_days(stamp,sequence_no) VALUES(?,0) ON DUPLICATE KEY UPDATE sequence_no=sequence_no",
      [day],
    );
    const [counter] = await c.execute<RowDataPacket[]>(
      "SELECT sequence_no FROM rcc_days WHERE stamp=? FOR UPDATE",
      [day],
    );
    const [rows] = await c.query<RowDataPacket[]>(
      "SELECT sku FROM rcc_products WHERE sku IN (?)",
      [defaults.map((p) => p.id)],
    );
    const present = new Set(rows.map((r) => r.sku.toUpperCase()));
    const missing = defaults.filter((p) => !present.has(p.id));
    if (!missing.length) return;
    let n = counter[0].sequence_no;
    if (n + missing.length > 999)
      throw Error("Daily inventory number limit reached");
    const values = missing.map((p) => {
      const { name, specs, category, price, grade, cosmetic, photos } = p;
      const notes = [
        p.defects,
        "Included: " + p.included,
        "Battery: " + p.battery,
        p.compat,
      ].join(" · ");
      return [
        p.id,
        day + String(++n).padStart(3, "0"),
        JSON.stringify({
          name,
          specs,
          category,
          price,
          grade,
          cosmetic,
          photos,
          notes,
          sample: true,
          originalCents: 0,
        }),
        p.qty,
        1,
        1,
      ];
    });
    await c.query(
      "INSERT INTO rcc_products(sku,number_id,details,stock,revision,enabled) VALUES ?",
      [values],
    );
    await c.execute("UPDATE rcc_days SET sequence_no=? WHERE stamp=?", [
      n,
      day,
    ]);
  });
}
let ready: Promise<void> | undefined;
function ensureCatalog() {
  return (ready ??= seedCatalog().catch((err) => {
    ready = undefined;
    throw err;
  }));
}
export async function image(url: string, token?: string) {
  const [rows] = await pool().execute<RowDataPacket[]>(
    "SELECT content,enabled FROM rcc_photos JOIN rcc_products USING(sku) WHERE url=?",
    [url],
  );
  if (
    rows[0] &&
    !rows[0].enabled &&
    (!token || !(await inventory(token, undefined, true)).ok)
  )
    return new Response(null, { status: 404 });
  return rows[0]
    ? new Response(new Uint8Array(rows[0].content), {
        headers: {
          "Content-Type": "image/webp",
          "Cache-Control": rows[0].enabled
            ? "public, max-age=86400"
            : "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      })
    : new Response(null, { status: 404 });
}
function listing(r: RowDataPacket, admin = false) {
  const {
    sample,
    name,
    specs,
    category,
    price,
    originalCents,
    grade,
    cosmetic,
    notes,
    photos,
  } = JSON.parse(r.details) as Listing;
  const result: Listing = {
    sample,
    id: r.sku,
    itemNumber: r.number_id,
    name,
    specs,
    category,
    price,
    originalCents,
    grade,
    cosmetic,
    notes,
    photos,
    qty: r.stock - r.reserved,
  };
  return admin
    ? {
        ...result,
        stock: r.stock,
        reserved: r.reserved,
        revision: r.revision,
        enabled: !!r.enabled,
      }
    : result;
}
class Conflict extends Error {}
type Edit = Omit<AdminItem, "photos"> & {
  previousStock: number;
  day: string;
  photos: { upload: boolean; url: string; alt: string; source: string }[];
};
export async function inventory(
  token: string,
  form?: FormData,
  session = false,
) {
  try {
    if (!session) await ensureCatalog();
    return await transaction(async (c) => {
      const [staff] = await c.execute<RowDataPacket[]>(
        "SELECT 1 FROM rcc_sessions s JOIN rcc_admins a USING(email) WHERE s.token=? AND s.expires>? AND a.active=1",
        [hash(token), Date.now()],
      );
      if (!staff.length) return Response.json({}, { status: 401 });
      if (session) return Response.json({ ok: true });
      if (!form) {
        const [rows] = await c.query<RowDataPacket[]>(
          "SELECT * FROM rcc_products ORDER BY number_id DESC",
        );
        return Response.json(rows.map((r) => listing(r, true)));
      }
      const d = JSON.parse(String(form.get("payload"))) as Edit;
      let id = d.id;
      let sample = false;
      const existing = new Set<string>();
      if (id) {
        const [rows] = await c.execute<RowDataPacket[]>(
          "SELECT * FROM rcc_products WHERE sku=? FOR UPDATE",
          [id],
        );
        const old = rows[0];
        if (
          !old ||
          old.revision !== d.revision ||
          old.stock !== d.previousStock ||
          old.reserved > d.stock
        )
          throw new Conflict();
        sample = JSON.parse(old.details).sample === true && d.sample !== false;
        const [files] = await c.execute<RowDataPacket[]>(
          "SELECT url FROM rcc_photos WHERE sku=?",
          [id],
        );
        for (const f of files) existing.add(f.url);
      } else {
        await c.execute(
          "INSERT INTO rcc_days(stamp,sequence_no) VALUES(?,1) ON DUPLICATE KEY UPDATE sequence_no=sequence_no+1",
          [d.day],
        );
        const [rows] = await c.execute<RowDataPacket[]>(
          "SELECT sequence_no FROM rcc_days WHERE stamp=?",
          [d.day],
        );
        const n = rows[0].sequence_no;
        if (n > 999) throw new Conflict();
        const number = d.day + String(n).padStart(3, "0");
        id = "RCC-ITEM-" + number;
        await c.execute(
          "INSERT INTO rcc_products(sku,number_id,details,stock,revision,enabled) VALUES(?,?,'{}',0,0,0)",
          [id, number],
        );
      }
      const photos = [];
      for (const [i, p] of d.photos.entries()) {
        let url = p.url;
        if (p.upload) {
          const file = form.get("photo" + i) as File;
          url =
            "/api/item-photo/" +
            randomBytes(8).toString("hex").slice(0, 15) +
            "/" +
            randomBytes(16).toString("hex") +
            ".webp";
          await c.execute(
            "INSERT INTO rcc_photos(url,sku,content) VALUES(?,?,?)",
            [url, id, Buffer.from(await file.arrayBuffer())],
          );
        } else if (url.startsWith("/api/item-photo/") && !existing.delete(url))
          throw new Conflict();
        photos.push({ url, alt: p.alt, source: p.source });
      }
      for (const url of existing)
        await c.execute("DELETE FROM rcc_photos WHERE sku=? AND url=?", [
          id,
          url,
        ]);
      const {
        name,
        specs,
        category,
        price,
        originalCents,
        grade,
        cosmetic,
        notes,
      } = d;
      await c.execute(
        "UPDATE rcc_products SET details=?,stock=?,revision=revision+1,enabled=? WHERE sku=?",
        [
          JSON.stringify({
            sample,
            name,
            specs,
            category,
            price,
            originalCents,
            grade,
            cosmetic,
            notes,
            photos,
          }),
          d.stock,
          d.enabled,
          id,
        ],
      );
      const [saved] = await c.execute<RowDataPacket[]>(
        "SELECT * FROM rcc_products WHERE sku=?",
        [id],
      );
      return Response.json(listing(saved[0], true));
    });
  } catch (e) {
    if (e instanceof Conflict) return Response.json({}, { status: 400 });
    throw e;
  }
}
type Order = Stored & {
  owner: string;
  environment: string;
  fulfillmentMethod: string;
};
type RequestData = {
  action: string;
  data: Order;
  orderId: string;
  owner: string;
  environment: string;
  paypalOrderId: string;
};
async function adjust(
  c: PoolConnection,
  order: Order,
  op: "reserve" | "cash" | "release" | "paid",
) {
  for (const line of [...order.snapshot.lines].sort((a, b) =>
    a.id.localeCompare(b.id),
  )) {
    const [rows] = await c.execute<RowDataPacket[]>(
      "SELECT * FROM rcc_products WHERE sku=? FOR UPDATE",
      [line.id],
    );
    const r = rows[0];
    if (!r) throw new Conflict();
    const item = listing(r);
    const taking = op === "reserve" || op === "cash";
    if (
      taking
        ? item.sample ||
          !r.enabled ||
          item.qty < line.qty ||
          item.price !== line.price ||
          item.category !== line.category
        : r.reserved < line.qty
    )
      throw new Conflict();
    const stock = r.stock - (op === "paid" || op === "cash" ? line.qty : 0);
    const held =
      r.reserved +
      (op === "reserve" ? line.qty : op === "cash" ? 0 : -line.qty);
    await c.execute("UPDATE rcc_products SET stock=?,reserved=? WHERE sku=?", [
      stock,
      held,
      line.id,
    ]);
  }
}
export async function mysqlStore(input: object) {
  await ensureCatalog();
  const q = input as RequestData;
  return transaction(async (c) => {
    const now = Date.now();
    const [expired] = await c.execute<RowDataPacket[]>(
      "SELECT * FROM rcc_orders WHERE status_code='created' AND expires<? LIMIT 100 FOR UPDATE",
      [now],
    );
    for (const old of expired) {
      await adjust(c, JSON.parse(old.details), "release");
      await c.execute(
        "UPDATE rcc_orders SET status_code='expired' WHERE order_id=?",
        [old.order_id],
      );
    }
    if (q.action === "catalog") {
      const [rows] = await c.query<RowDataPacket[]>(
        "SELECT * FROM rcc_products WHERE enabled=1 ORDER BY number_id DESC",
      );
      return rows.map((r) => listing(r));
    }
    if (q.action === "create") {
      const d = q.data,
        cash = d.paymentMethod === "cash_pickup";
      if (cash && d.fulfillmentMethod !== "local_pickup") throw new Conflict();
      await adjust(c, d, cash ? "cash" : "reserve");
      await c.execute(
        "INSERT INTO rcc_orders(order_id,status_code,expires,details) VALUES(?,?,?,?)",
        [d.orderId, d.paymentStatus, now + 1800000, JSON.stringify(d)],
      );
      return d;
    }
    const [rows] = await c.execute<RowDataPacket[]>(
      "SELECT * FROM rcc_orders WHERE order_id=? FOR UPDATE",
      [q.orderId],
    );
    if (!rows.length) throw new Conflict();
    const d: Order = JSON.parse(rows[0].details);
    if (d.owner !== q.owner || d.environment !== q.environment)
      throw new Conflict();
    const status = (d.paymentStatus = rows[0].status_code);
    if (q.action === "link" && status === "created")
      d.paypalOrderId = q.paypalOrderId;
    if (q.action === "cancel" && status === "created") {
      await adjust(c, d, "release");
      d.paymentStatus = "cancelled";
    }
    if (q.action === "lock" || q.action === "paid") {
      if (
        !q.paypalOrderId ||
        q.paypalOrderId !== d.paypalOrderId ||
        !["created", "capturing", "paid"].includes(status)
      )
        throw new Conflict();
      if (q.action === "lock" && status === "created")
        d.paymentStatus = "capturing";
      if (q.action === "paid" && status === "capturing") {
        await adjust(c, d, "paid");
        Object.assign(d, q.data, {
          paymentStatus: "paid",
          orderStatus: "processing",
        });
      }
    }
    if (q.action !== "read")
      await c.execute(
        "UPDATE rcc_orders SET status_code=?,details=?,transaction_id=? WHERE order_id=?",
        [
          d.paymentStatus,
          JSON.stringify(d),
          d.transactionId || null,
          d.orderId,
        ],
      );
    return d;
  });
}
