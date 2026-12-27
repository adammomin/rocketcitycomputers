import { mysqlEnabled, storeEnabled, type Listing } from "./store.ts";
export const adminCookie = "rccInventory";
export type AdminItem = Listing & {
  stock: number;
  reserved: number;
  revision: number;
  enabled: boolean;
};
export function backend(path: string) {
  if (!storeEnabled()) throw Error("Inventory unavailable");
  const url = new URL(path, process.env.RCC_STORE_URL);
  if (
    url.protocol !== "https:" &&
    !["127.0.0.1", "localhost"].includes(url.hostname)
  )
    throw Error("HTTPS required");
  return url;
}
export async function inventoryRequest(
  token: string,
  form?: FormData,
  session = false,
) {
  if (mysqlEnabled())
    return (await import("./mysql.ts")).inventory(token, form, session);
  return fetch(backend("/api/rcc/inventory" + (session ? "?session=1" : "")), {
    method: form ? "POST" : "GET",
    body: form,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(25000),
    headers: {
      Authorization: token,
      "X-Store-Key": process.env.RCC_STORE_KEY!,
    },
  });
}
export async function isStaff(token?: string) {
  if (!token || !storeEnabled()) return false;
  try {
    return (await inventoryRequest(token, undefined, true)).ok;
  } catch {
    return false;
  }
}
export function inventoryDay(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  return ["year", "month", "day"]
    .map((type) => parts.find((part) => part.type === type)!.value)
    .join("");
}
