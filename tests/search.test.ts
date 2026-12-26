import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSearch, matchesSearch } from "../lib/search.ts";
import { catalogListings } from "../lib/listings.ts";
const listings = catalogListings();
const results = (query: string) =>
  listings.filter((p) => matchesSearch(p, parseSearch(query)));
test("inclusive price bounds in cents, with or without category", () => {
  for (const q of [
    "under 100",
    "under $100",
    "below 100",
    "less than $100",
    "<= 100",
    "$100 or less",
  ])
    assert.deepEqual(
      results(q),
      listings.filter((p) => p.price <= 10000),
    );
  assert.deepEqual(
    results("laptop under 300"),
    listings.filter((p) => p.category === "Laptops" && p.price <= 30000),
  );
  assert.deepEqual(
    results("between $69 and 249"),
    listings.filter((p) => p.price >= 6900 && p.price <= 24900),
  );
  for (const q of ["above 249", "over $249"])
    assert.deepEqual(
      results(q),
      listings.filter((p) => p.price >= 24900),
    );
  assert.equal(parseSearch("under $1,299.95").max, 129995);
});
test("keywords combine across public fields and available excludes zero stock", () => {
  const p = {
    ...listings[0],
    brand: "Example",
    model: "series7",
    description: "bright display",
    qty: 0,
  };
  assert.ok(
    matchesSearch(
      p,
      parseSearch(
        "any products for the Dell laptops with a BRIGHT series7 example 16 GB under 249",
      ),
    ),
  );
  assert.ok(!matchesSearch(p, parseSearch("available laptop under 300")));
  assert.ok(
    matchesSearch({ ...p, qty: 1 }, parseSearch("available laptop under 300")),
  );
  assert.deepEqual(
    parseSearch("monitors desktops chargers docks items").keywords,
    ["monitor", "desktop", "charger", "dock"],
  );
  assert.equal(results("unobtainium").length, 0);
});
