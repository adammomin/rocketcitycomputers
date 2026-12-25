import { sandboxEnabled } from "../../lib/providers";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Search,
  UserRound,
  Heart,
  ShoppingCart,
  ArrowRight,
  MapPin,
  Truck,
  Laptop,
  Monitor,
  Plug,
  Mouse,
  Cpu,
  Cable,
} from "lucide-react";
import {
  categories,
  slug,
  money,
  grades,
  central,
  type Product,
} from "../../lib/catalog";
import { transaction, demo, publicItem } from "../../lib/db";
import { bag, session } from "../../lib/session";
import { Button, Form, Field, Artwork } from "../ui";
import Gallery from "../gallery";
import Admin from "../admin-panel";
const pages: Record<string, string> = {
  About:
    "Rocket City Computers is an online electronics resale business in Huntsville, AL. Our inventory comes from auction lots including GovDeals and GSA Auctions.",
  Contact: "Use sample data only. Demo messages stay on this computer.",
  FAQ: "Can I visit a store? We operate online. Huntsville pickup is by confirmed appointment only.",
  "Condition guide":
    "Used items have had a previous owner. Refurbished items require a documented restoration record. Parts only means the device may not function. Read each item’s defect notes.",
  Shipping:
    "Standard US shipping options depend on package and destination. Batteries and parts-only items may require review.",
  Pickup:
    "Request an appointment after payment. Wait for private confirmation before traveling to Huntsville, AL.",
  Warranty:
    "Warranty information is pending owner approval. No live orders are accepted.",
  Returns:
    "Return eligibility, timing and shipping costs are pending owner approval.",
  Privacy:
    "This local demo uses cookies for your cart, saved items and session. Use fictional information only.",
  Terms: "Preview only. Prices, inventory and transactions are simulated.",
};
type Props = {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<Record<string, string>>;
};
export async function generateMetadata({ params }: Props) {
  const path = (await params).path || [];
  return {
    alternates: { canonical: "/" + path.join("/") },
    ...(path.length
      ? { title: path.join(" · ") + " | Rocket City Computers" }
      : {}),
  };
}
export default async function Page({ params, searchParams }: Props) {
  if (!demo())
    return (
      <main>
        <h1>Rocket City Computers</h1>
        <p>Online ordering is currently unavailable.</p>
      </main>
    );
  const [route = "", id = ""] = (await params).path || [],
    q = await searchParams,
    c = await cookies();
  const s = transaction((s) => s),
    user = session(s, c.get("session")?.value || "");
  const cart = bag(c.get("cart")?.value),
    wish = bag(c.get("wish")?.value);
  const products = s.units
    .filter((u) => ["sold", "listed"].includes(u.stage))
    .map(publicItem);
  const price = (p: Product) =>
    Math.round((p.price * (100 - s.discount)) / 100);
  const cat = (name: string) => "/category/" + slug(name);
  const icons = [Laptop, Cpu, Monitor, Cable, Plug, Mouse];
  const groups = categories.filter(
    (k) => k !== "Clearance" || products.some((p) => p.category === k && p.qty),
  );
  const orders = s.orders.filter((o) => o.owner === user?.owner).reverse();
  function grid(items: Product[]) {
    return items.length ? (
      <div className="gridCards">
        {items.map((p) => (
          <article key={p.id}>
            <Link href={"/product/" + p.id}>
              <div className="art">
                <Artwork p={p} />
              </div>
              <div className="row">
                <small>{p.grade}</small>
                <span className="stock">
                  {p.qty ? "In stock" : "Unavailable"}
                </span>
              </div>
              <h3>{p.name}</h3>
              <p>{p.specs.split(" · ").slice(0, 3).join(" · ")}</p>
            </Link>
            <div className="row">
              <strong>{money(price(p))}</strong>
              <Form
                a={wish[p.id] ? "unwish" : "wish"}
                id={p.id}
                label={
                  <Heart
                    size={19}
                    aria-label={
                      wish[p.id] ? "Remove favorite" : "Save " + p.name
                    }
                    fill={wish[p.id] ? "currentColor" : "none"}
                  />
                }
              />
            </div>
          </article>
        ))}
      </div>
    ) : (
      <p>
        No matching items.{" "}
        <Link href="/shop">View all PCs and accessories</Link>
      </p>
    );
  }
  function content() {
    if (!route)
      return (
        <>
          <section className="hero">
            <div>
              <div className="eyebrow">
                <span /> HUNTSVILLE, AL
              </div>
              <h1>
                Quality Tech.
                <br />
                <em>Smarter Prices.</em>
              </h1>
              <p>
                Shop used and refurbished electronics for delivery or local
                pickup by appointment.
              </p>
              <Button asChild>
                <Link href={cat("Laptops")}>
                  Shop laptops <ArrowRight size={18} />
                </Link>
              </Button>
            </div>
          </section>
          <div className="categories">
            {groups.slice(0, 6).map((k, i) => {
              const Icon = icons[i];
              return (
                <Link href={cat(k)} key={k}>
                  <Icon size={23} />
                  {
                    [
                      "Laptops",
                      "Desktops & mini PCs",
                      "Monitors",
                      "Docks",
                      "Chargers",
                      "Accessories",
                    ][i]
                  }
                </Link>
              );
            })}
          </div>
          <div className="row">
            <h2>Available inventory</h2>
            <Link href="/shop">Shop all →</Link>
          </div>
          {grid(products.filter((p) => p.qty).slice(0, 4))}
          <div className="split">
            {["Condition guide", "Shipping", "Pickup"].map((name, i) => (
              <section key={name}>
                {i === 1 ? <Truck /> : i === 2 ? <MapPin /> : <Laptop />}
                <h3>
                  <Link href={"/" + slug(name)}>{name}</Link>
                </h3>
                <p>{pages[name]}</p>
              </section>
            ))}
          </div>
        </>
      );
    if (["shop", "category", "search"].includes(route)) {
      const category = groups.find((k) => slug(k) === id);
      if (route === "category" && !category) notFound();
      const list = products.filter(
        (p) =>
          (!category || p.category === category) &&
          (!q.grade || p.grade === q.grade) &&
          (!q.stock || p.qty) &&
          (!q.max || price(p) <= Number(q.max) * 100) &&
          (!q.min || price(p) >= Number(q.min) * 100) &&
          [q.q, q.spec].every(
            (x) =>
              !x ||
              [p.name, p.specs, p.compat]
                .join(" ")
                .toLowerCase()
                .includes(String(x).toLowerCase()),
          ),
      );
      if (q.sort)
        list.sort(
          (a, b) => (price(a) - price(b)) * (q.sort === "high" ? -1 : 1),
        );
      const n = Math.max(1, Number(q.page) || 1);
      return (
        <>
          <h1>{category || "Shop all"}</h1>
          <details className="filters" open>
            <summary>Filters & sorting</summary>
            <form>
              <Field
                k="q"
                label="Model or brand"
                value={q.q}
                required={false}
              />
              <Field
                k="spec"
                label="Specs or compatibility"
                value={q.spec}
                required={false}
              />
              {["min", "max"].map((k) => (
                <Field
                  key={k}
                  k={k}
                  label={k + " $"}
                  type="number"
                  value={q[k]}
                  required={false}
                />
              ))}
              <label>
                Condition
                <select name="grade" defaultValue={q.grade}>
                  <option value="">All</option>
                  {grades.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </label>
              <label>
                Sort
                <select name="sort" defaultValue={q.sort}>
                  <option value="">Featured</option>
                  <option value="low">Lowest price</option>
                  <option value="high">Highest price</option>
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  name="stock"
                  defaultChecked={!!q.stock}
                />{" "}
                In stock
              </label>
              <Button>Apply</Button>
              <Link href={category ? cat(category) : "/shop"}>
                Clear filters
              </Link>
            </form>
          </details>
          {grid(list.slice((n - 1) * 8, n * 8))}
          <nav>
            {Array.from({ length: Math.ceil(list.length / 8) }, (_, i) => (
              <Link
                key={i}
                href={"?" + new URLSearchParams({ ...q, page: String(i + 1) })}
                aria-current={n === i + 1 ? "page" : undefined}
              >
                Page {i + 1}
              </Link>
            ))}
          </nav>
        </>
      );
    }
    if (route === "product") {
      const p = products.find((x) => x.id === id);
      if (!p) notFound();
      return (
        <div className="split">
          <section className="gallery">
            {p.photos.length ? (
              <Gallery photos={p.photos} />
            ) : (
              <Artwork p={p} />
            )}
          </section>
          <section>
            <small>{p.grade}</small>
            <h1>{p.name}</h1>
            <p>{p.specs}</p>
            <h2>{money(price(p))}</h2>
            <p>
              {p.qty ? p.qty + " available" : "Unavailable"} · {p.id}
            </p>
            <Form a="cart" id={id} disabled={!p.qty} label="Add to cart" />
            <Form a="wish" id={id} label="Save to wishlist" />
            <h3>Item details</h3>
            {Object.entries({
              Defects: p.defects,
              Included: p.included,
              Battery: p.battery,
              Compatibility: p.compat,
            }).map(([k, v]) => (
              <p key={k}>
                <b>{k}</b> · {v || "Unknown"}
              </p>
            ))}
            <p>
              {p.category === "Laptops" || p.grade === "Parts only"
                ? "Pickup only pending shipping review"
                : "USPS, UPS or appointment pickup"}
            </p>
            <Link href="/returns">Returns</Link> ·{" "}
            <Link href="/warranty">Warranty</Link>
          </section>
        </div>
      );
    }
    if (route === "wishlist")
      return (
        <>
          <h1>Wishlist</h1>
          {grid(products.filter((p) => wish[p.id]))}
        </>
      );
    if (["cart", "checkout"].includes(route)) {
      const items = products.filter((p) => cart[p.id]),
        total = items.reduce((n, p) => n + price(p) * cart[p.id], 0);
      const valid =
        items.length === Object.keys(cart).length &&
        items.every((p) => cart[p.id] <= p.qty);
      return (
        <>
          <h1>{route === "cart" ? "Your cart" : "Checkout"}</h1>
          {!Object.keys(cart).length ? (
            <Link href="/shop">Your cart is empty. Browse inventory</Link>
          ) : (
            <>
              {Object.keys(cart).map((k) => {
                const p = items.find((x) => x.id === k);
                return (
                  <div className="row box" key={k}>
                    {p
                      ? p.name +
                        " × " +
                        cart[k] +
                        " · " +
                        money(price(p) * cart[k])
                      : "Unavailable"}
                    <Form a="remove" id={k} />
                  </div>
                );
              })}
              <h2>Subtotal {money(total)}</h2>
              {!valid ? (
                <p>Inventory changed. Remove unavailable items.</p>
              ) : route === "cart" ? (
                <Button asChild>
                  <Link href="/checkout">Checkout</Link>
                </Button>
              ) : (
                <>
                  <p>
                    Guest checkout supported. Use fictional addresses. Demo tax
                    is unconfigured and excluded.
                  </p>
                  {[
                    "Pickup",
                    ...(items.every(
                      (p) =>
                        p.category !== "Laptops" && p.grade !== "Parts only",
                    )
                      ? ["USPS", "UPS"]
                      : []),
                  ].map((m, i) => (
                    <details key={m}>
                      <summary>
                        {m} ·{" "}
                        {i ? money(i === 1 ? 1200 : 1800) : "Huntsville, AL"}
                      </summary>
                      <Form
                        a="reserve"
                        label={
                          "Reserve for " + money(total + [0, 1200, 1800][i])
                        }
                      >
                        <input type="hidden" name="method" value={m} />
                        <input
                          type="hidden"
                          name="total"
                          value={total + [0, 1200, 1800][i]}
                        />
                        {i > 0 &&
                          ["street", "city", "state", "zip"].map((k) => (
                            <Field key={k} k={k} />
                          ))}
                      </Form>
                    </details>
                  ))}
                </>
              )}
            </>
          )}
        </>
      );
    }
    if (route === "order") {
      const o = orders.find((x) => x.id === id);
      if (!o) notFound();
      return (
        <>
          <h1>Order · {o.status}</h1>
          <p>{id}</p>
          {o.lines.map((l) => (
            <p key={l.id}>
              {l.name} × {l.qty}
            </p>
          ))}
          <p>
            {o.method} · {o.tracking} · {money(o.total)} · Refunded{" "}
            {money(o.refund)}
          </p>
          {o.status === "reserved" && (
            <>
              <p>
                Reservation expires {central(new Date(o.expires).toISOString())}{" "}
                CT
              </p>
              {o.stripe ? (
                <p>
                  Waiting for Stripe test confirmation. Refresh to check status.
                </p>
              ) : (
                <>
                  <Form a="pay" id={id} label="Simulate payment" />
                  {sandboxEnabled() && (
                    <Form
                      a="stripe"
                      id={id}
                      label="Open Stripe test checkout"
                    />
                  )}
                  <Form a="cancel" id={id} />
                </>
              )}
            </>
          )}
          {o.slot && (
            <p>
              {central(o.slot)} CT ·{" "}
              {o.status === "confirmed"
                ? "Confirmed. Demo only. Show this confirmation at the simulated handoff. No real pickup location."
                : "Requested"}
            </p>
          )}
          {o.method === "Pickup" && o.status === "paid" && (
            <Form a="request" id={id} label="Request appointment">
              <Field
                k="slot"
                label="UTC time (ISO with Z, e.g. 2030-06-10T17:00Z)"
              />
            </Form>
          )}
        </>
      );
    }
    if (route === "account" || route === "tracking")
      return (
        <>
          <h1>Account & tracking</h1>
          {user && <Form a="logout" />}
          <h2>Your orders</h2>
          {orders.length ? (
            orders.map((o) => (
              <p key={o.id}>
                <Link href={"/order/" + o.id}>
                  {o.status} · {money(o.total)} · {o.id}
                </Link>
              </p>
            ))
          ) : (
            <p>No orders in this session.</p>
          )}
          <p>Guest access expires in 24 hours. Use test accounts only.</p>
          {!user?.owner.includes("@") &&
            ["signin", "signup"].map((a) => (
              <Form
                key={a}
                a={a}
                label={a === "signin" ? "Sign in" : "Create test account"}
              >
                <Field k="email" type="email" label="Test email (.test)" />
                <Field
                  k="password"
                  type="password"
                  label="Test password (10+ characters)"
                />
              </Form>
            ))}
          <Link href="/reset">Password reset</Link>
          <Form a="demoAdmin" label="Enter local demo admin" />
        </>
      );
    if (route === "reset")
      return (
        <>
          <h1>Reset test password</h1>
          <Form a="reset" label="Send demo code">
            <Field k="email" type="email" />
          </Form>
          {q.sent && (
            <p>
              If the account exists, a 15-minute code is in the demo admin email
              log.
            </p>
          )}
          <Form a="password" label="Change password">
            <Field k="code" />
            <Field
              k="password"
              type="password"
              label="New test password (10+ characters)"
            />
          </Form>
        </>
      );
    if (route === "admin")
      return user?.admin ? (
        <Admin
          s={s}
          q={q}
          draft={
            q.preview ? s.imports?.[c.get("session")!.value]?.text : undefined
          }
        />
      ) : (
        <Link href="/account">Restricted. Sign in via Account.</Link>
      );
    if (route === "problem")
      return (
        <>
          <h1>Unable to complete request</h1>
          <p>{q.message}</p>
          <Link href="/cart">Review cart</Link>
        </>
      );
    const title = Object.keys(pages).find((k) => slug(k) === route);
    if (!title) notFound();
    return (
      <>
        <h1>{title}</h1>
        <p>{pages[title]}</p>
        {route === "contact" &&
          (q.sent ? (
            <p>Saved locally.</p>
          ) : (
            <Form a="contact" label="Save demo message">
              <input hidden name="website" />
              <label>
                Message
                <textarea required name="message" />
              </label>
            </Form>
          ))}
      </>
    );
  }
  return (
    <>
      <div className="banner">
        Local demo · Sample inventory, placeholder images and simulated
        transactions
      </div>
      <header>
        <div className="top">
          <Link className="brand" href="/">
            <img src="/mark.svg" width="43" height="43" alt="" />
            Rocket City<span>Computers</span>
          </Link>
          <form action="/search" role="search">
            <input
              name="q"
              aria-label="Search inventory"
              placeholder="Search laptops, monitors, accessories…"
              defaultValue={q.q}
            />
            <button aria-label="Search">
              <Search size={20} />
            </button>
          </form>
          <Link href="/account" aria-label="Account">
            <UserRound />
            <span>Account</span>
          </Link>
          <Link href="/wishlist" aria-label="Wishlist">
            <Heart />
          </Link>
          <Link href="/cart" aria-label="Cart">
            <ShoppingCart />
            <b>{Object.values(cart).reduce((a, b) => a + b, 0)}</b>
          </Link>
        </div>
        <nav>
          <Link href="/shop">Shop all</Link>
          {groups.map((k) => (
            <Link key={k} href={cat(k)}>
              {k}
            </Link>
          ))}
        </nav>
      </header>
      <main>{content()}</main>
      <footer>
        <nav>
          {[...Object.keys(pages), "Tracking", "Admin"].map((k) => (
            <Link key={k} href={"/" + slug(k)}>
              {k}
            </Link>
          ))}
        </nav>
      </footer>
    </>
  );
}
