import {
  Client,
  Environment,
  OrdersController,
  CheckoutPaymentIntent,
  OrderApplicationContextShippingPreference as Shipping,
  type Order as PaypalOrder,
} from "@paypal/paypal-server-sdk";
import { environment, gateway, type Snapshot } from "./store.ts";
const usd = (cents: number) => ({
  currencyCode: "USD",
  value: (cents / 100).toFixed(2),
});
function controller() {
  if (!gateway()) throw Error("PayPal unavailable");
  return new OrdersController(
    new Client({
      environment:
        environment() === "live" ? Environment.Production : Environment.Sandbox,
      clientCredentialsAuthCredentials: {
        oAuthClientId: process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID!,
        oAuthClientSecret: process.env.PAYPAL_CLIENT_SECRET!,
      },
    }),
  );
}
export function paypalBody(id: string, s: Snapshot) {
  const a = s.pickup ? undefined : s.customer.shippingAddress;
  return {
    intent: CheckoutPaymentIntent.Capture,
    applicationContext: {
      shippingPreference: a ? Shipping.SetProvidedAddress : Shipping.NoShipping,
    },
    purchaseUnits: [
      {
        referenceId: id,
        invoiceId: id,
        softDescriptor: "ROCKET CITY COMPUTERS",
        shipping: a
          ? {
              name: { fullName: s.customer.name },
              address: {
                addressLine1: a.street,
                adminArea2: a.city,
                adminArea1: a.state,
                postalCode: a.zip,
                countryCode: "US",
              },
            }
          : undefined,
        amount: {
          ...usd(s.bill.total),
          breakdown: {
            itemTotal: usd(s.subtotal),
            shipping: usd(s.bill.shippingCost),
            taxTotal: usd(s.bill.taxAmount),
            discount: usd(s.bill.discount),
          },
        },
      },
    ],
  };
}
export async function createPaypal(id: string, s: Snapshot) {
  const { result } = await controller().createOrder({
    paypalRequestId: "create-" + id,
    body: paypalBody(id, s),
  });
  if (!result.id) throw Error("Missing PayPal ID");
  return result.id;
}
export function verifyCapture(
  result: PaypalOrder,
  id: string,
  external: string,
  total: number,
) {
  const unit = result.purchaseUnits?.[0],
    capture = unit?.payments?.captures?.[0];
  if (
    result.id !== external ||
    result.status !== "COMPLETED" ||
    result.purchaseUnits?.length !== 1 ||
    unit?.referenceId !== id ||
    unit.payments?.captures?.length !== 1 ||
    !capture?.id ||
    capture.status !== "COMPLETED" ||
    capture.amount?.currencyCode !== "USD" ||
    capture.amount.value !== usd(total).value
  )
    throw Error("Unverified payment");
  return {
    transactionId: capture.id,
    capturedAmount: total,
    payerEmail:
      result.payer?.emailAddress ??
      result.paymentSource?.paypal?.emailAddress ??
      "",
    paymentSource: result.paymentSource?.card?.brand?.toLowerCase() ?? "paypal",
  };
}
export async function capturePaypal(
  id: string,
  external: string,
  total: number,
) {
  const api = controller();
  const request = {
    id: external,
    paypalRequestId: "capture-" + id,
    prefer: "return=representation",
  };
  const { result } = await api
    .captureOrder(request)
    .catch(() => api.getOrder({ id: external }));
  return verifyCapture(result, id, external, total);
}

export async function approvedPaypal(
  id: string,
  external: string,
  total: number,
) {
  const { result } = await controller().getOrder({ id: external });
  const unit = result.purchaseUnits?.[0];
  return (
    result.id === external &&
    result.status === "APPROVED" &&
    result.purchaseUnits?.length === 1 &&
    unit?.referenceId === id &&
    unit.amount?.currencyCode === "USD" &&
    unit.amount.value === usd(total).value
  );
}
