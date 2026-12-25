"use client";
import PayControls, { orderRequest } from "./pay-controls";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { MapPin, Truck, LockKeyhole } from "lucide-react";
import { CartLines, send, useBasket } from "./basket";
import { money, central } from "../lib/catalog";
import { validZip, states, taxLabel, insuredLabel } from "../lib/rates";
import { methods, discountFor, totals, type Payment } from "../lib/pricing";
import { pickup as storePickup } from "../lib/pickup";
import PickupDetails from "./pickup-details";
function AddressFields({
  prefix,
  estimate = false,
}: {
  prefix: string;
  estimate?: boolean;
}) {
  return (
    <fieldset className="address-fields">
      <legend>
        {estimate
          ? "Shipping estimate"
          : prefix === "delivery"
            ? "Shipping Address"
            : "Billing Address"}
      </legend>
      {["name", "street", "city", "state", "zip"].map((k, i) =>
        (estimate && i < 2) || (prefix === "delivery" && i === 0) ? null : (
          <label key={k}>
            {["Full Name", "Street Address", "City", "State", "ZIP"][i]}
            {i === 3 ? (
              <select required name={prefix + k} defaultValue="">
                <option value="">State</option>
                {states.map((st) => (
                  <option key={st}>{st}</option>
                ))}
              </select>
            ) : (
              <input
                required
                name={prefix + k}
                inputMode={i === 4 ? "numeric" : undefined}
                maxLength={i === 4 ? 5 : 120}

                pattern={i === 4 ? "[0-9]{5}" : undefined}
              />
            )}
          </label>
        ),
      )}
    </fieldset>
  );
}
export default function Checkout({
  connected,
  online,
  live,
  method,
  fulfillment,
}: {
  connected: boolean;
  online: boolean;
  live: boolean;
  method?: string;
  fulfillment?: string;
}) {
  const { preview, subtotal, items, cart, busy: initializing } = useBasket();
  const [pickup, setPickup] = useState(
    fulfillment === "pickup" ||
      fulfillment === "local_pickup" ||
      (!fulfillment && method === "cash"),
  );
  const [payment, setPayment] = useState<Payment>(
    method === "cash" && pickup
      ? "cash"
      : method === "paypal"
        ? "paypal"
        : method === "later" && !connected
          ? "later"
          : "card",
  );
  const [same, setSame] = useState(true),
    [code, input] = useState(""),
    [coupon, apply] = useState(""),
    [message, feedback] = useState("");
  const [hold, setHold] = useState<{ id: string; expires: number }>(),
    [error, warn] = useState(""),
    [busy, setBusy] = useState(false);
  const started = useRef(false);
  useEffect(() => {
    if (preview || connected || !items.length || started.current) return;
    started.current = true;
    send({ action: "hold" })
      .then(setHold)
      .catch((e) => warn(e.message));
  }, [preview, connected, items.length]);

  const [destination, setDestination] = useState({
    state: "",
    city: "",
    zip: "",
  });
  const [settled, setSettled] = useState("");
  const { zip, state } = destination;
  useEffect(() => {
    const timer = setTimeout(() => setSettled(zip), 250);
    return () => clearTimeout(timer);
  }, [zip]);
  const waiting = !pickup && zip !== settled;
  const ready =
    pickup ||
    (!waiting && validZip(zip) && states.includes(state.trim().toUpperCase()));
  const bill = ready
    ? totals(
        items.map((p) => ({ ...p, qty: cart[p.id] })),
        pickup,
        coupon,
        destination,
      )
    : null;

  const notice = preview && (
    <p role="status" className="sandbox-note">
      Online checkout is currently in preview mode while we finalize payment
      setup. Contact us or select Local Pickup inquiry to reserve an item.
    </p>
  );
  if (initializing) return <p role="status">Preparing checkout…</p>;
  if (!items.length)
    return (
      <>
        {notice}
        <p>
          Your cart is empty.{" "}
          <Link prefetch={false} href="/shop">
            Browse inventory
          </Link>
        </p>
      </>
    );

  const verification = !!cart["RCC-TEST-001"];
  const payload = () => {
    const form = document.getElementById("purchase") as HTMLFormElement;
    if (!form.reportValidity() || !bill)
      throw Error("Please complete the contact and address fields.");
    const f = new FormData(form);
    const address = (prefix: string) =>
      Object.fromEntries(
        ["street", "city", "state", "zip", "name"].map((k) => [
          k,
          f.get(prefix + k),
        ]),
      );
    return {
      cartItems: items.map((p) => ({ id: p.id, qty: cart[p.id] })),
      paymentMethod:
        payment === "cash"
          ? "cash_pickup"
          : payment === "card"
            ? "card"
            : "paypal",
      fulfillmentMethod: pickup ? "local_pickup" : "shipping",
      customerInfo: {
        name: f.get("name"),
        phone: f.get("phone"),
        email: f.get("email"),
        shippingAddress: pickup ? undefined : address("delivery"),
        billingAddress: pickup || same ? undefined : address("billing"),
      },
      coupon,
      total: bill.total,
    };
  };
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (preview || busy || !bill) return;
    if (connected) {
      if (!pickup || payment !== "cash") return;
      setBusy(true);
      warn("");
      try {
        const result = await orderRequest("create", payload());
        location.replace(result.redirectUrl);
      } catch (e) {
        warn((e as Error).message);
        setBusy(false);
      }
      return;
    }
    if (!hold) return;
    setBusy(true);
    warn("");
    const f = new FormData(e.currentTarget);
    const address = (prefix: string) =>
      Object.fromEntries(
        ["name", "street", "city", "state", "zip"].map((k) => [
          k,
          k === "name" && prefix === "delivery"
            ? f.get("name")
            : f.get(prefix + k),
        ]),
      );
    try {
      const result = await send({
        action: "complete",
        id: hold.id,
        email: f.get("email"),
        phone: f.get("phone"),
        delivery: pickup ? undefined : address("delivery"),
        billing: pickup || same ? undefined : address("billing"),
        same,
        payment,
        coupon,
        shippingCost: bill.shippingCost,
        taxAmount: bill.taxAmount,
        taxRate: bill.taxRate,
        fulfillmentMethod: bill.fulfillmentMethod,
        total: bill.total,
      });
      location.replace("/checkout/success/" + result.id);
    } catch (e) {
      warn((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <>
      <div className="row">
        <h1>Checkout</h1>
        <Link prefetch={false} href="/cart">
          Edit cart
        </Link>
      </div>
      {preview ? (
        notice
      ) : (
        <p className="sandbox-note">
          <LockKeyhole size={17} />{" "}
          {live
            ? "Live checkout · Real payments"
            : connected
              ? "PayPal Sandbox · Use fictional details"
              : "Simulated Sandbox Mode · Use fictional details. No real charges."}
        </p>
      )}
      <div className="checkout-grid">
        <div>
          <form id="purchase" className="checkout-form" onSubmit={submit}>
            {!preview && (
              <section>
                <h2>Customer Contact</h2>
                <label>
                  Full Name
                  <input required name="name" autoComplete="name" />
                </label>
                <div className="contact-fields">
                  <label>
                    Email address
                    <input type="email" name="email" required />
                  </label>
                  <label>
                    Phone number
                    <input
                      type="tel"
                      name="phone"
                      placeholder="US phone number"
                      required
                    />
                  </label>
                </div>
              </section>
            )}
            <section>
              <h2>Fulfillment</h2>
              <div className="choices">
                {[false, true].map((local) => (
                  <button
                    type="button"
                    key={String(local)}
                    aria-pressed={local === pickup}
                    onClick={() => {
                      if (local)
                        setDestination({ state: "", city: "", zip: "" });
                      if (!local && payment === "cash") setPayment("card");
                      setPickup(local);
                      warn("");
                    }}
                  >
                    {local ? <MapPin /> : <Truck />}
                    {local
                      ? preview
                        ? "Local Pickup inquiry"
                        : "Local Pickup (Madison, AL)"
                      : "Ship to Address"}
                  </button>
                ))}
              </div>
              {pickup ? (
                <>
                  <PickupDetails />
                  {preview ? (
                    <p>
                      Call with the product name or SKU. Your reservation is
                      confirmed only after you speak with us.
                    </p>
                  ) : (
                    <p>
                      {process.env.NEXT_PUBLIC_PICKUP_LOCATION} · Bring your
                      order ID for pickup by appointment.
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p>
                    Ships via USPS Ground Advantage / UPS Ground (Lithium-ion
                    battery ground-compliant).
                  </p>
                  <div
                    onChange={(e) => {
                      const el = e.target as HTMLInputElement;
                      const key = el.name.slice(8);
                      const value = el.value;
                      if (["state", "city", "zip"].includes(key))
                        setDestination((prev) => ({ ...prev, [key]: value }));
                    }}
                  >
                    <AddressFields prefix="delivery" estimate={preview} />
                  </div>
                  {!preview && (
                    <>
                      <label>
                        <input
                          type="checkbox"
                          checked={same}
                          onChange={(e) => setSame(e.target.checked)}
                        />{" "}
                        Billing address same as shipping
                      </label>
                      {!same && <AddressFields prefix="billing" />}
                    </>
                  )}
                </>
              )}
            </section>
            {!preview && (
              <section>
                <h2>Payment</h2>
                {(["card", "paypal", "later", "cash"] as const)
                  .filter(
                    (m) =>
                      (pickup || m !== "cash") && (!connected || m !== "later"),
                  )
                  .map((m) => (
                    <label className="payment-option" key={m}>
                      <input
                        type="radio"
                        name="payment"
                        checked={m === payment}
                        onChange={() => setPayment(m)}
                      />{" "}
                      {connected && m === "card"
                        ? "Credit or Debit Card · Visa, Mastercard, Amex, Discover"
                        : connected && m === "paypal"
                          ? "PayPal / Pay Later"
                          : methods[m]}
                    </label>
                  ))}
                {payment === "cash" && (
                  <p>
                    Pay exact cash at pickup in Madison, AL. Your order is
                    reserved immediately.
                  </p>
                )}
                {connected && !online && payment !== "cash" && (
                  <p role="status">
                    Online payments require PayPal credentials. Local cash
                    pickup is available.
                  </p>
                )}
              </section>
            )}
          </form>
          {!preview && connected && online && payment !== "cash" && bill && (
            <PayControls
              key={payment + pickup + bill.total + coupon}
              card={payment === "card"}
              payload={payload}
              total={bill.total}
            />
          )}
        </div>
        <aside>
          <h2>Order Summary</h2>
          <CartLines readOnly />
          {!verification && (
            <>
              <form
                className="promo"
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = code.trim().toUpperCase();
                  const valid = ["ROCKET10", "MADISON15"].includes(v);
                  apply(valid ? v : "");
                  feedback(
                    valid
                      ? v + " applied"
                      : v
                        ? "Invalid code"
                        : "Discount removed",
                  );
                }}
              >
                <label>
                  Coupon / Promo Code
                  <input
                    value={code}
                    onChange={(e) => input(e.target.value)}
                    placeholder="Enter code"
                  />
                </label>
                <button className="btn outlineBtn">Apply</button>
              </form>
              <div role="status">{message}</div>
              <p>Try ROCKET10 or MADISON15</p>
            </>
          )}
          <div className="row">
            Subtotal <b>{money(subtotal)}</b>
          </div>
          <div className="row">
            Coupon discount <b>−{money(discountFor(subtotal, coupon))}</b>
          </div>
          <div aria-live="polite" aria-atomic="true">
            <div className="row">
              Estimated Shipping <b>{bill ? money(bill.shippingCost) : "—"}</b>
            </div>
            {bill ? (
              <>
                <span className="rate-tier">
                  {bill.tier}
                  {!pickup && " · " + bill.billableWeight + " lb"}
                </span>
                {bill.fulfillmentMethod === "insured_signature_shipping" && (
                  <p>{insuredLabel}</p>
                )}
              </>
            ) : (
              <p>
                {waiting
                  ? "Recalculating…"
                  : !validZip(zip)
                    ? "Enter a five-digit US ZIP code."
                    : "Enter a valid two-letter state."}
              </p>
            )}
            <div className="row">
              Estimated Tax <b>{bill ? money(bill.taxAmount) : "—"}</b>
            </div>
            {bill && <small>{taxLabel(bill.taxRate)}</small>}
            <div className="row grand">
              Order Total <strong>{bill ? money(bill.total) : "—"}</strong>
            </div>
          </div>
          {hold && (
            <p>
              Inventory held until{" "}
              {central(new Date(hold.expires).toISOString())} CT.
            </p>
          )}
          {error && (
            <p role="alert">
              {error}{" "}
              <Link prefetch={false} href="/cart">
                Review cart
              </Link>
            </p>
          )}
          {preview ? (
            <a className="btn primary" href={storePickup.tel}>
              {pickup ? "Local Pickup inquiry" : "Contact us"} ·{" "}
              {storePickup.phone}
            </a>
          ) : (
            (!connected || payment === "cash") && (
              <button
                className="btn primary"
                form="purchase"
                disabled={busy || (!connected && !hold) || !bill}
              >
                {busy
                  ? "Processing…"
                  : payment === "cash"
                    ? "Place Pickup Order (Pay Cash)"
                    : "Simulate Payment" +
                      (bill ? " · " + money(bill.total) : "")}
              </button>
            )
          )}
        </aside>
      </div>
    </>
  );
}
