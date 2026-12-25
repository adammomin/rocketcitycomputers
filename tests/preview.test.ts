import { test } from "node:test";
import assert from "node:assert/strict";
import { gateway, paymentsEnabled, previewCatalog } from "../lib/store.ts";

test("production preview fails closed and requires explicit payment opt-in", () => {
  const env = process.env;
  const old = { ...env };
  try {
    Object.assign(env, {
      NODE_ENV: "production",
      PAYPAL_ENVIRONMENT: "live",
      NEXT_PUBLIC_PAYPAL_CLIENT_ID: "example",
      PAYPAL_CLIENT_SECRET: "example",
    });
    delete env.RCC_STORE_KEY;
    delete env.RCC_STORE_URL;
    delete env.NEXT_PUBLIC_PAYMENTS_ENABLED;
    assert.equal(paymentsEnabled(), false);
    assert.equal(gateway(), false);
    assert.equal(previewCatalog(), true);
    for (const value of ["false", "1", "TRUE", ""]) {
      env.NEXT_PUBLIC_PAYMENTS_ENABLED = value;
      assert.equal(gateway(), false);
    }
    env.NEXT_PUBLIC_PAYMENTS_ENABLED = "true";
    assert.equal(gateway(), true);
    for (const key of [
      "NEXT_PUBLIC_PAYPAL_CLIENT_ID",
      "PAYPAL_CLIENT_SECRET",
    ]) {
      for (const value of ["", " "]) {
        env[key] = value;
        assert.equal(gateway(), false);
      }
      delete env[key];
      assert.equal(gateway(), false);
      env[key] = "example";
    }
  } finally {
    for (const key of Object.keys(env)) if (!(key in old)) delete env[key];
    Object.assign(env, old);
  }
});
