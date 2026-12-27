import { adminCookie, isStaff } from "../../lib/inventory";
import HomeHero from "../home-hero";
import StoreReceipt from "../store-receipt";
import { initial } from "../../lib/db";
import { loadCatalog } from "../../lib/store-catalog";
import {
  previewCatalog,
  paymentsEnabled,
  exclusive,
  environment,
  gateway,
  testSku,
  storeEnabled,
} from "../../lib/store";
import {
  Basket,
  Buy,
  Counters,
  SavedCard,
  EmptyWish,
  CartPage,
} from "../basket";
import Checkout from "../checkout";
import Receipt from "../receipt";
import { activeHold } from "../../lib/checkout";
import PickupDetails from "../pickup-details";
import SearchBar from "../search-bar";
import { identity, parseSearch, matchesSearch } from "../../lib/search";
import { sandboxEnabled } from "../../lib/providers";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  UserRound,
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
    "Rocket City Computers is an online electronics resale business. Our inventory comes from auction lots including GovDeals and GSA Auctions.",
  Contact: "Call us to confirm availability or arrange local pickup.",
  FAQ: "Can I visit a store? We operate online. Local pickup is by confirmed appointment only.",
  "Condition guide":
    "Used items have had a previous owner. Refurbished items require a documented restoration record. Parts only means the device may not function. Read each item’s defect notes.",
  Shipping:
    "Standard US shipping options depend on package and destination. Batteries and parts-only items may require review.",
  Pickup:
    "Request an appointment after payment. Wait for confirmation before traveling to the pickup location.",
  Warranty:
    "Warranty information is pending owner approval. No live orders are accepted.",
  Returns:
    "Return eligibility, timing and shipping costs are pending owner approval.",
  Privacy:
    "We use cookies and browser storage for your cart, wishlist and session.",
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
  const path = (await params).path;
  if (path?.[0] === "admin" && (!demo() || !process.env.RCC_TEST_DB))
    redirect("/admin/items");
  const simulation =
    demo() && environment() === "sandbox" && !!process.env.RCC_TEST_DB;
  const preview =
    !paymentsEnabled() || (!simulation && (!gateway() || !storeEnabled()));
  if (
    !previewCatalog() &&
    ((!demo() && !exclusive()) || (environment() === "live" && !storeEnabled()))
  )
    return (
      <main>
        <h1>Rocket City Computers</h1>
        <p>Online ordering is currently unavailable.</p>
        <Link href="/#pickup-info">Pickup Info</Link>
      </main>
    );
  const [route = "", id = "", receiptId = ""] = (await params).path || [],
    q = await searchParams,
    c = await cookies();
  if (route === "checkout" && id === "success" && q.orderId)
    return (
      <StoreReceipt orderId={q.orderId} token={c.get("rccBuyer")?.value} />
    );
  if (!demo() && ["admin", "account", "reset"].includes(route)) notFound();
  if (exclusive() && route === "admin")
    return <main>Manage inventory in your private PocketBase dashboard.</main>;
  const s = await loadCatalog(
      !demo() || exclusive() ? initial() : transaction((s) => s),
    ),
    user = session(s, c.get("session")?.value || "");
  const staff = exclusive() && (await isStaff(c.get(adminCookie)?.value));
  const editItem = (p: Product) =>
    staff ? (
      <Link
        className="item-edit"
        prefetch={false}
        href={"/admin/items?edit=" + encodeURIComponent(p.id)}
      >
        Edit Item
      </Link>
    ) : null;
  const cart = bag(c.get("cart")?.value),
    wish = bag(c.get("wish")?.value);
  const signedIn = !!user?.owner.includes("@");
  const prior = activeHold(s, user?.owner || "", c.get("basket")?.value || "");
  const products = s.units
    .filter((u) => ["sold", "listed"].includes(u.stage))
    .map((u) => ({
      ...publicItem(u),
      qty: u.qty + (prior?.lines.find((l) => l.id === u.id)?.qty || 0),
    }));
  const available = products.filter((p) => p.qty > 0);
  const initialWish = signedIn
    ? s.wishlists?.[user!.owner] || []
    : products.filter((p) => wish[p.id]).map((p) => p.id);
  const price = (p: Product) =>
    p.id === testSku
      ? p.price
      : Math.round((p.price * (100 - s.discount)) / 100);
  function pricing(p: Product) {
    const current = price(p);
    return (
      <div className="item-price">
        <strong>{money(current)}</strong>
        {!!p.originalCents && p.originalCents > current && (
          <s>{money(p.originalCents)}</s>
        )}
      </div>
    );
  }
  const cat = (name: string) => "/category/" + slug(name);
  const icons = [Laptop, Cpu, Monitor, Cable, Plug, Mouse];
  const groups = categories.filter((k) =>
    products.some((p) => p.category === k && p.qty),
  );
  const orders = s.orders
    .filter((o) => !o.draft && o.owner === user?.owner)
    .reverse();
  function grid(items: Product[]) {
    return items.length ? (
      <div className="gridCards">
        {items.map((p) => {
          const card = (
            <article key={p.id}>
              <Link href={"/product/" + p.id}>
                <div className="art">
                  <Artwork p={p} />
                </div>
                <div className="row">
                  <small className="item-grade">
                    {p.grade}
                    {p.cosmetic && " · Grade " + p.cosmetic}
                  </small>
                  <span className="stock">
                    {p.qty
                      ? (previewCatalog() || p.sample)
                        ? "Sample"
                        : "In stock"
                      : "Unavailable"}
                  </span>
                </div>
                <small className="item-reference">
                  Item #{p.itemNumber || p.id}
                </small>
                <h3>{p.name}</h3>
                <p>{p.specs}</p>
              </Link>
              {pricing(p)}
              {editItem(p)}
              <Buy p={p} compact />
            </article>
          );
          return route === "wishlist" ? (
            <SavedCard key={p.id} id={p.id}>
              {card}
            </SavedCard>
          ) : (
            card
          );
        })}
      </div>
    ) : (
      <p>
        No matching items.{" "}
        <Link href="/shop">View all PCs and accessories</Link>
      </p>
    );
  }
  const browsing = ["shop", "search", "category"].includes(route);
  const query = browsing ? String(q.q ?? "") : "";
  const filters: Record<string, string> = {};
  if (browsing)
    for (const k of [
      "brand",
      "model",
      "spec",
      "grade",
      "stock",
      "min",
      "max",
      "sort",
    ])
      if (q[k]) filters[k] = String(q[k]);
  const action =
    route === "category" ? "/category/" + encodeURIComponent(id) : "/search";
  const clearUrl = action + "?" + new URLSearchParams(filters);
  function content() {
    if (!route)
      return (
        <>
          <HomeHero />

          <div className="categories">
            {groups
              .filter((k) => k !== "Clearance")
              .map((k) => {
                const i = categories.indexOf(k);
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
            <h2>
              {previewCatalog() ? "Preview catalog" : available.some(p=>p.sample) ? "Product catalog" : "Available inventory"} (
              {available.length})
            </h2>
            <Link href="/shop">Shop all →</Link>
          </div>
          {grid(available)}
          <div className="split">
            {["Condition guide", "Shipping"].map((name, i) => (
              <section key={name}>
                {i === 1 ? <Truck /> : <Laptop />}
                <h3>
                  <Link href={"/" + slug(name)}>{name}</Link>
                </h3>
                <p>{pages[name]}</p>
              </section>
            ))}
            <section id="pickup-info" aria-labelledby="pickup-heading">
              <MapPin />
              <h3 id="pickup-heading">Pickup Info</h3>
              <PickupDetails />
            </section>
          </div>
        </>
      );
    if (["shop", "category", "search"].includes(route)) {
      const category = categories.find((k) => slug(k) === id);
      if (route === "category" && !category) notFound();
      const parsed = parseSearch(query);
      const summary = [
        parsed.keywords.length
          ? 'Showing results for: "' + parsed.keywords.join(" ") + '"'
          : "",
        parsed.min !== undefined ? "Min Price: $" + parsed.min / 100 : "",
        parsed.max !== undefined ? "Max Price: $" + parsed.max / 100 : "",
        parsed.available ? "In stock" : "",
      ]
        .filter(Boolean)
        .join(" · ");
      const contains = (s: string, x: string) =>
        !x || s.toLowerCase().includes(String(x).trim().toLowerCase());
      const list = products.filter((p) => {
        const { brand, model } = identity(p);
        return (
          (!category || p.category === category) &&
          (!q.grade || p.grade === q.grade) &&
          (!q.stock || p.qty > 0) &&
          (!q.max || price(p) <= Number(q.max) * 100) &&
          (!q.min || price(p) >= Number(q.min) * 100) &&
          contains(brand, q.brand) &&
          contains(model, q.model) &&
          contains([p.specs, p.compat].join(" "), q.spec) &&
          matchesSearch(p, parsed, price(p))
        );
      });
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
            <form key={JSON.stringify(filters)}>
              {query && <input type="hidden" name="q" value={query} />}
              <Field k="brand" label="Brand" value={q.brand} required={false} />
              <Field k="model" label="Model" value={q.model} required={false} />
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
              <Link
                href={
                  (category ? cat(category) : "/shop") +
                  (query ? "?" + new URLSearchParams({ q: query }) : "")
                }
              >
                Clear filters
              </Link>
            </form>
          </details>
          {query && (
            <div className="search-summary">
              <span>{summary || "All products"}</span>
              <Link href={clearUrl}>Clear search</Link>
            </div>
          )}
          {list.length ? (
            grid(list.slice((n - 1) * 8, n * 8))
          ) : (
            <section className="empty-search">
              <h2>No products matched your search</h2>
              <p>
                Try{" "}
                <Link href="/search?q=laptop+under+300">laptop under 300</Link>{" "}
                or <Link href="/search?q=under+100">under 100</Link>, or{" "}
                <Link href="/shop">browse all products</Link>.
              </p>
            </section>
          )}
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
              <Gallery key={p.id} photos={p.photos} />
            ) : (
              <Artwork p={p} />
            )}
          </section>
          <section>
            <small className="item-grade">
              {p.grade}
              {p.cosmetic && " · Grade " + p.cosmetic}
            </small>
            <h1>{p.name}</h1>
            <p>{p.specs}</p>
            {p.notes && <p className="item-notes">{p.notes}</p>}
            {pricing(p)}
            {editItem(p)}
            <p>
              {p.qty
                ? (previewCatalog() || p.sample)
                  ? "Sample · Confirm availability by phone"
                  : p.qty + " available"
                : "Unavailable"}{" "}
              · Item #{p.itemNumber || p.id}
            </p>
            <Buy p={p} />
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
              {preview
                ? "Call to confirm shipping or local pickup."
                : p.grade === "Parts only" ||
                    (p.category === "Laptops" &&
                      !s.units.some((u) => u.id === p.id && u.lot === "SAMPLE"))
                  ? "Pickup only pending shipping review"
                  : exclusive() || p.id === testSku
                    ? "Ground delivery or local pickup by appointment"
                    : "Simulated standard delivery or cash pickup by appointment"}
            </p>
            <Link href="/#pickup-info">Pickup Info</Link>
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
          <EmptyWish />
          {grid(products)}
        </>
      );
    if (route === "cart") return <CartPage />;
    if (route === "checkout" && id === "success") {
      const order = orders.find((x) => x.id === receiptId && x.purchase);
      if (!order) notFound();
      return <Receipt order={order} />;
    }
    if (route === "checkout")
      return (
        <Checkout
          connected={exclusive() || !!(storeEnabled() && cart[testSku])}
          online={gateway()}
          live={environment() === "live"}
          method={q.method}
          fulfillment={q.fulfillment}
        />
      );
    if (route === "order") {
      const o = orders.find((x) => x.id === id);
      if (!o) notFound();
      if (o.purchase) return <Receipt order={o} />;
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
          {o.method === "Pickup" && (
            <Link href="/#pickup-info">Pickup Info</Link>
          )}
          {o.slot && (
            <p>
              {central(o.slot)} CT ·{" "}
              {o.status === "confirmed"
                ? "Confirmed. Demo only. Show this confirmation at the simulated handoff."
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
          {process.env.RCC_TEST_DB && (
            <Form a="demoAdmin" label="Enter local demo admin" />
          )}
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
        {["contact", "pickup", "faq", "about"].includes(route) && (
          <Link href="/#pickup-info">Pickup Info</Link>
        )}
        {demo() &&
          route === "contact" &&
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
    <Basket
      preview={preview}
      initialWish={initialWish}
      signedIn={signedIn}
      initialCart={cart}
      products={products.map((p) => ({
        ...p,
        price: price(p),
        photos: p.photos.slice(0, 1),
      }))}
    >
      <div className="banner">
        {previewCatalog()
          ? "Preview catalog · Call to confirm availability and pricing"
          : preview
            ? "Online payments paused · Pickup inquiries welcome"
            : environment() === "live"
              ? "Rocket City Computers · Secure checkout"
              : "Sandbox · Sample inventory and verification orders"}
      </div>
      <header>
        <div className="top">
          <Link className="brand" href="/">
            <img src="/mark.svg" width="43" height="43" alt="" />
            Rocket City<span>Computers</span>
          </Link>
          <SearchBar
            key={action + ":" + query}
            query={query}
            filters={filters}
            action={action}
          />
          {demo() && !exclusive() && (
            <Link href="/account" aria-label="Account">
              <UserRound />
              <span>Account</span>
            </Link>
          )}
          <Counters />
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
      <main>
        {staff && (
          <div className="inventory-links">
            <Link href="/admin/items">Manage inventory</Link>
            <Link href="/admin/items?edit=new">+ Add Item</Link>
          </div>
        )}
        {content()}
      </main>
      <footer>
        <nav>
          {[
            ...Object.keys(pages),
            ...(demo() ? ["Tracking", "Admin"] : []),
          ].map((k) => (
            <Link key={k} href={"/" + slug(k)}>
              {k}
            </Link>
          ))}
        </nav>
      </footer>
    </Basket>
  );
}
