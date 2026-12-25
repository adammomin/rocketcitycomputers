import { test, expect, type APIRequestContext } from "@playwright/test";
const origin = "http://127.0.0.1:35491";
async function submit(
  api: APIRequestContext,
  action: string,
  data: Record<string, string> = {},
  failure = false,
) {
  const res = await api.post("/action", {
    form: { action, ...data },
    headers: { origin },
    maxRedirects: 0,
  });
  expect(res.status()).toBe(303);
  const url = new URL(res.headers().location);
  expect(url.pathname === "/problem", url.href).toBe(failure);
  return url;
}
test("receive, inspect, publish, reserve, pay, confirm, refund and quarantine", async ({
  page,
  browser,
}) => {
  const key = String(Date.now()),
    lot = "lot" + key,
    serial = "secret" + key;
  const admin = page.request,
    buyer = await browser.newContext({ baseURL: origin }),
    guest = buyer.request;
  await submit(guest, "publish", { id: "RCC-LAP-0001" }, true);
  await submit(admin, "demoAdmin");
  await submit(admin, "lot", {
    lotNumber: lot,
    source: "GovDeals",
    date: "2025-01-01",
    bid: "500",
    premium: "10",
    freight: "30",
    tax: "0",
    other: "1",
  });
  await submit(admin, "receive", {
    lot,
    name: "Test laptop " + key,
    serial,
    category: "Laptops",
    price: "9000",
  });
  await page.goto("/admin");
  const id = await page
    .locator("details[id]")
    .filter({ hasText: serial })
    .first()
    .getAttribute("id");
  expect(id).toBeTruthy();
  await submit(admin, "allocate", { lot, [id!]: "1" });
  await submit(admin, "inspect", {
    id: id!,
    grade: "Used",
    specs: "test model",
    included: "test",
    defects: "fixture",
    wipe: "fixture wipe log",
    safe: "on",
    Screen: "pass",
    Keyboard: "pass",
    Charging: "pass",
    Battery: "unknown",
    Ports: "pass",
    "Wi-Fi": "unknown",
    price: "9000",
    parts: "0",
    labor: "0",
  });
  await submit(admin, "publish", { id: id! });
  const details = await (await guest.get("/product/" + id)).text();
  expect(details).toContain("Test laptop " + key);
  expect(details).not.toContain(serial);
  expect(details).not.toContain("fixture wipe log");
  await submit(guest, "cart", { id: id! });
  await submit(guest, "reserve", { method: "Pickup", total: "1" }, true);
  const url = await submit(guest, "reserve", {
    method: "Pickup",
    total: "9000",
  });
  const order = { id: url.pathname.split("/").pop()! };
  await submit(guest, "pay", order);
  await submit(guest, "request", {
    ...order,
    slot: new Date(Date.now() + 86400000).toISOString(),
  });
  expect(await (await guest.get(url.href)).text()).not.toContain(
    "simulated handoff",
  );
  await submit(admin, "confirm", order);
  expect(await (await guest.get(url.href)).text()).toContain(
    "simulated handoff",
  );
  await submit(admin, "handoff", order);
  await submit(admin, "refund", { ...order, refund: "9000" });
  await submit(admin, "return", order);
  await page.goto("/admin");
  await expect(page.locator("#" + id + " > summary")).toContainText(
    "quarantined",
  );
  await buyer.close();
});
test("carrier outage blocks rates and manual eBay allocation blocks web sale", async ({
  page,
}) => {
  const api = page.request;
  await submit(api, "demoAdmin");
  await submit(api, "cart", { id: "RCC-ACC-0008" });
  await submit(api, "outage", { offline: "on" });
  try {
    const url = await submit(
      api,
      "reserve",
      {
        method: "UPS",
        street: "123 Sample",
        city: "Test",
        state: "AL",
        zip: "35801",
        total: "2700",
      },
      true,
    );
    expect(url.searchParams.get("message")).toContain("No eligible rate");
  } finally {
    await submit(api, "outage");
  }
  const id = "RCC-DES-0003";
  await submit(api, "ebay", { id, qty: "1", external: String(Date.now()) });
  await submit(api, "sale", {
    id,
    price: "1200",
    fee: "35",
    label: "100",
    date: "2025-01-02",
  });
  await submit(api, "end", { id, ended: "on" });
  await submit(api, "cart", { id }, true);
});
test("two simultaneous guests cannot both reserve one unit", async ({
  browser,
}) => {
  const clients = await Promise.all([
    browser.newContext({ baseURL: origin }),
    browser.newContext({ baseURL: origin }),
  ]);
  try {
    await Promise.all(
      clients.map((c) => submit(c.request, "cart", { id: "RCC-LAP-0001" })),
    );
    const results = await Promise.all(
      clients.map((c) =>
        c.request.post("/action", {
          form: { action: "reserve", method: "Pickup", total: "24900" },
          headers: { origin },
          maxRedirects: 0,
        }),
      ),
    );
    const locations = results.map(
      (r) => new URL(r.headers().location).pathname,
    );
    expect(locations.filter((p) => p.startsWith("/order/"))).toHaveLength(1);
    expect(locations).toContain("/problem");
  } finally {
    await Promise.all(clients.map((c) => c.close()));
  }
});
