import type { Product } from "./catalog.ts";

type SearchProduct = Pick<
  Product,
  "name" | "category" | "specs" | "price" | "qty"
> & {
  brand?: string;
  model?: string;
  description?: string;
  compat?: string;
};
const ignored = new Set(
  "for with the a an any products items available and".split(" "),
);
const singular = new Map(
  [
    "laptop",
    "monitor",
    "desktop",
    "charger",
    "dock",
    "adapter",
    "computer",
  ].map((word) => [word + "s", word]),
);
const amount = String.raw`(?:\$\s*)?(\d+(?:,\d{3})*(?:\.\d{1,2})?)(?![\w.]|,\d)`;
const range = new RegExp(
  String.raw`\bbetween\s+${amount}\s+and\s+${amount}`,
  "gi",
);
const bound = new RegExp(
  String.raw`(\bunder\b|\bbelow\b|\bless\s+than\b|<=|\bover\b|\babove\b)\s*${amount}`,
  "gi",
);
const orLess = new RegExp(String.raw`\$\s*${amount}\s+or\s+less\b`, "gi");
const cents = (s: string) => Math.round(Number(s.replaceAll(",", "")) * 100);
export function parseSearch(query: string) {
  let min: number | undefined, max: number | undefined;
  const lower = (s: string) => {
    min = Math.max(min ?? 0, cents(s));
  };
  const upper = (s: string) => {
    max = Math.min(max ?? Infinity, cents(s));
  };
  const text = query
    .toLowerCase()
    .replace(range, (_, a, b) => {
      lower(a);
      upper(b);
      return " ";
    })
    .replace(bound, (_, op, n) => {
      if (op === "above" || op === "over") lower(n);
      else upper(n);
      return " ";
    })
    .replace(orLess, (_, n) => {
      upper(n);
      return " ";
    });
  const words: string[] = text.match(/[a-z0-9]+(?:[.+-][a-z0-9]+)*/g) ?? [];
  const available = words.includes("available");
  const keywords = words
    .filter((w) => !ignored.has(w))
    .map((w) => singular.get(w) ?? w);
  return { keywords, min, max, available };
}
export function identity(p: SearchProduct) {
  const [first, ...rest] = p.name.trim().split(/\s+/);
  return { brand: p.brand || first, model: p.model || rest.join(" ") };
}
export function matchesSearch(
  p: SearchProduct,
  search: ReturnType<typeof parseSearch>,
  price = p.price,
) {
  if (
    (search.available && p.qty <= 0) ||
    (search.min !== undefined && price < search.min) ||
    (search.max !== undefined && price > search.max)
  )
    return false;
  const text = [
    p.name,
    p.category,
    p.brand,
    p.model,
    p.specs,
    p.description,
    p.compat,
  ]
    .join(" ")
    .toLowerCase();
  return search.keywords.every((word) => text.includes(word));
}
