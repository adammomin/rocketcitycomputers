import { parse } from "csv-parse/sync";
import { categories } from "./catalog.ts";
import { check, type State } from "./db.ts";
export function preview(text: string, s: State) {
  check(text.length <= 50000);
  const [headers, ...rows] = parse(text, {
    bom: true,
    skip_empty_lines: true,
    trim: true,
  }) as string[][];
  check(
    headers?.join(",") === "name,serial,category,price" &&
      rows.length > 0 &&
      rows.length <= 100,
    "Use CSV template with up to 100 rows",
  );
  const seen = new Set(s.units.map((u) => u.serial.toLowerCase()));
  return rows.map(([name, serial, category, price]) => {
    check(
      name &&
        serial &&
        categories.includes(category) &&
        /^[1-9]\d{0,7}$/.test(price),
      "Invalid CSV row",
    );
    check(!seen.has(serial.toLowerCase()), "Duplicate serial");
    seen.add(serial.toLowerCase());
    return { name, serial, category, price: Number(price) };
  });
}
export function csv(s: State) {
  return [
    ["id", "serial", "name", "category", "price", "stage", "web", "external"],
    ...s.units.map((u) => [
      u.id,
      u.serial,
      u.name,
      u.category,
      u.price,
      u.stage,
      u.qty,
      u.ebay,
    ]),
  ]
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            String(v)
              .replace(/^[\s]*[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
}
