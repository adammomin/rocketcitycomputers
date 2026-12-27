import { initial, type State } from "./db";
import { catalog, exclusive, storeEnabled, testSku } from "./store";
export async function loadCatalog(s: State) {
  if (!storeEnabled()) return s;
  const listings = await catalog();
  const templates = initial().units;
  const units = listings.map((p) => {
    const base =
      templates.find((u) => u.id === p.id) ??
      templates.find((u) => u.category === p.category) ??
      templates[0];
    return {
      ...base,
      ...p,
      serial: p.id,
      grade: p.grade || "Refurbished",
      cosmetic: p.cosmetic || undefined,
      photos: p.photos?.length
        ? p.photos
        : p.id !== testSku
          ? []
          : base.photos.map((photo) => ({
              ...photo,
              alt: p.name + " · representative image",
            })),
      included:
        p.id === testSku ? "Payment verification unit" : "See listing notes",
      battery: "Unknown",
      compat: "See listing notes",
      defects: "See listing notes",
      cost: 0,
    };
  });
  if (exclusive()) s.units = units;
  else s.units.push(...units.filter((p) => p.id === testSku));
  return s;
}
