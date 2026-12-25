import { test } from "node:test";
import assert from "node:assert/strict";
import { initial, release, report, pay } from "../lib/db.ts";
import { hold, complete } from "../lib/checkout.ts";
import { totals } from "../lib/pricing.ts";
const contact = { email: "demo@example.test", phone: "2025550123", same: true };
const address = {
  name: "Demo",
  street: "100 Sample St",
  city: "Test",
  state: "AL",
  zip: "35801",
};
test("online payment is idempotent and coupons and stock are checked server-side", () => {
  const s = initial(),
    u = s.units[0],
    cart = { [u.id]: 1 };
  const o = hold(s, "one", "token", cart);
  assert.equal(hold(s, "one", "token", cart).id, o.id);
  assert.equal(u.qty, 0);
  assert.throws(() => hold(s, "two", "other", cart));
  const bill = totals([{ ...u, qty: 1 }], false, "ROCKET10", address);
  assert.equal(bill.total, 25477);
  const input = {
    ...contact,
    id: o.id,
    payment: "paypal",
    delivery: address,
    ...bill,
    coupon: "ROCKET10",
  };
  assert.throws(() => complete(s, "other", "token", cart, input));
  for (const patch of [
    { total: 1 },
    { taxRate: 0 },
    { shippingCost: 0 },
    { taxAmount: 1 },
    { fulfillmentMethod: "local_pickup" },
    { coupon: "NOPE" },
    { same: false },
    { phone: "" },
    { delivery: undefined },
    { delivery: { ...address, state: "XX" } },
  ])
    assert.throws(() =>
      complete(s, "one", "token", cart, { ...input, ...patch }),
    );
  s.offline = true;
  assert.throws(() => complete(s, "one", "token", cart, input));
  s.offline = false;
  const paid = complete(s, "one", "token", cart, input);
  assert.equal(paid.status, "paid");
  assert.equal(paid.total, 25477);
  assert.match(paid.id, /^RCC-/);
  assert.ok(paid.purchase?.transactionId);
  assert.equal(u.qty, 0);
  assert.equal(u.stage, "sold");
  assert.throws(() => complete(s, "one", "token", cart, input));
  assert.equal(s.mail.length, 1);
});
test("cash stays unpaid and unavailable until cancelled or collected", () => {
  const s = initial(),
    u = s.units[6],
    cart = { [u.id]: 2 };
  const start = u.qty;
  for (const cancel of [true, false]) {
    const draft = hold(s, "buyer", "token", cart);
    const o = complete(s, "buyer", "token", cart, {
      ...contact,
      id: draft.id,
      payment: "cash",
      coupon: "MADISON15",
      total: 3597,
      shippingCost: 0,
      taxAmount: 297,
      taxRate: 0.09,
      fulfillmentMethod: "local_pickup",
    });
    assert.equal(o.shipping, 0);
    assert.equal(o.purchase?.delivery, undefined);
    assert.equal(o.paid, undefined);
    assert.equal(u.qty, start - 2);
    assert.equal(report(s.orders).revenue, 0);
    if (cancel) {
      release(s, o);
      assert.equal(u.qty, start);
    } else {
      pay(s, o);
      assert.equal(report(s.orders).revenue, 3300);
      assert.equal(u.qty, start - 2);
    }
  }
});
test("limits and flat coupon floor", () => {
  const s = initial(),
    u = s.units[6];
  u.qty = 30;
  assert.throws(() => hold(s, "one", "tok", { [u.id]: 21 }));
  assert.equal(hold(s, "one", "tok", { [u.id]: 20 }).lines[0].qty, 20);
  assert.equal(
    totals([{ ...u, price: 500, qty: 1 }], true, "MADISON15").total,
    0,
  );
});
