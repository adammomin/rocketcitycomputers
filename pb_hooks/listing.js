// Keep the public projection separate from inventory-only fields.
module.exports = (p, admin = false) => {
  const id = p.getString("sku");
  const result = {
    id,
    name: p.getString("title"),
    category: p.getString("category"),
    specs: p.getString("description"),
    price: Math.round(p.getFloat("price") * 100),
    qty: p.getInt("stock") - p.getInt("reserved"),
    itemNumber: p.getString("itemNumber"),
    notes: p.getString("notes"),
    originalCents: p.getInt("originalCents"),
    grade: p.getString("itemCondition") || "Refurbished",
    cosmetic: p.getString("cosmetic") || "",
  };
  const photos = JSON.parse(p.getString("gallery") || "null") || [];
  result.photos = photos.map((photo) => ({
    url: photo.file ? "/api/item-photo/" + p.id + "/" + photo.file : photo.url,
    alt: photo.alt,
    source: photo.source,
  }));
  if (admin) {
    result.enabled = p.getBool("enabled");
    result.stock = p.getInt("stock");
    result.reserved = p.getInt("reserved");
    result.revision = p.getInt("revision");
  }
  return result;
};
