import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  transaction,
  reserve,
  pay,
  release,
  report,
  allocate,
  publish,
  sellExternal,
  publicItem,
} from "../lib/db.ts";
import { own } from "../lib/session.ts";
import { signedEvent } from "../lib/providers.ts";
test("exact costs and public allowlist", () => {
  assert.deepEqual(allocate(100, [1, 1, 1]), [33, 34, 33]);
  const u = initial().units[0];
  u.stage = "ready";
  u.safe = false;
  assert.throws(() => publish(u));
  u.safe = true;
  publish(u);
  for (const key of ["serial", "lot", "cost", "history", "inspection"])
    assert.equal(key in publicItem(u), false);
});
test("reject tampering and other guests, replay payment once and deduct costs", () => {
  const s = initial(),
    u = s.units[2],
    c = { [u.id]: 1 };
  assert.throws(() => reserve(s, "a", c, "UPS", 1));
  const o = reserve(s, "a", c, "UPS", u.price + 1800);
  assert.throws(() => own(s, o.id, "b"));
  assert.throws(() => reserve(s, "b", c, "UPS", o.total));
  pay(s, o);
  pay(s, o);
  assert.equal(s.mail.length, 1);
  assert.equal(report(s.orders).gross, o.total - u.cost);
});
test("cancel, expire and route late payments to review", () => {
  const s = initial(),
    u = s.units[0],
    c = { [u.id]: 1 };
  assert.throws(() => reserve(s, "a", c, "USPS", u.price + 1200));
  const o = reserve(s, "a", c, "Pickup", u.price, 0);
  pay(s, o, o.expires);
  assert.equal(o.status, "review");
  assert.equal(u.qty, 1);
  release(s, reserve(s, "b", c, "Pickup", u.price));
  assert.equal(u.qty, 1);
});
test("eBay sale consumes allocation", () => {
  const s = initial(),
    u = s.units[0];
  u.external = "123456";
  u.qty = 0;
  u.ebay = 1;
  u.stage = "external";
  sellExternal(s, u, 12000, 100, 200, Date.now());
  assert.throws(() => reserve(s, "a", { [u.id]: 1 }, "Pickup", u.price));
  assert.equal(report(s.orders).contribution, 6700);
});
test("invalid signatures and production demo fail closed", () => {
  const saved = process.env;
  try {
    process.env = {
      ...saved,
      STRIPE_SECRET_KEY: "sk_test_example",
      STRIPE_WEBHOOK_SECRET: "whsec_example",
    };
    assert.throws(() => signedEvent("{}", "invalid"), /signature/i);
    process.env = { ...saved, NODE_ENV: "production" };
    assert.throws(() => transaction(() => 1), /unavailable/);
  } finally {
    process.env = saved;
  }
});
test("reconcile Stripe retries and releases only on confirmed expiry", async () => {
  const { reconcile } = await import("../lib/db.ts");
  const s = initial(),
    u = s.units[0],
    order = reserve(s, "a", { [u.id]: 1 }, "Pickup", u.price, 0);
  order.stripe = "sandbox";
  const status = {
    paid: true,
    expired: false,
    amount: u.price,
    currency: "usd",
    order: order.id,
  };
  reconcile(s, "sandbox", "event1", status);
  reconcile(s, "sandbox", "event1", status);
  reconcile(s, "sandbox", "event2", { ...status, expired: true, paid: false });
  assert.equal(order.status, "paid");
  assert.equal(s.mail.length, 1);
  assert.equal(u.qty, 0);
});
test("CSV rejects duplicates and escapes exported formulas", async () => {
  const { preview, csv } = await import("../lib/csv.ts");
  const s = initial(),
    header = "name,serial,category,price\n";
  assert.throws(() => preview(header + "A,SAMPLE-1,Laptops,100", s));
  assert.equal(preview(header + "A,abc,Laptops,100", s).length, 1);
  s.units[0].name = "=BAD";
  assert.ok(csv(s).includes("'=BAD"));
});
test("pickup seed and order confirmation use the public contact", () => {
  const s = initial();
  assert.equal(s.pickup.business, "FallSoft Computer");
  assert.equal(s.pickup.address, "8470 Hwy 72 W, Madison, AL 35758");
  assert.equal(s.pickup.phone, "(571) 343-0243");
  assert.equal(s.pickup.tel, "tel:+15713430243");
  const unit = s.units[0];
  pay(s, reserve(s, "buyer", { [unit.id]: 1 }, "Pickup", unit.price));
  for (const field of [s.pickup.business, s.pickup.address, s.pickup.phone])
    assert.ok(s.mail[0].includes(field));
});
