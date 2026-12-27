import { test } from "node:test";
import assert from "node:assert/strict";
import { inventoryDay } from "../lib/inventory.ts";

test("item numbers change day at Madison midnight in both winter and summer", () => {
  assert.equal(inventoryDay(new Date("2026-12-26T05:59:59Z")), "261225");
  assert.equal(inventoryDay(new Date("2026-12-26T06:00:00Z")), "261226");
  assert.equal(inventoryDay(new Date("2026-07-01T04:59:59Z")), "260630");
  assert.equal(inventoryDay(new Date("2026-07-01T05:00:00Z")), "260701");
});
