import {
  signedEvent,
  sandboxEnabled,
  confirmedPayment,
} from "../../../../lib/providers";
import { transaction, reconcile } from "../../../../lib/db";
export async function POST(req: Request) {
  if (!sandboxEnabled()) return new Response(null, { status: 503 });
  let event;
  try {
    event = signedEvent(
      await req.text(),
      req.headers.get("stripe-signature") || "",
    );
  } catch {
    return new Response(null, { status: 400 });
  }
  if (
    ![
      "checkout.session.completed",
      "checkout.session.expired",
      "checkout.session.async_payment_succeeded",
      "checkout.session.async_payment_failed",
    ].includes(event.type)
  )
    return new Response(null, { status: 204 });
  const obj = event.data.object;
  if (obj.object !== "checkout.session")
    return new Response(null, { status: 400 });
  try {
    const current = await confirmedPayment(obj.id);
    transaction((s) => reconcile(s, obj.id, event.id, current));
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
