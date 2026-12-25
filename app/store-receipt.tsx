import { notFound } from "next/navigation";
import { environment, ownerOf, store, type Stored } from "../lib/store";
import { money } from "../lib/catalog";
import { taxLabel } from "../lib/rates";
import PickupDetails from "./pickup-details";
import Link from "next/link";
export default async function StoreReceipt({
  orderId,
  token,
}: {
  orderId: string;
  token?: string;
}) {
  if (!token || !/^RCC-[A-F0-9]{20}$/.test(orderId)) notFound();
  const order = await store<Stored>({
    action: "read",
    environment: environment(),
    owner: ownerOf(token),
    orderId,
  }).catch(() => null);
  if (!order || !["paid", "pending_cash_pickup"].includes(order.paymentStatus))
    notFound();
  const { customer, lines, subtotal, bill, pickup } = order.snapshot,
    a = customer.shippingAddress;
  const cash = order.paymentStatus === "pending_cash_pickup";
  return (
    <main>
      <section className="receipt">
        <p>
          {process.env.NEXT_PUBLIC_STORE_DBA_NAME} (
          {process.env.NEXT_PUBLIC_STORE_LEGAL_NAME})
        </p>
        {environment() === "sandbox" && (
          <p className="sandbox-note">Sandbox order · No real charge</p>
        )}
        <h1>
          {cash ? "Order Reserved – Pay Cash at Pickup" : "Payment Confirmed"}
        </h1>
        <h2>Order {orderId}</h2>
        <p>
          {customer.name} · {customer.email} · {customer.phone}
        </p>
        {cash ? (
          <>
            <h2>Pickup Code · {order.pickupCode}</h2>
            <strong>Amount Due at Pickup: {money(bill.total)} Cash</strong>
            <p>Bring your order ID and pickup code.</p>
          </>
        ) : (
          <p>
            {order.paymentSource.toUpperCase()} · Transaction ID{" "}
            {order.transactionId}
          </p>
        )}
        {pickup ? (
          <>
            <PickupDetails />
            <a href="https://www.google.com/maps/search/?api=1&query=8470+Hwy+72+W+Madison+AL+35758">
              Get Directions
            </a>
          </>
        ) : (
          a && (
            <address>
              {a.street}, {a.city}, {a.state} {a.zip} · Awaiting shipment
            </address>
          )
        )}
        <h2>Receipt</h2>
        {lines.map((l) => (
          <p key={l.id}>
            {l.name} · {l.qty} × {money(l.price)}
          </p>
        ))}
        {Object.entries({
          Subtotal: subtotal,
          Discount: -bill.discount,
          Shipping: bill.shippingCost,
          [taxLabel(bill.taxRate)]: bill.taxAmount,
          "Order Total": bill.total,
        }).map(([label, v]) => (
          <div className="row" key={label}>
            {label}
            <strong>{money(v)}</strong>
          </div>
        ))}
        <Link href="/">Continue shopping</Link>
      </section>
    </main>
  );
}
