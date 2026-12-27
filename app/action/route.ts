import { pickupSummary } from "../../lib/pickup";
import { sandboxEnabled, checkout } from "../../lib/providers";
import { preview } from "../../lib/csv";
import { NextRequest, NextResponse } from "next/server";
import { randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import {
  transaction,
  demo,
  check,
  reserve,
  pay,
  release,
  allocate,
  publish,
  sellExternal,
} from "../../lib/db";
import { session, bag, own } from "../../lib/session";
import { categories, grades, tests } from "../../lib/catalog";
import { localPhotos, photoLink } from "../../lib/photo-storage";
const hits = new Map<string, number>();
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (
    !demo() ||
    !origin ||
    new URL(origin).host !== req.headers.get("host") ||
    !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
  )
    return new Response(null, { status: 403 });
  const minute = String(Math.floor(Date.now() / 60000));
  if (!hits.has(minute)) hits.clear();
  hits.set(minute, (hits.get(minute) || 0) + 1);
  if (
    hits.get(minute)! > 120 ||
    Number(req.headers.get("content-length")) > 6000000
  )
    return new Response(null, { status: 429 });
  const f = await req.formData();
  const v = (k: string) =>
    String(f.get(k) || "")
      .trim()
      .slice(0, 1000);
  const num = (k: string, min = 0, max = 100000000) => {
    const n = Number(v(k));
    check(
      v(k) && Number.isSafeInteger(n) && n >= min && n <= max,
      "Check numeric fields",
    );
    return n;
  };
  const a = v("action"),
    id = v("lotNumber") || v("id"),
    key = req.cookies.get("session")?.value || "";
  const updates: Record<string, string> = {};
  let dest = "/";
  let uploaded = "",
    old = "",
    photo = "";
  try {
    if (a === "upload") {
      check(
        transaction(
          (s) => session(s, key)?.admin && s.units.some((x) => x.id === id),
        ),
      );
      const file = f.get("photo");
      const hasFile = file instanceof File && file.size > 0;
      check(
        hasFile !== !!v("url") &&
          v("alt") &&
          ["stock", "actual"].includes(v("source")),
        "Provide one photo and its description",
      );
      if (hasFile) {
        uploaded = await localPhotos.save(file);
        photo = uploaded;
      } else photo = photoLink(v("url"));
    }
    dest = transaction((s) => {
      let user = session(s, key);
      function login(owner: string, admin = false) {
        const token = randomUUID();
        delete s.sessions[key];
        user = s.sessions[token] = {
          owner,
          admin,
          expires: Date.now() + 86400000,
        };
        updates.session = token;
      }
      if (a === "logout") {
        delete s.sessions[key];
        updates.session = "";
        updates.wish = "{}";
        return "/";
      }
      if (a === "demoAdmin") {
        check(!!process.env.RCC_TEST_DB, "Restricted");
        login("operator", true);
        return "/admin";
      }
      if (a === "reset") {
        const email = v("email").toLowerCase();
        if (s.accounts[email] && email.endsWith(".test")) {
          const code = randomUUID();
          s.resets ??= {};
          for (const [k, r] of Object.entries(s.resets))
            if (r.owner === email) delete s.resets[k];
          s.resets[code] = { owner: email, expires: Date.now() + 900000 };
          s.mail.push("Demo reset code for " + email + " " + code);
        }
        return "/reset?sent=1";
      }
      if (a === "password") {
        const code = v("code"),
          r = s.resets?.[code],
          pw = v("password");
        check(r && r.expires > Date.now() && pw.length >= 10);
        const salt = randomUUID();
        s.accounts[r.owner] =
          salt + ":" + scryptSync(pw, salt, 64).toString("hex");
        delete s.resets![code];
        for (const [k, x] of Object.entries(s.sessions))
          if (x.owner === r.owner) delete s.sessions[k];
        return "/account";
      }
      if (a === "signup" || a === "signin") {
        const email = v("email").toLowerCase(),
          password = v("password");
        check(
          /^[^@ ]+@[^@ ]+\.test$/.test(email) && password.length >= 10,
          "Use a .test email and 10+ characters",
        );
        if (a === "signup") {
          check(!s.accounts[email]);
          const salt = randomUUID();
          s.accounts[email] =
            salt + ":" + scryptSync(password, salt, 64).toString("hex");
        }
        const [salt, hash] = (s.accounts[email] || "").split(":");
        check(
          hash &&
            timingSafeEqual(
              scryptSync(password, salt, 64),
              Buffer.from(hash, "hex"),
            ),
          "Sign-in failed",
        );
        s.wishlists ??= {};
        s.wishlists[email] = [
          ...new Set([
            ...(s.wishlists[email] || []),
            ...Object.keys(bag(req.cookies.get("wish")?.value)),
          ]),
        ];
        updates.wish = "{}";
        login(email);
        return "/account";
      }
      if (a === "contact") {
        check(!v("website") && v("message") && s.messages.length < 100);
        s.messages.push(v("message"));
        return "/contact?sent=1";
      }
      const u = s.units.find((x) => x.id === id);
      if (["cart", "wish", "remove", "unwish"].includes(a)) {
        const k = ["wish", "unwish"].includes(a) ? "wish" : "cart";
        const items = bag(req.cookies.get(k)?.value);
        if (a === "remove" || a === "unwish") delete items[id];
        else {
          check(u && ["sold", "listed"].includes(u.stage));
          const n = k === "cart" ? (items[id] || 0) + 1 : 1;
          check(
            k === "wish" || (u.stage === "listed" && u.qty >= n && n <= 20),
            "Unavailable",
          );
          items[id] = n;
        }
        updates[k] = JSON.stringify(items);
        return k === "cart" ? "/cart" : "/wishlist";
      }
      if (a === "reserve") {
        if (!user) login(randomUUID());
        const method = v("method");
        if (method !== "Pickup") {
          check(
            v("street").length >= 4 &&
              v("city") &&
              /^[0-9]{5}(-[0-9]{4})?$/.test(v("zip")) &&
              /^(AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC)$/.test(
                v("state"),
              ),
            "Check US address",
          );
          check(
            !["AK", "HI"].includes(v("state")) &&
              !(method === "UPS" && /p\W*o\W*box/i.test(v("street"))) &&
              !s.offline,
            "No eligible rate. Choose pickup.",
          );
        }
        const o = reserve(
          s,
          user!.owner,
          bag(req.cookies.get("cart")?.value),
          method,
          num("total"),
        );
        updates.cart = "{}";
        return "/order/" + o.id;
      }
      if (a === "stripe") {
        const o = own(s, id, user?.owner || "");
        check(
          !o.draft &&
            !o.purchase &&
            sandboxEnabled() &&
            o.status === "reserved" &&
            !o.stripe,
        );
        o.stripe = "creating";
        o.expires = Math.floor(Date.now() / 1000) * 1000 + 2100000;
        return "/order/" + id;
      }
      if (["pay", "cancel", "request"].includes(a)) {
        const o = own(s, id, user?.owner || "");
        check(!o.draft && (!o.purchase || a === "cancel" || a === "request"));
        if (a !== "request") check(!o.stripe);
        if (a === "pay") pay(s, o);
        if (a === "cancel") release(s, o);
        if (a === "request") {
          check(
            o.method === "Pickup" &&
              o.status === "paid" &&
              Date.parse(v("slot")) > Date.now(),
          );
          o.slot = new Date(v("slot")).toISOString();
        }
        return "/order/" + id;
      }
      check(user?.admin, "Restricted");
      s.audit.push(new Date().toISOString() + " " + a + " " + id);
      if (a === "collect" || a === "cancelCash") {
        const o = s.orders.find((x) => x.id === id);
        check(o && o.purchase?.payment === "cash" && o.status === "reserved");
        if (a === "collect") {
          pay(s, o);
          o.status = "picked up";
        } else release(s, o);
        return "/admin";
      }
      if (a === "discount") {
        s.discount = num("percent", 0, 90);
        return "/admin";
      }
      if (a === "outage") {
        s.offline = !!v("offline");
        return "/admin";
      }
      if (a === "lot") {
        check(
          id && !s.lots.some((l) => l.id === id) && v("source") && v("date"),
        );
        s.lots.push({
          id,
          source: v("source"),
          date: v("date"),
          expenses: ["bid", "premium", "freight", "tax", "other"].map((k) =>
            num(k),
          ),
          allocated: false,
        });
        return "/admin";
      }
      if (a === "preview" || a === "import") {
        s.imports ??= {};
        const item =
          a === "preview"
            ? { lot: v("lot"), text: String(f.get("csv") || "") }
            : s.imports[key];
        check(item && s.lots.some((l) => !l.allocated && l.id === item.lot));
        const rows = preview(item.text, s);
        if (a === "preview") {
          s.imports[key] = item;
          return "/admin?preview=1";
        }
        for (const row of rows)
          s.units.push({
            ...row,
            id:
              "RCC-" +
              row.category.slice(0, 3).toUpperCase() +
              "-" +
              String(s.units.length + 1).padStart(4, "0"),
            grade: "Used",
            specs: "",
            qty: 1,
            lot: item.lot,
            weight: 1,
            parts: 0,
            labor: 0,
            cost: 0,
            safe: false,
            inspection: "",
            wipe: "",
            stage: "received",
            defects: "",
            compat: "Unknown",
            included: "",
            battery: "Unknown",
            ebay: 0,
            external: "",
            bulk: false,
            history: [],
            photos: [],
          });
        delete s.imports[key];
        return "/admin";
      }
      if (a === "receive" || a === "allocate") {
        const lot = s.lots.find((l) => l.id === v("lot"));
        check(lot && !lot.allocated, "Choose an open lot");
        if (a === "allocate") {
          const units = s.units.filter((x) => x.lot === lot.id);
          const costs = allocate(
            lot.expenses.reduce((n, c) => n + c, 0),
            units.map((x) => num(x.id, 1, 10000)),
          );
          units.forEach((x, i) => {
            x.cost = costs[i];
            x.weight = num(x.id);
          });
          lot.allocated = true;
        } else {
          check(
            v("name") &&
              v("serial") &&
              !s.units.some((x) => x.serial === v("serial")) &&
              categories.includes(v("category")),
          );
          s.units.push({
            id:
              "RCC-" +
              v("category").slice(0, 3).toUpperCase() +
              "-" +
              String(s.units.length + 1).padStart(4, "0"),
            name: v("name"),
            serial: v("serial"),
            category: v("category"),
            grade: "Used",
            specs: "",
            price: num("price", 1),
            qty: 1,
            lot: lot.id,
            weight: 1,
            parts: 0,
            labor: 0,
            cost: 0,
            safe: false,
            inspection: "",
            wipe: "",
            stage: "received",
            defects: "",
            compat: "Unknown",
            included: "",
            battery: "Unknown",
            ebay: 0,
            external: "",
            bulk: false,
            history: [],
            photos: [],
          });
        }
        return "/admin";
      }
      if (["refund", "return", "confirm", "handoff", "ship"].includes(a)) {
        const o = s.orders.find((x) => x.id === id);
        check(o?.paid && o.channel === "web");
        if (a === "refund") {
          check(!o.stripe, "Use Stripe sandbox reconciliation");
          o.refund += num("refund", 1, o.total - o.refund);
          if (o.refund === o.total) o.status = "refunded";
        }
        if (a === "return") {
          check(!o.returned && o.status !== "reserved");
          o.returned = true;
          for (const l of o.lines) {
            const x = s.units.find((y) => y.id === l.id)!;
            if (!x.bulk) {
              x.stage = "quarantined";
              x.safe = false;
              x.qty = 1;
            } else {
              x.history.push(
                "Quarantined return " + o.id + " quantity " + l.qty,
              );
            }
          }
        }
        if (a === "ship") {
          check(
            o.method !== "Pickup" &&
              o.status === "paid" &&
              !o.returned &&
              v("tracking"),
          );
          o.label = num("label");
          o.tracking = v("tracking");
          o.status = "shipped";
        }
        if (a === "confirm") {
          check(
            o.status === "paid" &&
              !o.returned &&
              o.slot &&
              !s.orders.some(
                (x) =>
                  x.status === "confirmed" &&
                  Math.abs(Date.parse(x.slot) - Date.parse(o.slot)) < 1800000,
              ),
            "Slot unavailable",
          );
          o.status = "confirmed";
        }
        if (a === "handoff") {
          check(o.status === "confirmed" && !o.returned);
          o.status = "picked up";
        }
        s.mail.push(
          a === "confirm"
            ? "Pickup confirmed " + id + " · " + pickupSummary
            : a + " " + id + " " + o.refund,
        );
        return "/admin";
      }
      check(u);
      const active = s.orders.some(
        (o) => o.status === "reserved" && o.lines.some((l) => l.id === id),
      );
      check(!active, "An active reservation prevents changes");
      if (a === "inspect") {
        check(
          !u.external &&
            u.qty &&
            grades.includes(v("grade")) &&
            v("defects") &&
            v("included") &&
            v("specs"),
        );
        check(
          v("grade") !== "Refurbished" || v("repair"),
          "Document refurbishment first",
        );
        if (v("repair")) u.history.push("Repair " + v("repair"));
        const inspection = tests
          .map((k) => {
            check(["pass", "fail", "unknown", "N/A"].includes(v(k)));
            return k + " " + v(k);
          })
          .join(", ");
        Object.assign(u, {
          inspection,
          defects: v("defects"),
          included: v("included"),
          grade: v("grade"),
          specs: v("specs"),
          battery: v("battery"),
          compat: v("compat"),
          wipe: v("wipe"),
          safe: !!v("safe"),
          parts: num("parts"),
          labor: num("labor"),
          price: num("price", 1),
          stage: v("safe") && v("wipe") ? "ready" : "quarantined",
        });
      } else if (a === "publish") {
        check(
          s.lots.find((l) => l.id === u.lot)?.allocated,
          "Allocate lot costs first",
        );
        publish(u);
      } else if (a === "archive") {
        check(!u.external);
        u.stage = "archived";
      } else if (["upload", "first", "left", "right", "delete"].includes(a)) {
        check(
          num("revision") === u.history.length,
          "Refresh this product before editing photos",
        );
        const index = num("index", 0, 9);
        const photos = u.photos;
        if (a === "upload") {
          const i = Math.min(index, photos.length);
          check(
            !photos.some((p, j) => p.url === photo && i !== j),
            "This photo is already in the gallery",
          );
          old = photos[i]?.url || "";
          photos[i] = {
            url: photo,
            alt: v("alt"),
            source: v("source") === "actual" ? "actual" : "stock",
          };
        } else {
          check(index < photos.length);
          const [moved] = photos.splice(index, 1);
          if (a === "delete") old = moved.url;
          else {
            const to = a === "first" ? 0 : index + (a === "left" ? -1 : 1);
            check(to >= 0 && to <= photos.length);
            photos.splice(to, 0, moved);
          }
        }
        u.history.push(a + " photo " + (index + 1));
        return "/admin?edit=" + id + "#images-" + id;
      } else if (a === "ebay") {
        check(
          !u.external &&
            u.stage === "listed" &&
            /^\d{6,18}$/.test(v("external")) &&
            !s.units.some((x) => x.external === v("external")),
        );
        u.external = v("external");
        u.ebay = num("qty", 1, u.qty);
        u.qty -= u.ebay;
        if (!u.qty) u.stage = "external";
      } else if (a === "end") {
        check(u.external && v("ended"));
        u.external = "";
        u.qty += u.ebay;
        u.ebay = 0;
        u.stage = u.qty ? "ready" : "sold";
      } else if (a === "sale")
        sellExternal(
          s,
          u,
          num("price", 1),
          num("fee"),
          num("label"),
          Date.parse(v("date")),
        );
      else check(false);
      u.history.push(a + " " + u.stage);
      return "/admin#" + id;
    });
    if (old && old !== photo) await localPhotos.remove(old);
    if (a === "stripe") {
      const order = transaction((s) => s.orders.find((o) => o.id === id)!);
      try {
        const provider = await checkout(
          order.id,
          order.total,
          order.expires / 1000,
        );
        transaction((s) => {
          s.orders.find((o) => o.id === id)!.stripe = provider.id;
        });
        check(provider.url?.startsWith("https://checkout.stripe.com/"));
        return NextResponse.redirect(provider.url!, 303);
      } catch {
        transaction((s) => {
          s.orders.find((o) => o.id === id)!.status = "review";
        });
        throw Error("Session requires review");
      }
    }
  } catch (e) {
    if (uploaded) await localPhotos.remove(uploaded);
    const msg =
      e instanceof Error && /^[a-zA-Z .+0-9]{1,80}$/.test(e.message)
        ? e.message
        : "Check your input";
    return NextResponse.redirect(
      new URL("/problem?message=" + encodeURIComponent(msg), origin),
      303,
    );
  }
  const res = NextResponse.redirect(new URL(dest, origin), 303);
  for (const [k, value] of Object.entries(updates))
    res.cookies.set(k, value, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: k === "session" ? 86400 : 2592000,
      secure: origin.startsWith("https"),
    });
  return res;
}
