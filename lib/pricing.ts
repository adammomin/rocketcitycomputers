import {
  calculateShipping,
  calculateSalesTax,
  type Item,
  type Fulfillment,
} from "./rates.ts";
export type Address = {
  name: string;
  street: string;
  city: string;
  state: string;
  zip: string;
};
export const methods = {
  card: "Credit/Debit Card",
  paypal: "PayPal",
  later: "PayPal Pay Later",
  cash: "Cash on Pickup",
};
export type Payment = keyof typeof methods;
export type Quote = {
  shippingCost: number;
  taxAmount: number;
  taxRate: number;
  fulfillmentMethod: Fulfillment;
  tier: string;
};
export type Purchase = Partial<Quote> & {
  email: string;
  phone: string;
  delivery?: Address;
  billing?: Address;
  payment: Payment;
  transactionId?: string;
  coupon: string;
  discount: number;
  tax: number;
};
export function discountFor(subtotal: number, coupon: string) {
  const discount =
    coupon === "ROCKET10"
      ? Math.round(subtotal / 10)
      : coupon === "MADISON15"
        ? Math.min(1500, subtotal)
        : 0;

  return discount;
}
export function totals(
  items: Item[],
  pickup: boolean,
  coupon: string,
  address?: Pick<Address, "city" | "zip" | "state">,
) {
  const subtotal = items.reduce((sum, p) => sum + p.qty * p.price, 0);
  const discount = discountFor(subtotal, coupon);
  const shipping = calculateShipping(
    items,
    pickup ? "local_pickup" : "standard_shipping",
    address?.zip ?? "",
  );
  const tax = calculateSalesTax(
    subtotal - discount,
    shipping.shippingCost,
    shipping.fulfillmentMethod,
    address?.state ?? "",
    address?.city ?? "",
    address?.zip ?? "",
  );
  return {
    ...shipping,
    ...tax,
    discount,
    total: subtotal - discount + shipping.shippingCost + tax.taxAmount,
  };
}
