"use client";
import { useRef, useState } from "react";
import {
  PayPalScriptProvider,
  PayPalButtons,
  PayPalCardFieldsProvider,
  PayPalCardFieldsForm,
  usePayPalCardFields,
  usePayPalScriptReducer,
} from "@paypal/react-paypal-js";
import { money } from "../lib/catalog";
type Keys = { paypalOrderId: string; internalOrderId: string };
export async function orderRequest(action: string, body: object) {
  const r = await fetch("/api/orders/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Payment unavailable.");
  return data;
}
function CardSubmit({ total, failed }: { total: number; failed: () => void }) {
  const { cardFieldsForm } = usePayPalCardFields();
  const [busy, setBusy] = useState(false);
  return (
    <button
      className="btn primary"
      type="button"
      disabled={busy || !cardFieldsForm}
      onClick={async () => {
        if (
          !cardFieldsForm ||
          !(
            document.getElementById("purchase") as HTMLFormElement
          ).reportValidity()
        )
          return;
        setBusy(true);
        try {
          await cardFieldsForm.submit();
        } catch {
          failed();
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "Processing…" : "Pay " + money(total) + " Now"}
    </button>
  );
}
type Props = { card: boolean; total: number; payload: () => object };
function Controls({ card, total, payload }: Props) {
  const [{ isPending, isRejected }] = usePayPalScriptReducer();
  const keys = useRef<Keys | null>(null);
  const [message, alert] = useState(""),
    [retry, setRetry] = useState(false),
    [busy, wait] = useState(false);
  if (isPending)
    return (
      <p role="status" className="pay-loading">
        Loading secure payment…
      </p>
    );
  if (isRejected)
    return <p role="alert">PayPal could not load. Refresh to retry.</p>;
  const createOrder = async () => {
    alert("");
    wait(true);
    try {
      const result = await orderRequest("create", payload());
      keys.current = result;
      return result.paypalOrderId as string;
    } catch (e) {
      alert((e as Error).message);
      throw e;
    } finally {
      wait(false);
    }
  };
  const approve = async ({ orderID }: { orderID: string }) => {
    if (!keys.current || orderID !== keys.current.paypalOrderId) {
      alert("Payment reference mismatch.");
      return;
    }
    wait(true);
    setRetry(true);
    try {
      const result = await orderRequest("capture", keys.current);
      location.replace("/checkout/success?orderId=" + result.orderId);
    } catch {
      alert(
        "Payment status uncertain. Retry verification without paying again.",
      );
    } finally {
      wait(false);
    }
  };
  const cancel = (msg: string) => {
    if (keys.current) void orderRequest("cancel", keys.current).catch(() => {});
    keys.current = null;
    alert((old) => old || msg);
  };
  const failed = () =>
    cancel(
      "Payment declined or unavailable. Check the details or select another method.",
    );
  const props = { createOrder, onApprove: approve, onError: failed };
  return (
    <section>
      {card && (
        <p className="card-unavailable">
          If secure card fields are unavailable, choose PayPal or local cash
          pickup.
        </p>
      )}
      {busy && (
        <p role="status" className="pay-loading">
          Processing payment…
        </p>
      )}
      {message && <p role="alert">{message}</p>}
      {retry ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void approve({ orderID: keys.current!.paypalOrderId })}
        >
          Retry verification
        </button>
      ) : card ? (
        <PayPalCardFieldsProvider {...props}>
          <PayPalCardFieldsForm />
          <CardSubmit total={total} failed={failed} />
        </PayPalCardFieldsProvider>
      ) : (
        (["paypal", "paylater"] as const).map((source) => (
          <PayPalButtons
            key={source}
            {...props}
            fundingSource={source}
            onCancel={() =>
              cancel("PayPal closed. Your order has not been submitted.")
            }
          />
        ))
      )}
    </section>
  );
}
export default function PayControls(props: Props) {
  return (
    <PayPalScriptProvider
      options={{
        clientId: process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID!,
        components: "buttons,card-fields",
        enableFunding: "paylater",
        currency: "USD",
        intent: "capture",
      }}
    >
      <Controls {...props} />
    </PayPalScriptProvider>
  );
}
