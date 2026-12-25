// Money is in integer cents. Shipping origin is Madison, AL 35758.
export const USE_FLAT_RATE_SHIPPING = false;
export const COLLECT_OUT_OF_STATE_TAX = false;
export const states =
  "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(
    " ",
  );
export type Fulfillment =
  "local_pickup" | "standard_shipping" | "insured_signature_shipping";
export type Item = {
  category: string;
  price: number;
  qty: number;
  actualWeight?: number;
};
export const validZip = (zip: string) => /^\d{5}$/.test(zip) && zip !== "00000";
export function calculateShipping(
  cartItems: Item[],
  fulfillmentMethod: Fulfillment,
  destinationZip: string,
  flat: boolean = USE_FLAT_RATE_SHIPPING,
) {
  if (fulfillmentMethod === "local_pickup")
    return {
      shippingCost: 0,
      fulfillmentMethod,
      tier: "Free Local Pickup",
      billableWeight: 0,
    };
  if (!validZip(destinationZip)) throw Error("Enter a five-digit US ZIP code.");
  let subtotal = 0,
    count = 0,
    weight = 0,
    laptop = false;
  for (const item of cartItems) {
    const portable = /laptop/i.test(item.category);
    laptop ||= portable;
    const bulky = /monitor|desktop|mini pc/i.test(item.category);
    const dimWeight = portable
      ? Math.ceil((16 * 12 * 4) / 139)
      : bulky
        ? 15
        : 0;
    const actualWeight = item.actualWeight ?? (portable || bulky ? 0 : 1.5);
    weight += Math.max(actualWeight, dimWeight) * item.qty;
    count += item.qty;
    subtotal += item.price * item.qty;
  }
  const billableWeight = Math.ceil(weight);
  const [zone, base, extra] = /[32476]/.test(destinationZip[0])
    ? (["Zones 1–4", 1050, 125] as const)
    : destinationZip.startsWith("9")
      ? (["Zones 7–8", 1950, 225] as const)
      : (["Zones 5–6", 1450, 175] as const);
  const fixed = flat && laptop && !/^(967|968|99[5-9])/.test(destinationZip);
  const rate = fixed
    ? 1600 + 800 * (count - 1)
    : base + extra * Math.max(0, billableWeight - 6);
  if (subtotal >= 75000) fulfillmentMethod = "insured_signature_shipping";
  return {
    shippingCost: count
      ? rate + (fulfillmentMethod === "insured_signature_shipping" ? 650 : 0)
      : 0,
    fulfillmentMethod,
    tier: fixed ? "Flat rate" : zone,
    billableWeight,
  };
}
const otherStates: Record<string, number> = {};
export function calculateSalesTax(
  subtotal: number,
  _shippingCost: number,
  fulfillmentMethod: Fulfillment,
  destinationState: string,
  destinationCity: string,
  destinationZip: string,
) {
  const state = destinationState.trim().toUpperCase();
  const high =
    /^(352|361|366)(?!00)\d\d$/.test(destinationZip) ||
    (!validZip(destinationZip) &&
      /^(birmingham|mobile|montgomery)$/i.test(destinationCity.trim()));
  const taxRate =
    fulfillmentMethod === "local_pickup"
      ? 0.09
      : state === "AL"
        ? high
          ? 0.1
          : 0.09
        : COLLECT_OUT_OF_STATE_TAX
          ? (otherStates[state] ?? 0)
          : 0;
  return {
    taxRate,
    taxAmount: Math.round((subtotal * Math.round(taxRate * 10000)) / 10000),
  };
}
export const taxLabel = (rate: number) =>
  rate ? "AL Sales Tax (" + (rate * 100).toFixed(1) + "%)" : "Out-of-State";
export const insuredLabel = "Insurance + signature included ($6.50)";
