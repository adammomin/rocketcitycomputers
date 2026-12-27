migrate((app) => {
  const products = app.findCollectionByNameOrId("products");
  for (const name of ["itemNumber", "itemCondition", "cosmetic", "notes"])
    products.fields.add(
      new TextField({ name, max: name === "notes" ? 5000 : 40 }),
    );
  for (const name of ["originalCents", "revision"])
    products.fields.add(new NumberField({ name, onlyInt: true, min: 0 }));
  products.fields.add(
    new FileField({
      name: "images",
      maxSelect: 10,
      maxSize: 4000000,
      mimeTypes: ["image/webp"],
    }),
  );
  products.fields.add(new JSONField({ name: "gallery", maxSize: 32000 }));
  products.addIndex("idx_rcc_number", true, "itemNumber", "itemNumber != ''");
  app.save(products);
  app.save(
    new Collection({
      name: "item_days",
      type: "base",
      fields: [
        { name: "day", type: "text", required: true },
        { name: "lastNumber", type: "number", onlyInt: true, min: 1, max: 999 },
      ],
      indexes: ["CREATE UNIQUE INDEX idx_rcc_day ON item_days (day)"],
    }),
  );
  const staff = new Collection({
    name: "inventory_admins",
    type: "auth",
    fields: [{ name: "active", type: "bool" }],
    authRule: "active = true",
  });
  staff.authToken.duration = 3600;
  app.save(staff);
});
