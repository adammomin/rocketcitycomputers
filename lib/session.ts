import { check, type State } from "./db.ts";
export function session(s: State, key: string) {
  const user = s.sessions[key];
  return user?.expires > Date.now() ? user : undefined;
}
export function own(s: State, id: string, owner: string) {
  const o = s.orders.find((x) => x.id === id && x.owner === owner);
  check(o && owner, "Order unavailable");
  return o;
}
export function bag(raw?: string): Record<string, number> {
  try {
    return Object.fromEntries(
      Object.entries(JSON.parse(raw || "{}")).filter(
        ([k, v]) =>
          /^RCC-[A-Z]+-\d+$/.test(k) &&
          typeof v === "number" &&
          Number.isInteger(v) &&
          v > 0 &&
          v <= 99,
      ),
    ) as Record<string, number>;
  } catch {
    return {};
  }
}
