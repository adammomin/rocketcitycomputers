import type { Quote } from "./pricing.ts";
export function orderRates(orderId: string, quote: Quote, total: number) {
  const { shippingCost, taxAmount, taxRate, fulfillmentMethod } = quote;
  return {
    orderId,
    shippingCost,
    taxAmount,
    taxRate,
    fulfillmentMethod,
    total,
  };
}
// Optional local demo mirror. Keep credentials and customer data off the client.
export async function mirrorRates(
  record: ReturnType<typeof orderRates>,
  url = process.env.POCKETBASE_URL,
  token = process.env.POCKETBASE_TOKEN,
) {
  if (!url && !token) return;
  if (!url || !token) throw Error("Incomplete PocketBase configuration");
  const endpoint = new URL("/api/collections/orders/records", url);
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(endpoint.hostname) ||
    !["http:", "https:"].includes(endpoint.protocol)
  )
    throw Error("Use a local PocketBase instance");
  const response = await fetch(endpoint, {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json", Authorization: token },
    body: JSON.stringify(record),
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw Error("PocketBase order sync failed");
}
