"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
  type ReactNode,
} from "react";
import { Heart, X, ShoppingCart } from "lucide-react";
import { money, type Product } from "../lib/catalog";
import { ProductImage } from "./product-image";
export type Cart = Record<string, number>;
export async function send(payload: object) {
  const response = await fetch("/api/basket", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response
    .json()
    .catch(() => ({ error: "Unable to reach the store. Please retry." }));
  if (!response.ok) throw Error(data.error || "Please retry.");
  return data;
}
type Store = {
  preview: boolean;
  cart: Cart;
  saved: string[];
  items: Product[];
  subtotal: number;
  busy: boolean;
  change: (id: string, n: number, add?: boolean) => void;
  toggle: (id: string) => void;
};
const Context = createContext<Store | null>(null);
export const useBasket = () => useContext(Context)!;
export function Basket({
  preview,
  products,
  initialCart,
  initialWish,
  signedIn,
  children,
}: {
  preview: boolean;
  products: Product[];
  initialCart: Cart;
  initialWish: string[];
  signedIn: boolean;
  children: ReactNode;
}) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [cart, setCart] = useState(initialCart),
    [saved, setSaved] = useState(initialWish);
  const [toast, notice] = useState(""),
    [error, warn] = useState(""),
    [busy, working] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const items = products.filter((p) => cart[p.id]);
  const subtotal = items.reduce((sum, p) => sum + p.price * cart[p.id], 0);
  const key = "rcc.guest.wishlist";
  useEffect(() => {
    let ids: string[] = [];
    try {
      const local = JSON.parse(localStorage.getItem(key) || "[]");
      if (Array.isArray(local))
        ids = local.filter((id) => products.some((p) => p.id === id));
      if (signedIn) {
        localStorage.removeItem(key);
        return;
      }
      const merged = [...new Set([...initialWish, ...ids])];
      localStorage.setItem(key, JSON.stringify(merged));
      if (merged.length > initialWish.length) {
        setSaved(merged);
        void send({ action: "wish", ids: merged }).catch(() =>
          warn("Wishlist sync unavailable."),
        );
      }
    } catch {}
  }, [initialWish, products, signedIn]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => notice(""), 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  async function toggle(id: string) {
    working(true);
    warn("");
    const remove = saved.includes(id);
    try {
      const result = await send({
        action: "wish",
        ids: remove ? saved.filter((k) => k !== id) : [...saved, id],
      });
      setSaved(result.saved);
      if (!signedIn)
        try {
          localStorage.setItem(key, JSON.stringify(result.saved));
        } catch {}
      notice(remove ? "Removed from wishlist" : "Added to wishlist");
    } catch (e) {
      warn((e as Error).message);
    } finally {
      working(false);
    }
  }
  async function change(id: string, n: number, add = false) {
    working(true);
    warn("");
    notice("");
    try {
      const result = await send({
        action: add ? "add" : "set",
        id,
        quantity: n,
      });
      setCart(result.cart);
      if (add) drawer.current?.showModal();
      if (!Object.keys(result.cart).length) drawer.current?.close();
    } catch (e) {
      warn((e as Error).message);
    } finally {
      working(false);
    }
  }
  return (
    <Context.Provider
      value={{
        preview,
        cart,
        saved,
        items,
        subtotal,
        busy: busy || !ready,
        change,
        toggle,
      }}
    >
      {children}
      {(toast || error) && (
        <div role="status" className="shop-toast">
          {error || toast}{" "}
          {toast && (
            <Link prefetch={false} href="/wishlist">
              View wishlist
            </Link>
          )}
          <button
            aria-label="Dismiss"
            onClick={() => {
              warn("");
              notice("");
            }}
          >
            <X size={18} />
          </button>
        </div>
      )}
      <dialog className="drawer" ref={drawer} aria-label="Added to Cart">
        <div className="row">
          <h2>Added to Cart</h2>
          <button
            aria-label="Close cart"
            onClick={() => drawer.current?.close()}
          >
            <X />
          </button>
        </div>
        <CartLines />
        {error && <p role="alert">{error}</p>}
        <div className="row">
          <h3>Cart subtotal</h3>
          <strong>{money(subtotal)}</strong>
        </div>
        <Actions />
        <button className="continue" onClick={() => drawer.current?.close()}>
          Continue shopping
        </button>
      </dialog>
    </Context.Provider>
  );
}
export function Counters() {
  const { cart, saved } = useBasket();
  return (
    <>
      <Link prefetch={false} href="/wishlist" aria-label="Wishlist">
        <Heart />
        <span>Wishlist</span>
        <b>{saved.length}</b>
      </Link>
      <Link prefetch={false} href="/cart" aria-label="Cart">
        <ShoppingCart />
        <span>Cart</span>
        <b>{Object.values(cart).reduce((a, b) => a + b, 0)}</b>
      </Link>
    </>
  );
}
function Qty({
  max,
  value,
  onChange,
  label,
}: {
  max: number;
  value: number;
  onChange: (n: number) => void;
  label: string;
}) {
  const { busy } = useBasket();
  return (
    <label>
      Qty
      <select
        aria-label={label}
        disabled={busy || !max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {Array.from({ length: Math.min(20, max) }, (_, i) => (
          <option key={i}>{i + 1}</option>
        ))}
      </select>
    </label>
  );
}
export function Buy({ p, compact = false }: { p: Product; compact?: boolean }) {
  const { cart, saved, toggle, change, busy } = useBasket();
  const [n, select] = useState(1);
  const selected = saved.includes(p.id);
  const remaining = Math.max(0, Math.min(20, p.qty) - (cart[p.id] || 0));
  const quantity = Math.min(n, remaining);
  const label = selected ? "Remove from wishlist" : "Add to Wishlist";
  return (
    <div className={"buy " + (compact ? "compact" : "")}>
      {!compact && (
        <Qty
          label="Product quantity"
          max={remaining}
          value={quantity}
          onChange={select}
        />
      )}
      <button
        className="btn outlineBtn item-heart"
        title={selected ? "Remove from Favorites" : "Add to Favorites"}
        disabled={busy}
        aria-pressed={selected}
        aria-label={label}
        onClick={() => toggle(p.id)}
      >
        <Heart size={18} fill={selected ? "currentColor" : "none"} />
        {!compact && label}
      </button>
      {compact && (
        <Link className="btn outlineBtn preview-link" href={"/product/" + p.id}>
          Preview
        </Link>
      )}
      <button
        className="btn primary"
        disabled={busy || !quantity}
        onClick={() => change(p.id, quantity, true)}
      >
        {remaining ? "Add to Cart" : cart[p.id] ? "In cart" : "Unavailable"}
      </button>
    </div>
  );
}
export function SavedCard({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  return useBasket().saved.includes(id) ? children : null;
}
export function EmptyWish() {
  return useBasket().saved.length ? null : (
    <p>
      Your wishlist is empty.{" "}
      <Link prefetch={false} href="/shop">
        Browse products
      </Link>
    </p>
  );
}
export function CartLines({ readOnly = false }: { readOnly?: boolean }) {
  const { items, cart, change, busy } = useBasket();
  return (
    <>
      {items.map((p) => (
        <div className="line-item" key={p.id}>
          {p.photos.length > 0 && <ProductImage photo={p.photos[0]} />}
          <div>
            <b>{p.name}</b>
            <p>{p.specs.split(" · ").slice(0, 3).join(" · ")}</p>
            {money(p.price)} {readOnly ? " × " + cart[p.id] : "each"}
            {!readOnly && (
              <button
                disabled={busy}
                className="remove"
                onClick={() => change(p.id, 0)}
              >
                Remove
              </button>
            )}
          </div>
          {readOnly ? (
            <b>{money(p.price * cart[p.id])}</b>
          ) : (
            <Qty
              label={"Quantity for " + p.name}
              max={p.qty}
              value={cart[p.id]}
              onChange={(n) => change(p.id, n)}
            />
          )}
        </div>
      ))}
      {Object.keys(cart)
        .filter((id) => !items.some((p) => p.id === id))
        .map((id) => (
          <p key={id}>
            Item unavailable{" "}
            <button onClick={() => change(id, 0)}>Remove</button>
          </p>
        ))}
    </>
  );
}
function Actions() {
  const { preview } = useBasket();
  const router = useRouter();
  const { busy } = useBasket();
  return (
    <div className="checkout-actions">
      <button
        disabled={busy}
        className="btn primary"
        onClick={() => router.push("/checkout")}
      >
        Proceed to Checkout
      </button>
      {!preview && (
        <button
          disabled={busy}
          className="btn paypal"
          onClick={() => router.push("/checkout?method=paypal")}
        >
          PayPal / PayPal Pay Later
        </button>
      )}
      <button
        disabled={busy}
        className="btn outlineBtn"
        onClick={() => router.push("/checkout?fulfillment=pickup&method=cash")}
      >
        {preview ? "Local Pickup inquiry" : "Cash on Pickup"}
      </button>
    </div>
  );
}
export function CartPage() {
  const { items, cart, subtotal } = useBasket();
  return (
    <section className="cart-page">
      <h1>Your cart</h1>
      {Object.keys(cart).length ? (
        <>
          <CartLines />
          <h2>Subtotal {money(subtotal)}</h2>
          {items.length === Object.keys(cart).length && <Actions />}
        </>
      ) : (
        <Link prefetch={false} href="/shop">
          Your cart is empty. Browse inventory
        </Link>
      )}
    </section>
  );
}
