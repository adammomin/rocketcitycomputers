import { catalogListings } from "./listings.ts";
import type { Purchase } from "./pricing.ts";
import { migrate } from "./migrate.ts";
import { pickup, pickupSummary } from "./pickup.ts";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { seed } from "./seed.ts";
import type { Product } from "./catalog.ts";
export type Unit = Omit<ReturnType<typeof seed>[number], "cosmetic"> & {
  sample?: boolean;
  itemNumber?: string;
  originalCents?: number;
  notes?: string;
  cosmetic?: string;
};
export type Order = {
  draft?: string;
  purchase?: Purchase;
  id: string;
  owner: string;
  created: number;
  channel: string;
  lines: {
    id: string;
    name: string;
    qty: number;
    price: number;
    cost: number;
  }[];
  shipping: number;
  fee: number;
  label: number | null;
  refund: number;
  total: number;
  status: string;
  method: string;
  tracking: string;
  slot: string;
  expires: number;
  stripe?: string;
  events?: string[];
  returned?: boolean;
  paid?: number;
};
export type State = {
  catalogVersion?: number;
  wishlists?: Record<string, string[]>;
  pickup: typeof pickup;
  units: Unit[];
  lots: {
    id: string;
    source: string;
    date: string;
    expenses: number[];
    allocated: boolean;
  }[];
  orders: Order[];
  mail: string[];
  audit: string[];
  accounts: Record<string, string>;
  sessions: Record<string, { owner: string; expires: number; admin: boolean }>;
  imports?: Record<string, { text: string; lot: string }>;
  offline?: boolean;
  resets?: Record<string, { owner: string; expires: number }>;
  messages: string[];
  discount: number;
};
export function initial(): State {
  const units: Unit[] = demo()
    ? seed()
    : catalogListings().map((p) => ({
        ...p,
        serial: "",
        lot: "",
        cost: 0,
        parts: 0,
        labor: 0,
        ebay: 0,
        external: "",
        inspection: "",
        wipe: "",
        safe: false,
        bulk: false,
        weight: 1,
        history: [],
      }));
  return {
    pickup,
    units,
    catalogVersion: 2,
    lots: !demo()
      ? []
      : [
          {
            id: "SAMPLE",
            source: "GovDeals (demo)",
            date: "2025-01-01",
            expenses: [
              units.reduce((n, u) => n + u.cost * u.qty, 0),
              0,
              0,
              0,
              0,
            ],
            allocated: true,
          },
        ],
    orders: [],
    mail: [],
    audit: [],
    accounts: {},
    sessions: {},
    messages: [],
    discount: 0,
  };
}
export const demo = () =>
  process.env.NODE_ENV !== "production" && process.env.RCC_DISABLE_DEMO !== "1";
