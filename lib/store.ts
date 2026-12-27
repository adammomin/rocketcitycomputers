import type { Photo } from "./catalog.ts";
import { createHash } from "node:crypto";
import { z } from "zod";
import { states, validZip } from "./rates.ts";
import { totals } from "./pricing.ts";
export const testSku = "RCC-TEST-001";
export const environment = () => process.env.PAYPAL_ENVIRONMENT;
export const paymentsEnabled = () =>
  process.env.NEXT_PUBLIC_PAYMENTS_ENABLED === "true";
export const gateway = () =>
  !!(
    paymentsEnabled() &&
    process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID?.trim() &&
    process.env.PAYPAL_CLIENT_SECRET?.trim() &&
    ["sandbox", "live"].includes(environment() || "")
  );
export const mysqlEnabled = () =>
  !process.env.RCC_TEST_DB &&
  (process.env.RCC_BACKEND === "mysql" ||
    (!process.env.RCC_BACKEND &&
      !!process.env.DATABASE_URL?.startsWith("mysql://")));
export const storeEnabled = () =>
  mysqlEnabled() ||
  !!(
    process.env.RCC_STORE_KEY?.trim() &&
    process.env.RCC_STORE_URL?.trim() &&
    (!process.env.RCC_TEST_DB || process.env.RCC_STORE_TEST === "1")
  );
export const previewCatalog = () =>
  process.env.NODE_ENV === "production" && !storeEnabled() && !gateway();
export const exclusive = () =>
  storeEnabled() &&
  (!process.env.RCC_TEST_DB ||
    process.env.NODE_ENV === "production" ||
    environment() === "live" ||
    gateway() ||
    process.env.RCC_PAYMENTS === "1");
export const ownerOf = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export async function store<T>(data: object): Promise<T> {
  if (!storeEnabled()) throw Error("Store unavailable");
  if (mysqlEnabled())
    return (await import("./mysql.ts")).mysqlStore(data) as Promise<T>;
  const url = new URL("/api/rcc/store", process.env.RCC_STORE_URL);
  if (
    url.protocol !== "https:" &&
    !["127.0.0.1", "localhost"].includes(url.hostname)
  )
    throw Error("Secure store URL required");
  const res = await fetch(url, {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      "X-Store-Key": process.env.RCC_STORE_KEY!,
    },
    body: JSON.stringify({ payload: JSON.stringify(data) }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw Error("Store request failed");
  return res.json();
}
export type Listing = {
  sample?: boolean;
  itemNumber?: string;
  originalCents?: number;
  notes?: string;
  grade?: string;
  cosmetic?: string;
  photos?: Photo[];
  id: string;
  name: string;
  specs: string;
  category: string;
  price: number;
  qty: number;
};
export const catalog = () => store<Listing[]>({ action: "catalog" });
const text = z.string().trim().min(1).max(120);
const address = z.object({
  street: text,
  city: text,
  state: z
    .string()
    .toUpperCase()
    .refine((v) => states.includes(v)),
  zip: z.string().refine(validZip),
});
export const orderInput = z
  .object({
    cartItems: z
      .array(
        z.object({
          id: z.string().regex(/^RCC-[A-Z]+-\d+$/),
          qty: z.number().int().min(1).max(20),
        }),
      )
      .min(1)
      .max(100),
    customerInfo: z.object({
      name: text,
      email: z.email().max(254),
      phone: z
        .string()
        .trim()
        .max(25)
        .regex(/^[+\d(). -]+$/)
        .refine((v) => /^1?\d{10}$/.test(v.replace(/\D/g, ""))),
      shippingAddress: address.optional(),
      billingAddress: address.optional(),
    }),
    fulfillmentMethod: z.enum(["shipping", "local_pickup"]),
    paymentMethod: z.enum(["cash_pickup", "paypal", "card"]),
    coupon: z.enum(["", "ROCKET10", "MADISON15"]).default(""),
    total: z.number().int().optional(),
  })
  .refine(
    (v) =>
      v.fulfillmentMethod === "local_pickup" ||
      (v.paymentMethod !== "cash_pickup" && !!v.customerInfo.shippingAddress),
  )
  .refine(
    (v) => new Set(v.cartItems.map((i) => i.id)).size === v.cartItems.length,
  );
export function quoteOrder(
  input: z.infer<typeof orderInput>,
  products: Listing[],
) {
  const lines = input.cartItems.map(({ id, qty }) => {
    const p = products.find((x) => x.id === id);
    if (!p || p.qty < qty || !Number.isSafeInteger(p.price) || p.price < 1)
      throw Error("Stock changed");
    return { id, qty, price: p.price, name: p.name, category: p.category };
  });
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const pickup = input.fulfillmentMethod === "local_pickup";
  if (lines.some((x) => x.id === testSku) && input.coupon)
    throw Error("Test price is fixed");
  const bill = totals(
    lines,
    pickup,
    input.coupon,
    input.customerInfo.shippingAddress,
  );
  if (
    !Number.isSafeInteger(bill.total) ||
    bill.total <= 0 ||
    (input.total !== undefined && input.total !== bill.total)
  )
    throw Error("Total changed");
  return { lines, subtotal, bill, customer: input.customerInfo, pickup };
}
export type Snapshot = ReturnType<typeof quoteOrder>;
export type Stored = {
  orderId: string;
  paymentStatus: string;
  orderStatus: string;
  paypalOrderId: string;
  transactionId: string;
  paymentSource: string;
  paymentMethod: string;
  pickupCode: string;
  snapshot: Snapshot;
};
