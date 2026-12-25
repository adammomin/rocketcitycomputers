import { states, validZip } from "./rates.ts";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { check, pay, release, reserve, type State, type Order } from "./db.ts";
import { totals } from "./pricing.ts";
import { pickupSummary } from "./pickup.ts";
const text = z.string().trim().min(1).max(120);
const address = z.object({
  name: text,
  street: text,
  city: text,
  state: z
    .string()
    .trim()
    .toUpperCase()
    .refine((s) => states.includes(s)),
  zip: z.string().trim().refine(validZip),
});
const submission = z.object({
  id: text,
  email: z.email().max(254),
  phone: z
    .string()
    .trim()
    .max(25)
    .regex(/^[+\d(). -]+$/)
    .refine((v) => /^1?\d{10}$/.test(v.replace(/\D/g, ""))),
  payment: z.enum(["card", "paypal", "later", "cash"]),
  coupon: z.enum(["", "ROCKET10", "MADISON15"]),
  delivery: address.optional(),
  billing: address.optional(),
  same: z.boolean(),
  shippingCost: z.number(),
  taxAmount: z.number(),
  taxRate: z.number(),
  fulfillmentMethod: z.string(),
  total: z.number().int().nonnegative(),
});
export function activeHold(s: State, owner: string, token: string) {
  return s.orders.find(
    (o) =>
      token &&
      o.owner === owner &&
      o.draft === token &&
      o.status === "reserved",
  );
}
export function hold(
  s: State,
  owner: string,
  token: string,
  cart: Record<string, number>,
) {
  const prev = activeHold(s, owner, token);
  if (
    prev &&
    prev.lines.length === Object.keys(cart).length &&
    prev.lines.every(
      (l) =>
        cart[l.id] === l.qty &&
        l.price ===
          Math.round(
            (s.units.find((u) => u.id === l.id)!.price * (100 - s.discount)) /
              100,
          ),
    )
  )
    return prev;
  if (prev) release(s, prev);
  const subtotal = Object.entries(cart).reduce((sum, [id, n]) => {
    const u = s.units.find((x) => x.id === id);
    check(u && n <= 20, "Review cart quantities");
    return sum + n * Math.round((u.price * (100 - s.discount)) / 100);
  }, 0);
  const o = reserve(s, owner, cart, "Pickup", subtotal);
  o.draft = token;
  o.method = "Checkout";
  return o;
}
export function complete(
  s: State,
  owner: string,
  token: string,
  cart: Record<string, number>,
  raw: unknown,
): Order {
  const parsed = submission.safeParse(raw);
  check(
    parsed.success,
    "Check contact details and address. Use a US phone number, two-letter state and ZIP.",
  );
  const data = parsed.data,
    cash = data.payment === "cash",
    local = data.fulfillmentMethod === "local_pickup";
  check(!cash || local, "Cash requires pickup");
  const o = activeHold(s, owner, token);
  check(
    o && o.id === data.id && o.expires > Date.now(),
    "Reservation expired. Reload checkout to check stock.",
  );
  check(
    o.lines.length === Object.keys(cart).length,
    "Cart changed. Reload checkout.",
  );
  for (const line of o.lines) {
    const u = s.units.find((x) => x.id === line.id);
    check(
      u &&
        line.qty === cart[line.id] &&
        line.price === Math.round((u.price * (100 - s.discount)) / 100),
      "Cart or pricing changed. Reload checkout.",
    );
    if (!local)
      check(
        u.safe &&
          u.grade !== "Parts only" &&
          (u.category !== "Laptops" || u.lot === "SAMPLE"),
        "Shipping requires review. Select pickup.",
      );
  }
  if (!local) {
    check(
      data.delivery && (data.same || data.billing),
      "Complete delivery and billing addresses.",
    );
    check(!s.offline, "No eligible demo shipping rate. Choose pickup.");
  }
  const bill = totals(
    o.lines.map((l) => ({
      ...l,
      category: s.units.find((u) => u.id === l.id)!.category,
    })),
    local,
    data.coupon,
    data.delivery,
  );
  check(
    bill.total === data.total &&
      bill.taxRate === data.taxRate &&
      bill.taxAmount === data.taxAmount &&
      bill.shippingCost === data.shippingCost &&
      bill.fulfillmentMethod === data.fulfillmentMethod,
    "Total changed. Reload checkout.",
  );
  let id: string;
  do {
    id = "RCC-" + randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  } while (s.orders.some((x) => x.id === id));
  o.id = id;
  delete o.draft;
  o.method = local ? "Pickup" : "USPS";
  o.shipping = bill.shippingCost;
  o.total = bill.total;
  o.label = local ? 0 : null;
  o.purchase = {
    email: data.email,
    phone: data.phone,
    payment: data.payment,
    delivery: local ? undefined : data.delivery,
    billing: local ? undefined : data.same ? data.delivery : data.billing,
    coupon: data.coupon,
    discount: bill.discount,
    tax: bill.taxAmount,
    taxAmount: bill.taxAmount,
    taxRate: bill.taxRate,
    shippingCost: bill.shippingCost,
    fulfillmentMethod: bill.fulfillmentMethod,
    tier: bill.tier,
    transactionId: cash
      ? undefined
      : "SIM-" + randomUUID().slice(0, 13).toUpperCase(),
  };
  if (cash) {
    o.expires = Date.now() + 86400000;
    s.mail.push("Cash reservation " + id + " · " + pickupSummary);
  } else pay(s, o);
  return o;
}
