import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
export function database() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || !url.startsWith("https://"))
    throw Error("Database unavailable");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    db: { schema: "rcc" },
  });
}
function stripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key?.startsWith("sk_test_") || process.env.NODE_ENV === "production")
    throw Error("Sandbox unavailable");
  return new Stripe(key);
}
export function checkout(id: string, amount: number, expires: number) {
  const base = process.env.SITE_URL;
  if (
    !base?.startsWith("https://") ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  )
    throw Error("Invalid checkout");
  return stripe().checkout.sessions.create(
    {
      mode: "payment",
      client_reference_id: id,
      expires_at: expires,
      line_items: [
        {
          price_data: {
            currency: "usd",
            unit_amount: amount,
            product_data: { name: "Rocket City Computers test order" },
          },
          quantity: 1,
        },
      ],
      success_url: base + "/order/" + id,
      cancel_url: base + "/order/" + id,
    },
    { idempotencyKey: "checkout-" + id },
  );
}
export function signedEvent(raw: string, sig: string) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) throw Error("Unavailable");
  const e = stripe().webhooks.constructEvent(raw, sig, secret);
  if (e.livemode) throw Error("Live event rejected");
  return e;
}
export async function confirmedPayment(session: string) {
  const current = await stripe().checkout.sessions.retrieve(session);
  return {
    paid: current.payment_status === "paid",
    expired: current.status === "expired",
    amount: current.amount_total,
    currency: current.currency,
    order: current.client_reference_id,
  };
}
type Address = {
  street1: string;
  city: string;
  state: string;
  zip: string;
  country: "US";
};
type Parcel = {
  length: number;
  width: number;
  height: number;
  weight: number;
  distance_unit: "in";
  mass_unit: "oz";
};
export async function testRates(
  to: Address,
  parcels: Parcel[],
  cleared: boolean,
) {
  const token = process.env.SHIPPO_TOKEN,
    origin = process.env.SHIPPING_ORIGIN;
  if (
    process.env.NODE_ENV === "production" ||
    !token?.startsWith("shippo_test_") ||
    !origin ||
    !cleared ||
    !parcels.length ||
    parcels.some(
      (p) =>
        ![p.length, p.width, p.height, p.weight].every(
          (n) => Number.isFinite(n) && n > 0,
        ),
    )
  )
    throw Error("Review required");
  const res = await fetch("https://api.goshippo.com/shipments/", {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: "ShippoToken " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      address_from: JSON.parse(origin),
      address_to: to,
      parcels,
      async: false,
    }),
  });
  if (!res.ok) throw Error("Carrier unavailable");
  const { rates } = z
    .object({
      rates: z.array(
        z.object({
          object_id: z.string(),
          amount: z.string(),
          currency: z.string(),
          provider: z.string(),
          servicelevel: z.object({ token: z.string() }),
        }),
      ),
    })
    .parse(await res.json());
  return rates.filter(
    (r) =>
      r.currency === "USD" &&
      Number(r.amount) > 0 &&
      ((r.provider === "USPS" &&
        r.servicelevel.token === "usps_ground_advantage") ||
        (r.provider === "UPS" &&
          r.servicelevel.token === "ups_ground" &&
          !/p\W*o\W*box/i.test(to.street1))),
  );
}
export interface Mailer {
  queue(key: string, template: string): void;
}
export class DemoMailer implements Mailer {
  messages: string[];
  constructor(messages: string[]) {
    this.messages = messages;
  }
  queue(key: string, template: string) {
    const m = template + " " + key;
    if (!this.messages.includes(m)) this.messages.push(m);
  }
}
export function sandboxEnabled() {
  return (
    process.env.RCC_STRIPE_SANDBOX === "1" &&
    process.env.NODE_ENV !== "production" &&
    !!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_") &&
    !!process.env.STRIPE_WEBHOOK_SECRET &&
    !!process.env.SITE_URL?.startsWith("https://")
  );
}
