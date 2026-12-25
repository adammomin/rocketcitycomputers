import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import {
  catalog,
  store,
  storeEnabled,
  environment,
  gateway,
  paymentsEnabled,
  ownerOf,
  orderInput,
  quoteOrder,
  type Stored,
} from "./store";
import { approvedPaypal, createPaypal, capturePaypal } from "./paypal";
const fail = (error: string, status = 400) =>
  NextResponse.json({ error }, { status });
const captureInput = z.object({
  internalOrderId: z.string().regex(/^RCC-[A-F0-9]{20}$/),
  paypalOrderId: z.string().regex(/^[A-Z0-9]{5,40}$/),
});
const nonce = (bytes: number) =>
  randomBytes(bytes).toString("hex").toUpperCase();
export async function processOrder(
  req: NextRequest,
  action: "create" | "capture" | "cancel",
) {
  const testPickup =
    process.env.NODE_ENV !== "production" &&
    process.env.RCC_STORE_TEST === "1" &&
    environment() === "sandbox" &&
    paymentsEnabled();
  if (!gateway() && action !== "cancel" && !(testPickup && action === "create"))
    return fail("Checkout is in preview mode.", 503);
  const origin = req.headers.get("origin"),
    env = environment();
  if (
    !storeEnabled() ||
    !["live", "sandbox"].includes(env || "") ||
    !origin ||
    (process.env.RCC_ORIGIN
      ? origin !== process.env.RCC_ORIGIN
      : !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
        new URL(origin).host !== req.headers.get("host")) ||
    !req.headers.get("content-type")?.startsWith("application/json") ||
    Number(req.headers.get("content-length")) > 20000
  )
    return fail("Invalid store request.", 403);
  const cookie = req.cookies.get("rccBuyer")?.value;
  const token = cookie && /^[A-F0-9]{64}$/.test(cookie) ? cookie : nonce(32);
  const identity = { owner: ownerOf(token), environment: env };
  const respond = (data: object, clear = false) => {
    const response = NextResponse.json(data);
    const opts = {
      httpOnly: true,
      sameSite: "lax" as const,
      path: "/",
      secure: origin.startsWith("https:"),
      maxAge: 86400,
    };
    response.cookies.set("rccBuyer", token, opts);
    if (clear) response.cookies.set("cart", "{}", opts);
    return response;
  };
  try {
    const raw = await req.json();
    if (action !== "create") {
      const parsed = captureInput.safeParse(raw);
      if (!parsed.success) return fail("Invalid order identifiers.");
      const { internalOrderId: orderId, paypalOrderId } = parsed.data;
      const keys = { ...identity, orderId, paypalOrderId };
      const saved = await store<Stored>({ ...keys, action: "read" });
      if (saved.paypalOrderId !== paypalOrderId) return fail("Order mismatch.");
      if (action === "cancel") {
        await store({ ...keys, action });
        return respond({ success: true });
      }
      if (!gateway()) return fail("PayPal is unavailable.", 503);
      if (
        saved.paymentStatus === "created" &&
        !(await approvedPaypal(
          orderId,
          paypalOrderId,
          saved.snapshot.bill.total,
        ))
      )
        return fail("PayPal approval required.", 409);
      const locked = await store<Stored>({ ...keys, action: "lock" });
      if (locked.paymentStatus !== "paid") {
        const data = await capturePaypal(
          orderId,
          paypalOrderId,
          locked.snapshot.bill.total,
        );
        const paid = await store<Stored>({ ...keys, action: "paid", data });
        if (
          paid.paymentStatus !== "paid" ||
          paid.transactionId !== data.transactionId
        )
          throw Error();
      }
      return respond({ success: true, orderId }, true);
    }
    const parsed = orderInput.safeParse(raw);
    if (!parsed.success)
      return fail(
        "Check contact and shipping details. Cash requires local pickup.",
      );
    const input = parsed.data,
      cash = input.paymentMethod === "cash_pickup";
    if (!cash && !gateway())
      return fail("Online payments are not configured.", 503);
    const products = await catalog();
    let snapshot;
    try {
      snapshot = quoteOrder(input, products);
    } catch {
      return fail("Inventory or total changed. Review your cart.", 409);
    }
    const orderId = "RCC-" + nonce(10),
      pickupCode = cash ? "RCC-" + nonce(4) : "";
    const keys = { ...identity, orderId };
    const { total, taxAmount, taxRate, shippingCost } = snapshot.bill;
    await store({
      action: "create",
      data: {
        ...keys,
        snapshot,
        subtotal: snapshot.subtotal,
        total,
        taxAmount,
        taxRate,
        shippingCost,
        pickupCode,
        fulfillmentMethod: input.fulfillmentMethod,
        paymentMethod: input.paymentMethod,
        paymentStatus: cash ? "pending_cash_pickup" : "created",
        orderStatus: cash ? "confirmed_awaiting_pickup" : "awaiting_payment",
      },
    });
    if (cash)
      return respond(
        {
          orderId,
          pickupCode,
          redirectUrl: "/checkout/success?orderId=" + orderId,
        },
        true,
      );
    try {
      const paypalOrderId = await createPaypal(orderId, snapshot);
      await store({ ...keys, action: "link", paypalOrderId });
      return respond({ paypalOrderId, internalOrderId: orderId });
    } catch {
      await store({ ...keys, action: "cancel" });
      return fail("Unable to start PayPal. Please try again.", 502);
    }
  } catch {
    return fail(
      action === "capture"
        ? "Payment could not be verified. Retry verification before paying again."
        : "Order unavailable. Check your cart and try again.",
      409,
    );
  }
}
