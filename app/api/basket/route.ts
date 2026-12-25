import { initial } from "../../../lib/db";
import { previewCatalog, exclusive, testSku } from "../../../lib/store";
import { loadCatalog } from "../../../lib/store-catalog";
import { mirrorRates, orderRates } from "../../../lib/pocketbase";
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { transaction, demo, check, release } from "../../../lib/db";
import { session, bag } from "../../../lib/session";
import { activeHold, hold, complete } from "../../../lib/checkout";
let minute = 0,
  hits = 0;
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (
    (!demo() && !exclusive() && !previewCatalog()) ||
    !origin ||
    (process.env.RCC_ORIGIN
      ? origin !== process.env.RCC_ORIGIN
      : !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
        new URL(origin).host !== req.headers.get("host")) ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return new Response(null, { status: 403 });
  const now = Math.floor(Date.now() / 60000);
  if (now !== minute) {
    minute = now;
    hits = 0;
  }
  if (++hits > 150 || Number(req.headers.get("content-length")) > 15000)
    return new Response(null, { status: 429 });
  try {
    const input = await req.json();
    const read = (name: string) => req.cookies.get(name)?.value || "";
    const updates: Record<string, string> = {};
    let mirror: ReturnType<typeof orderRates> | undefined;
    const fromStore =
      previewCatalog() ||
      exclusive() ||
      input.id === testSku ||
      input.ids?.includes?.(testSku);
    const snapshot = fromStore ? await loadCatalog(initial()) : null;
    const run = snapshot
      ? <T>(fn: (s: ReturnType<typeof initial>) => T) => fn(snapshot)
      : transaction;
    const result = run((s) => {
      let user = session(s, read("session"));
      const cart = bag(read("cart"));
      const { action, id, quantity } = input;
      const token = read("basket") || randomUUID();
      if (action === "wish") {
        const account = user?.owner.includes("@") ? user.owner : "";
        const ids = Array.isArray(input.ids) ? input.ids : [];
        check(ids.length <= 100);
        const clean = ids.filter((x: unknown) =>
          s.units.some(
            (u) => u.id === x && ["listed", "sold"].includes(u.stage),
          ),
        );
        const saved = [...new Set<string>(clean)];
        if (account) {
          s.wishlists ??= {};
          s.wishlists[account] = saved;
        }
        updates.wish = JSON.stringify(
          Object.fromEntries(saved.map((i) => [i, 1])),
        );
        return { saved };
      }
      if (action === "add" || action === "set") {
        check(
          Number.isInteger(quantity) &&
            quantity >= 0 &&
            quantity <= 20 &&
            typeof id === "string" &&
            /^RCC-[A-Z]+-\d+$/.test(id),
          "Invalid quantity",
        );
        if (!exclusive() && quantity)
          check(
            !Object.keys(cart).some(
              (k) => (k === testSku) !== (id === testSku),
            ),
            "Check out the verification unit separately from demo stock.",
          );
        const prev = activeHold(s, user?.owner || "", token);
        if (prev) release(s, prev);
        const u = s.units.find((x) => x.id === id);
        const n = action === "add" ? (cart[id] || 0) + quantity : quantity;
        if (n) {
          check(
            u && u.stage === "listed" && n <= Math.min(20, u.qty),
            "Quantity exceeds available stock or the cart limit of 20.",
          );
          cart[id] = n;
        } else delete cart[id];
        updates.cart = JSON.stringify(cart);
        updates.basket = token;
        return { cart };
      }
      check(demo() && !exclusive() && !cart[testSku], "Use store checkout");
      if (action === "hold") {
        if (!user) {
          const key = randomUUID();
          updates.session = key;
          user = s.sessions[key] = {
            owner: randomUUID(),
            expires: Date.now() + 86400000,
            admin: false,
          };
        }
        updates.basket = token;
        const o = hold(s, user.owner, token, cart);
        return { id: o.id, expires: o.expires };
      }
      check(user && action === "complete", "Session expired. Reload checkout.");
      const o = complete(s, user.owner, token, cart, input);
      const p = o.purchase!;
      if (
        p.shippingCost !== undefined &&
        p.taxRate !== undefined &&
        p.taxAmount !== undefined &&
        p.fulfillmentMethod
      )
        mirror = orderRates(
          o.id,
          {
            shippingCost: p.shippingCost,
            taxRate: p.taxRate,
            taxAmount: p.taxAmount,
            fulfillmentMethod: p.fulfillmentMethod,
            tier: p.tier ?? "",
          },
          o.total,
        );
      updates.cart = "{}";
      updates.basket = randomUUID();
      return { id: o.id };
    });
    if (mirror)
      await mirrorRates(mirror).catch(() =>
        console.error("PocketBase sync failed for", mirror?.orderId),
      );
    const res = NextResponse.json(result);
    for (const [k, value] of Object.entries(updates))
      res.cookies.set(k, value, {
        httpOnly: true,
        sameSite: "lax",
        secure: origin.startsWith("https"),
        path: "/",
        maxAge: k === "session" ? 86400 : 2592000,
      });
    return res;
  } catch (e) {
    return NextResponse.json(
      {
        error:
          e instanceof Error && /^[a-zA-Z0-9 .,\-]+$/.test(e.message)
            ? e.message
            : "Unable to update your order.",
      },
      { status: 400 },
    );
  }
}
