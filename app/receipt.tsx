import { insuredLabel, taxLabel } from "../lib/rates";
import Link from "next/link";
import type { Order } from "../lib/db";
import { money, central } from "../lib/catalog";
import { methods } from "../lib/pricing";
import { pickup } from "../lib/pickup";
import PickupDetails from "./pickup-details";
export default function Receipt({ order: o }: { order: Order }) {
  const info = o.purchase!,
    address = info.delivery,
    cash = info.payment === "cash";
  const pending = cash && o.status === "reserved";
  return (
    <section className="receipt">
      <div className="sandbox-note">
        Simulated Sandbox Mode · No real payment or fulfillment
      </div>
      <h1>
        {pending
          ? "Order Reserved – Pay Cash at Pickup"
          : o.status === "cancelled"
            ? "Reservation Cancelled"
            : o.status === "refunded"
              ? "Order Refunded"
              : cash
                ? "Cash Collected"
                : "Payment Confirmed"}
      </h1>
      <h3>Order ID · {o.id}</h3>
      <p>
        {methods[info.payment]}
        {info.transactionId &&
          " · Sandbox transaction ID " + info.transactionId}
      </p>
      {o.method === "Pickup" ? (
        <>
          <h2>Pickup Location</h2>
          <PickupDetails />
          {pending && (
            <>
              <h3>Balance due at pickup {money(o.total)}</h3>
              <p>
                Bring your Order ID. Arrange your appointment before traveling.
                Reservation expires {central(new Date(o.expires).toISOString())}{" "}
                CT.
              </p>
              <a
                target="_blank"
                rel="noreferrer"
                href={
                  "https://www.google.com/maps/search/?api=1&query=" +
                  encodeURIComponent(pickup.address)
                }
              >
                Get Directions ↗
              </a>
            </>
          )}
        </>
      ) : (
        address && (
          <>
            <h2>Delivery Address</h2>
            <address>
              {address.name}
              <br />
              {address.street}
              <br />
              {address.city}, {address.state} {address.zip}
            </address>
            <p>
              {info.fulfillmentMethod === "insured_signature_shipping"
                ? insuredLabel
                : "Standard " + o.method}{" "}
              ·{" "}
              {o.tracking
                ? "Tracking " + o.tracking
                : "Awaiting shipment · Delivery estimate pending carrier confirmation"}
            </p>
          </>
        )
      )}
      <h2>Receipt</h2>
      {o.lines.map((l) => (
        <div className="row" key={l.id}>
          {l.name} · {l.qty} × {money(l.price)} <b>{money(l.price * l.qty)}</b>
        </div>
      ))}
      <div className="row">
        Subtotal <b>{money(o.total + info.discount - o.shipping - info.tax)}</b>
      </div>
      <div className="row">
        Discount {info.coupon}
        <b>−{money(info.discount)}</b>
      </div>
      <div className="row">
        Shipping {info.tier} <b>{money(info.shippingCost ?? o.shipping)}</b>
      </div>
      <div className="row">
        {info.taxRate === undefined ? "Demo tax" : taxLabel(info.taxRate)}{" "}
        <b>{money(info.taxAmount ?? info.tax)}</b>
      </div>
      <div className="row grand">
        Order Total <strong>{money(o.total)}</strong>
      </div>
      {o.refund > 0 && <p>Refunded {money(o.refund)}</p>}
      <Link prefetch={false} href="/shop">
        Continue shopping
      </Link>
    </section>
  );
}
