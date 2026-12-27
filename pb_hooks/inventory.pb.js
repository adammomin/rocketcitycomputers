routerAdd(
  "GET",
  "/api/rcc/inventory",
  (e) => {
    const key = $os.getenv("RCC_STORE_KEY");
    if (
      !key ||
      e.request.header.get("X-Store-Key") !== key ||
      !e.auth.getBool("active")
    )
      return e.json(403, {});
    if (e.request.url.query().get("session") === "1")
      return e.json(200, { ok: true });
    const project = require(__hooks + "/listing.js");
    return e.json(
      200,
      $app
        .findRecordsByFilter("products", "id != ''", "-itemNumber", 0, 0)
        .map((p) => project(p, true)),
    );
  },
  $apis.requireAuth("inventory_admins"),
);

routerAdd(
  "POST",
  "/api/rcc/inventory",
  (e) => {
    const key = $os.getenv("RCC_STORE_KEY");
    if (
      !key ||
      e.request.header.get("X-Store-Key") !== key ||
      !e.auth.getBool("active")
    )
      return e.json(403, {});
    const data = JSON.parse(e.request.formValue("payload"));
    if (
      !/^\d{6}$/.test(data.day) ||
      !data.photos.length ||
      data.photos.length > 10
    )
      throw new BadRequestError();
    const project = require(__hooks + "/listing.js");
    let result;
    $app.runInTransaction((app) => {
      const p = data.id
        ? app.findFirstRecordByData("products", "sku", data.id)
        : new Record(app.findCollectionByNameOrId("products"));
      if (
        data.id &&
        (p.getInt("revision") !== data.revision ||
          p.getInt("stock") !== data.previousStock)
      )
        throw new BadRequestError("Item changed");
      if (p.getInt("reserved") > data.stock)
        throw new BadRequestError("Reserved stock");
      if (!p.getString("itemNumber")) {
        const day = data.day;
        const counter =
          app.findRecordsByFilter("item_days", "day={:day}", "", 1, 0, {
            day,
          })[0] || new Record(app.findCollectionByNameOrId("item_days"));
        const n = counter.getInt("lastNumber") + 1;
        if (n > 999) throw new BadRequestError("Daily limit");
        counter.set("day", day);
        counter.set("lastNumber", n);
        app.save(counter);
        const number = day + ("00" + n).slice(-3);
        p.set("itemNumber", number);
        if (!data.id) p.set("sku", "RCC-ITEM-" + number);
      }
      const existing = p.getStringSlice("images");
      const files = [];
      const gallery = data.photos.map((photo, i) => {
        const entry = { alt: photo.alt, source: photo.source };
        if (photo.upload) {
          const file = e.findUploadedFiles("photo" + i)[0];
          if (!file) throw new BadRequestError();
          files.push(file);
          entry.file = file.name;
        } else if (photo.url.startsWith("/api/item-photo/")) {
          const name = photo.url.split("/").pop();
          if (
            !existing.includes(name) ||
            photo.url !== "/api/item-photo/" + p.id + "/" + name
          )
            throw new BadRequestError();
          files.push(name);
          entry.file = name;
        } else entry.url = photo.url;
        return entry;
      });
      p.set("images", files);
      p.set("gallery", gallery);
      p.set("revision", p.getInt("revision") + 1);
      p.set("title", data.name);
      p.set("description", data.specs);
      p.set("itemCondition", data.grade);
      p.set("price", data.price / 100);
      for (const field of [
        "category",
        "cosmetic",
        "stock",
        "originalCents",
        "notes",
        "enabled",
      ])
        p.set(field, data[field]);
      app.save(p);
      result = project(p, true);
    });
    return e.json(200, result);
  },
  $apis.requireAuth("inventory_admins"),
  $apis.bodyLimit(42000000),
);
