export const categories = [
  "Laptops",
  "Desktops and mini PCs",
  "Monitors",
  "Docking stations",
  "Chargers and adapters",
  "Accessories",
  "Clearance",
];
export const slug = (s: string) => s.toLowerCase().replaceAll(" ", "-");
export const money = (n: number) => "$" + (n / 100).toFixed(2);
export const grades = ["Used", "Refurbished", "Parts only"];
export const tests = [
  "Screen",
  "Ports",
  "Keyboard",
  "Battery",
  "Charging",
  "Wi-Fi",
];
export const central = (date: string) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date));
export type Photo = { url: string; alt: string; source?: "stock" | "actual" };
export function photoStatus(photos: Photo[]) {
  const n = photos.filter((p) => p.source === "actual").length;
  return !photos.length
    ? "No photos"
    : n === photos.length
      ? "Actual Unit Photos"
      : n
        ? "Mixed Photos"
        : "Stock Photos";
}
export type Product = {
  sample?: boolean;
  itemNumber?: string;
  originalCents?: number;
  notes?: string;
  id: string;
  name: string;
  category: string;
  grade: string;
  specs: string;
  price: number;
  qty: number;
  defects: string;
  included: string;
  compat: string;
  battery: string;
  cosmetic?: string;
  photos: Photo[];
  stage: string;
};