export function check(ok: unknown, message = "Invalid request"): asserts ok {
  if (!ok) throw new Error(message);
}
export function transaction<T>(
  fn: (s: State) => T,
  file = /^\d+$/.test(process.env.RCC_TEST_DB || "")
    ? ".local/e2e-" + process.env.RCC_TEST_DB + ".sqlite"
    : ".local/demo.sqlite",
) {
  check(demo(), "Store unavailable");
  mkdirSync(".local", { recursive: true });
  const db = new DatabaseSync(file);
  try {
    db.exec(
      "PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY, body TEXT NOT NULL); BEGIN IMMEDIATE",
    );
    const row = db.prepare("select body from ledger where id=1").get();
    const s: State = row ? JSON.parse(String(row.body)) : initial();
    migrate(s);
    s.pickup = pickup;
    for (const o of s.orders)
      if (!o.stripe && o.status === "reserved" && o.expires <= Date.now())
        release(s, o);
    const result = fn(s);
    db.prepare("insert or replace into ledger values(1,?)").run(
      JSON.stringify(s),
    );
    db.exec("COMMIT");
    return result;
  } finally {
    db.close();
  }
}
export function publicItem(u: Unit): Product {
  const {
    id,
    name,
    category,
    grade,
    specs,
    price,
    qty,
    defects,
    included,
    compat,
    battery,
    cosmetic,
    sample,
    itemNumber,
    originalCents,
    notes,
    photos,
    stage,
  } = u;
  return {
    id,
    name,
    category,
    grade,
    specs,
    price,
    qty,
    defects,
    included,
    compat,
    battery,
    cosmetic,
    sample,
    itemNumber,
    originalCents,
    notes,
    photos,
    stage,
  };
}
export function allocate(total: number, weights: number[]) {
  const sum = weights.reduce((a, b) => a + b, 0);
  check(
    weights.length &&
      weights.every((n) => Number.isSafeInteger(n) && n > 0) &&
      Number.isSafeInteger(total * sum) &&
      total >= 0,
  );
  let cumulative = 0,
    last = 0;
  return weights.map((w) => {
    cumulative += w;
    const next = Math.round((total * cumulative) / sum);
    const share = next - last;
    last = next;
    return share;
  });
}
export function publish(u: Unit) {
  check(
    u.safe &&
      u.inspection &&
      u.wipe &&
      u.qty &&
      (!u.external || u.bulk) &&
      u.stage === "ready",
    "Complete inspection, sanitization and channel checks first",
  );
  u.stage = "listed";
}
export function reserve(
  s: State,
  owner: string,
  cart: Record<string, number>,
  method: string,
  expected: number,
  now = Date.now(),
) {
  check(["USPS", "UPS", "Pickup"].includes(method));
  const shipping = method === "Pickup" ? 0 : method === "UPS" ? 1800 : 1200;
  const lines = Object.entries(cart).map(([id, qty]) => {
    const u = s.units.find((x) => x.id === id);
    check(
      u &&
        Number.isInteger(qty) &&
        qty > 0 &&
        qty <= 20 &&
        qty <= u.qty &&
        u.stage === "listed" &&
        (!u.external || u.bulk),
      "Inventory changed",
    );
    check(
      method === "Pickup" ||
        (u.safe && u.grade !== "Parts only" && u.category !== "Laptops"),
      "Shipping review required. Choose pickup.",
    );
    return {
      id,
      name: u.name,
      qty,
      price: Math.round((u.price * (100 - s.discount)) / 100),
      cost: u.cost + u.parts + u.labor,
    };
  });
  const total = lines.reduce((n, l) => n + l.qty * l.price, shipping);
  check(lines.length && total === expected, "Total changed. Review cart.");
  for (const l of lines) s.units.find((x) => x.id === l.id)!.qty -= l.qty;
  const o: Order = {
    id: randomUUID(),
    owner,
    created: now,
    channel: "web",
    lines,
    shipping,
    fee: 0,
    label: method === "Pickup" ? 0 : null,
    refund: 0,
    total,
    status: "reserved",
    method,
    tracking: "",
    slot: "",
    expires: now + 1800000,
  };
  s.orders.push(o);
  return o;
}
export function release(s: State, o: Order) {
  check(o.status === "reserved");
  for (const l of o.lines) s.units.find((x) => x.id === l.id)!.qty += l.qty;
  o.status = "cancelled";
}
export function pay(s: State, o: Order, now = Date.now()) {
  if (o.paid) return;
  if (!o.stripe && o.status === "reserved" && now >= o.expires) release(s, o);
  if (o.status !== "reserved") {
    o.status = "review";
    return;
  }
  o.status = "paid";
  o.paid = now;
  for (const l of o.lines) {
    const u = s.units.find((x) => x.id === l.id)!;
    if (!u.qty && !u.ebay) u.stage = "sold";
  }
  s.mail.push(
    "Order confirmed " +
      o.id +
      (o.method === "Pickup" ? " · " + pickupSummary : ""),
  );
}
export function sellExternal(
  s: State,
  u: Unit,
  price: number,
  fee: number,
  label: number,
  date: number,
) {
  check(
    u.external &&
      u.ebay > 0 &&
      price > 0 &&
      fee >= 0 &&
      label >= 0 &&
      Number.isFinite(date),
  );
  u.ebay--;
  if (!u.ebay && !u.qty) u.stage = "sold";
  s.orders.push({
    id: randomUUID(),
    owner: "external",
    created: date,
    paid: date,
    channel: "eBay",
    lines: [
      {
        id: u.id,
        name: u.name,
        qty: 1,
        price,
        cost: u.cost + u.parts + u.labor,
      },
    ],
    shipping: 0,
    fee,
    label,
    refund: 0,
    total: price,
    status: "sold",
    method: "External",
    tracking: u.external,
    slot: "",
    expires: 0,
  });
}
export function report(orders: Order[]) {
  const paid = orders.filter((o) => o.paid);
  const revenue = paid.reduce(
    (v, o) =>
      v + Math.max(0, o.total - o.refund - (o.purchase?.taxAmount ?? 0)),
    0,
  );
  const cost = paid.reduce(
    (v, o) => v + o.lines.reduce((n, l) => n + l.cost * l.qty, 0),
    0,
  );
  return {
    revenue,
    cost,
    gross: revenue - cost,
    contribution:
      revenue - cost - paid.reduce((v, o) => v + o.fee + (o.label ?? 0), 0),
    missing: paid.some((o) => o.label === null),
  };
}
export function reconcile(
  s: State,
  sessionId: string,
  eventId: string,
  status: {
    paid: boolean;
    expired: boolean;
    amount: number | null;
    currency: string | null;
    order: string | null;
  },
) {
  const o = s.orders.find((x) => x.stripe === sessionId);
  check(o, "Unlinked payment");
  o.events ??= [];
  if (o.events.includes(eventId)) return;
  if (
    status.order !== o.id ||
    status.amount !== o.total ||
    status.currency !== "usd"
  ) {
    o.status = "review";
  } else if (status.paid) pay(s, o);
  else if (status.expired && o.status === "reserved") release(s, o);
  o.events.push(eventId);
}
