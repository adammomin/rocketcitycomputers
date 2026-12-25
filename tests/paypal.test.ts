import { test } from "node:test";
import assert from "node:assert/strict";
import { orderInput, quoteOrder, testSku } from "../lib/store.ts";
import { paypalBody, verifyCapture } from "../lib/paypal.ts";
import type { Order } from "@paypal/paypal-server-sdk";
const input = {
  cartItems: [{ id: testSku, qty: 1, price: 0 }],
  customerInfo: {
    name: "Test Buyer",
    email: "buyer@example.test",
    phone: "2025550111",
  },
  fulfillmentMethod: "local_pickup",
  paymentMethod: "card",
};
const products = [
  {
    id: testSku,
    name: "Test",
    category: "Laptops",
    qty: 10,
    price: 100,
    specs: "Verification",
  },
];
test("PocketBase quote ignores client price and supports prepaid pickup", () => {
  for (const paymentMethod of ["card", "paypal", "cash_pickup"]) {
    const quote = quoteOrder(
      orderInput.parse({ ...input, paymentMethod }),
      products,
    );
    assert.equal(quote.bill.total, 109);
    const body = paypalBody("RCC-TEST", quote);
    assert.equal(body.applicationContext.shippingPreference, "NO_SHIPPING");
    assert.equal(body.purchaseUnits[0].amount.breakdown.taxTotal.value, "0.09");
  }
  const shipping = {
    ...input,
    fulfillmentMethod: "shipping",
    customerInfo: {
      ...input.customerInfo,
      shippingAddress: {
        street: "Test",
        city: "Madison",
        state: "AL",
        zip: "35758",
      },
    },
  };
  assert.throws(() =>
    orderInput.parse({ ...shipping, paymentMethod: "cash_pickup" }),
  );
  assert.equal(
    quoteOrder(orderInput.parse(shipping), products).bill.total,
    1159,
  );
  assert.throws(() =>
    quoteOrder(orderInput.parse({ ...input, total: 1 }), products),
  );
  assert.throws(() =>
    quoteOrder(orderInput.parse({ ...input, coupon: "ROCKET10" }), products),
  );
});
test("capture checks reference, currency, status and exact cents", () => {
  const mock = (value = "1.09", currencyCode = "USD", status = "COMPLETED") =>
    ({
      id: "PP123",
      status: "COMPLETED",
      paymentSource: { card: { brand: "VISA" } },
      purchaseUnits: [
        {
          referenceId: "RCC-TEST",
          payments: {
            captures: [{ id: "TX1", status, amount: { currencyCode, value } }],
          },
        },
      ],
    }) as Order;
  const verify = (data: Order) => verifyCapture(data, "RCC-TEST", "PP123", 109);
  assert.equal(verify(mock()).paymentSource, "visa");
  assert.throws(() => verify(mock("0.01")));
  assert.throws(() => verify(mock("1.09", "EUR")));
  assert.throws(() => verify(mock("1.09", "USD", "PENDING")));
  assert.throws(() => verifyCapture(mock(), "OTHER", "PP123", 109));
});
