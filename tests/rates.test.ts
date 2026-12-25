import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calculateShipping as ship,
  calculateSalesTax as tax,
} from "../lib/rates.ts";
const laptop = { category: "Laptops", qty: 1, price: 74999 };
const dock = { category: "Docking stations", qty: 1, price: 1000 };
const standard = "standard_shipping";
test("Madison zones, package weights and signature threshold", () => {
  for (const [zip, base, extra] of [
    ["35758", 1050, 125],
    ["02108", 1450, 175],
    ["90210", 1950, 225],
  ] as const) {
    assert.equal(ship([laptop], standard, zip).shippingCost, base);
    assert.equal(
      ship([{ ...laptop, price: 75000 }], standard, zip).shippingCost,
      base + 650,
    );
    assert.equal(
      ship([laptop, dock], standard, zip).shippingCost,
      base + extra * 2 + 650,
    );
    assert.equal(
      ship([{ ...dock, category: "Monitors" }], standard, zip).shippingCost,
      base + 9 * extra,
    );
    assert.equal(
      ship([{ ...laptop, actualWeight: 8 }], standard, zip).shippingCost,
      base + 2 * extra,
    );
  }
  assert.equal(ship([laptop], "local_pickup", "").shippingCost, 0);
  assert.equal(
    ship([laptop], "insured_signature_shipping", "35758").shippingCost,
    1700,
  );
  for (const zip of ["", "00000", "0000", "123456", "35A58", "35758-1234"])
    assert.throws(() => ship([laptop], standard, zip));
});
test("flat shipping applies to laptop orders in contiguous states", () => {
  assert.equal(
    ship([{ ...laptop, price: 10000 }, dock], standard, "90210", true)
      .shippingCost,
    2400,
  );
  for (const zip of ["99501", "96815"])
    assert.equal(ship([laptop], standard, zip, true).shippingCost, 1950);
});
test("tax excludes freight and rounds to nearest cent", () => {
  for (const zip of ["35201", "35299", "36101", "36199", "36601", "36699"])
    assert.equal(tax(10005, 1050, standard, "al", "", zip).taxAmount, 1001);
  for (const zip of ["35758", "35816", "35004"])
    assert.equal(tax(10000, 1950, standard, "AL", "", zip).taxAmount, 900);
  assert.equal(tax(10000, 0, "local_pickup", "CA", "", "90210").taxAmount, 900);
  assert.equal(tax(10000, 1950, standard, "CA", "", "90210").taxAmount, 0);
});
