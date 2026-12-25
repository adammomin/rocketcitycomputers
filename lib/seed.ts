import { catalogListings } from "./listings.ts";
export function seed() {
  return catalogListings().map((listing, i) => {
    const { qty, price, category } = listing;
    return {
      ...listing,
      serial: "SAMPLE-" + i,
      lot: "SAMPLE",
      cost: i === 0 ? 5000 : Math.round(price * 0.4),
      parts: 0,
      labor: 0,
      ebay: 0,
      external: "",
      inspection: "Simulated inspection",
      wipe: ["Laptops", "Desktops and mini PCs"].includes(category)
        ? "Simulated wipe"
        : "N/A",
      safe: true,
      bulk: qty > 1,
      weight: 1,
      history: ["Sample fixture"],
    };
  });
}
