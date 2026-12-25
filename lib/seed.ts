import { categories, type Photo } from "./catalog.ts";
const views = [
  "Front",
  "Three-quarter view",
  "Top view",
  "Left side",
  "Right side",
  "Detail",
  "Underside",
  "Accessories",
  "Rear",
  "Condition overview",
];
type Sample = [string, number, string, number, string, "A" | "B", number?];
const inventory: Sample[] = [
  [
    "Dell Latitude 5420",
    0,
    "Core i5-1145G7 · 16 GB RAM · 256 GB SSD · 14″ FHD",
    249,
    "latitude",
    "A",
  ],
  [
    "Lenovo ThinkPad T14 Gen 2",
    0,
    "Ryzen 5 PRO 5650U · 16 GB RAM · 512 GB SSD · 14″ FHD",
    299,
    "think",
    "A",
  ],
  [
    "HP EliteDesk 800 G5 Mini",
    1,
    "Core i5-9500T · 16 GB RAM · 256 GB SSD",
    169,
    "mini",
    "B",
  ],
  [
    "Dell UltraSharp U2419H",
    2,
    "24″ class IPS · 1920×1080 · 60 Hz · HDMI / DisplayPort",
    109,
    "monitor",
    "A",
  ],
  [
    "Dell Latitude 5320",
    0,
    "Core i5-1135G7 · 16 GB RAM · 256 GB SSD · 13.3″ FHD",
    219,
    "latitude",
    "B",
  ],
  [
    "Dell WD19S",
    3,
    "USB-C · 130 W adapter · Up to 90 W PD · HDMI / 2× DisplayPort · Dual FHD on supported hosts",
    69,
    "dock",
    "A",
    3,
  ],
  [
    "Lenovo 65W USB-C AC Adapter",
    4,
    "USB-C · 65 W · Power Delivery · 20 V / 3.25 A",
    24,
    "usb",
    "A",
    8,
  ],
  [
    "HP 90W Smart AC Adapter",
    4,
    "4.5 mm barrel · 90 W · 19.5 V · No USB PD",
    19,
    "barrel",
    "B",
    5,
  ],
  [
    "HP EliteBook 845 G8",
    0,
    "Ryzen 3 PRO 5450U · 16 GB RAM · 256 GB SSD · 14″ FHD",
    229,
    "elite",
    "B",
  ],
  [
    "Lenovo ThinkCentre M720q Tiny",
    1,
    "Core i5-8500T · 16 GB RAM · 256 GB SSD",
    149,
    "mini",
    "B",
  ],
  [
    "HP E27 G4",
    2,
    "27″ IPS · 1920×1080 · 60 Hz · HDMI / DisplayPort / VGA",
    129,
    "monitor",
    "B",
  ],
  [
    "Lenovo ThinkPad USB-C Dock Gen 2",
    3,
    "USB-C · 60 W PD · 2× DisplayPort / HDMI · Dual FHD on supported hosts",
    59,
    "dock",
    "B",
    2,
  ],
  [
    "Dell Precision 3560",
    0,
    "Core i7-1185G7 · 32 GB RAM · 512 GB SSD · 15.6″ FHD · NVIDIA T500",
    399,
    "latitude",
    "A",
  ],
  [
    "HP ProBook 450 G8",
    0,
    "Core i5-1135G7 · 16 GB RAM · 512 GB SSD · 15.6″ FHD",
    259,
    "elite",
    "B",
  ],
  [
    "HP ZBook Firefly 14 G8",
    0,
    "Core i7-1165G7 · 32 GB RAM · 512 GB SSD · 14″ FHD",
    369,
    "elite",
    "A",
  ],
  [
    "Lenovo ThinkPad X1 Carbon Gen 9",
    0,
    "Core i7-1165G7 · 16 GB RAM · 512 GB SSD · 14″ 1920×1200",
    379,
    "think",
    "A",
  ],
  [
    "Lenovo ThinkPad L14 Gen 2",
    0,
    "Core i5-1135G7 · 16 GB RAM · 256 GB SSD · 14″ FHD",
    209,
    "think",
    "B",
  ],
  [
    "Dell Latitude 7420",
    0,
    "Core i7-1185G7 · 16 GB RAM · 512 GB SSD · 14″ FHD",
    299,
    "latitude",
    "A",
  ],
  [
    "Dell OptiPlex 7090 Micro",
    1,
    "Core i5-10500T · 16 GB RAM · 512 GB SSD",
    239,
    "mini",
    "A",
  ],
  [
    "Dell OptiPlex 7080 Tower",
    1,
    "Core i7-10700 · 32 GB RAM · 1 TB SSD",
    349,
    "tower",
    "B",
  ],
];
export function seed(): Array<
  Omit<ReturnType<typeof makeUnit>, "cosmetic"> & { cosmetic?: string }
> {
  return inventory.map(makeUnit);
}
function makeUnit(
  [name, c, specs, dollars, folder, cosmetic, qty = 1]: Sample,
  i: number,
) {
  const photos: Photo[] = views.map((view, j) => ({
    url: "/images/products/" + folder + "/" + (j + 1) + ".webp",
    alt:
      name +
      " · " +
      (c === 0 && j === 2
        ? "Keyboard"
        : c === 0 && j === 5
          ? "Display detail"
          : view) +
      " · representative stock image",
    source: "stock",
  }));
  return {
    id:
      "RCC-" +
      categories[c].slice(0, 3).toUpperCase() +
      "-" +
      String(i + 1).padStart(4, "0"),
    name,
    category: categories[c],
    grade: "Refurbished",
    cosmetic: cosmetic as string | undefined,
    specs: specs + (c < 2 ? " · OS and license unverified" : ""),
    price: dollars * 100,
    qty,
    defects:
      cosmetic === "A"
        ? "Minor cosmetic wear"
        : "Visible scuffs and surface wear",
    included: [
      "Laptop and power adapter",
      "PC and power cable or adapter",
      "Monitor, stand and power cable",
      "Dock and power adapter",
      "Power adapter",
    ][c],
    battery: c === 0 ? "Unknown" : "N/A",
    compat: "Unverified. Check the exact model before ordering.",
    photos,
    stage: "listed",
    serial: "SAMPLE-" + i,
    lot: "SAMPLE",
    cost: i === 0 ? 5000 : Math.round(dollars * 40),
    parts: 0,
    labor: 0,
    ebay: 0,
    external: "",
    inspection: "Simulated inspection",
    wipe: c < 2 ? "Simulated wipe" : "N/A",
    safe: true,
    bulk: qty > 1,
    weight: 1,
    history: ["Sample fixture"],
  };
}
