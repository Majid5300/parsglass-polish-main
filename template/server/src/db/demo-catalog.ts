/**
 * Demo catalog used by `npm run db:seed`.
 *
 * Intentionally generic accessories so the template reads as a reusable
 * storefront rather than a single niche. Replace this file (or set
 * SEED_DEMO_DATA=false) when standing up a real store.
 *
 * Prices are in Toman.
 */

export type DemoVariant = {
  name: string;
  priceDelta?: number;
  stock?: number;
  attributes?: Record<string, string>;
};

export type DemoProduct = {
  name: string;
  brand: string;
  price: number;
  compareAtPrice?: number;
  costPrice?: number;
  stock?: number;
  minOrder?: number;
  featured?: boolean;
  description: string;
  attributes?: Record<string, string>;
  variants?: DemoVariant[];
};

export type DemoCategory = {
  slug: string;
  name: string;
  description: string;
  /** Hue used by the generated SVG placeholder art, so each aisle reads distinctly. */
  hue: number;
  products: DemoProduct[];
};

export const DEMO_CATEGORIES: DemoCategory[] = [
  {
    slug: "audio",
    name: "Audio",
    description: "Earbuds, headphones and portable speakers.",
    hue: 258,
    products: [
      {
        name: "Aero Wireless Earbuds",
        brand: "Northwave",
        price: 890000,
        compareAtPrice: 1150000,
        costPrice: 620000,
        stock: 84,
        featured: true,
        description:
          "Compact true-wireless earbuds with active noise cancellation and a 28-hour combined battery life. USB-C charging case, IPX4 splash resistance.",
        attributes: { Bluetooth: "5.3", Battery: "28h total", Water_resistance: "IPX4" },
        variants: [
          { name: "Midnight", stock: 40, attributes: { Color: "Black" } },
          { name: "Ivory", stock: 28, attributes: { Color: "White" } },
          { name: "Sage", priceDelta: 40000, stock: 16, attributes: { Color: "Green" } },
        ],
      },
      {
        name: "Aero Pro ANC Headphones",
        brand: "Northwave",
        price: 2340000,
        costPrice: 1700000,
        stock: 31,
        featured: true,
        description:
          "Over-ear headphones with hybrid noise cancellation, 40mm drivers and multipoint pairing across two devices.",
        attributes: { Driver: "40mm", Battery: "45h", Weight: "255g" },
        variants: [
          { name: "Graphite", stock: 20 },
          { name: "Sand", stock: 11 },
        ],
      },
      {
        name: "Pebble Bluetooth Speaker",
        brand: "Kata",
        price: 620000,
        compareAtPrice: 740000,
        costPrice: 430000,
        stock: 120,
        description:
          "Palm-sized speaker with a passive radiator for a fuller low end than its size suggests. 12-hour playback, IP67.",
        attributes: { Output: "10W", Battery: "12h", Rating: "IP67" },
      },
      {
        name: "Studio Wired Earphones",
        brand: "Kata",
        price: 185000,
        costPrice: 110000,
        stock: 240,
        minOrder: 5,
        description:
          "3.5mm in-ear monitors with an inline mic and a braided cable. Sold in packs of five for resale.",
        attributes: { Connector: "3.5mm", Cable: "1.2m braided" },
      },
      {
        name: "Loop Over-Ear Headphones",
        brand: "Vantage",
        price: 1290000,
        costPrice: 900000,
        stock: 46,
        description:
          "Lightweight closed-back headphones tuned for long sessions, with memory-foam ear cushions and a detachable cable.",
        attributes: { Impedance: "32Ω", Cable: "Detachable 1.5m" },
      },
      {
        name: "Clip Sport Earbuds",
        brand: "Vantage",
        price: 540000,
        costPrice: 370000,
        stock: 95,
        description:
          "Ear-hook design that stays put through a workout. Sweat resistant, with a low-latency gaming mode.",
        attributes: { Water_resistance: "IPX5", Battery: "9h" },
      },
    ],
  },
  {
    slug: "charging",
    name: "Charging",
    description: "Wall chargers, car chargers and wireless pads.",
    hue: 200,
    products: [
      {
        name: "Volt 65W GaN Charger",
        brand: "Volt",
        price: 780000,
        compareAtPrice: 950000,
        costPrice: 540000,
        stock: 150,
        featured: true,
        description:
          "Three-port GaN charger that runs a laptop and two phones at once. Foldable pins, travel-friendly footprint.",
        attributes: { Output: "65W", Ports: "2× USB-C, 1× USB-A", Tech: "GaN III" },
        variants: [
          { name: "White", stock: 90 },
          { name: "Black", stock: 60 },
        ],
      },
      {
        name: "Volt 20W Compact Charger",
        brand: "Volt",
        price: 240000,
        costPrice: 150000,
        stock: 320,
        minOrder: 10,
        description:
          "Single-port USB-C PD charger for phones and earbuds. Wholesale minimum of ten units.",
        attributes: { Output: "20W", Ports: "1× USB-C" },
      },
      {
        name: "Halo Wireless Charging Pad",
        brand: "Halo",
        price: 460000,
        costPrice: 300000,
        stock: 78,
        description:
          "15W Qi2 pad with a magnetic alignment ring and a non-slip silicone face. Case-friendly up to 4mm.",
        attributes: { Output: "15W", Standard: "Qi2" },
      },
      {
        name: "Halo 3-in-1 Charging Stand",
        brand: "Halo",
        price: 1480000,
        compareAtPrice: 1690000,
        costPrice: 1050000,
        stock: 34,
        featured: true,
        description:
          "Folds flat for travel and charges a phone, watch and earbuds simultaneously from one adapter.",
        attributes: { Devices: "3", Standard: "Qi2 + watch puck" },
      },
      {
        name: "Drive Dual Car Charger",
        brand: "Volt",
        price: 195000,
        costPrice: 120000,
        stock: 260,
        minOrder: 10,
        description:
          "Metal-bodied 12V charger with one PD-C and one QC-A port, plus an ambient ring light.",
        attributes: { Output: "38W combined", Ports: "1× USB-C, 1× USB-A" },
      },
      {
        name: "Desk Charging Dock",
        brand: "Kata",
        price: 890000,
        costPrice: 610000,
        stock: 42,
        description:
          "Weighted aluminium dock with an integrated 30W supply and a cable channel that keeps the desk clear.",
        attributes: { Output: "30W", Material: "Aluminium" },
      },
    ],
  },
  {
    slug: "protection",
    name: "Cases & Protection",
    description: "Cases, screen protection and camera guards.",
    hue: 152,
    products: [
      {
        name: "Shield Clear Case",
        brand: "Shield",
        price: 165000,
        costPrice: 85000,
        stock: 480,
        minOrder: 10,
        featured: true,
        description:
          "Anti-yellowing TPU shell with raised camera and screen lips. Ships in bulk packs for retail.",
        attributes: { Material: "TPU + PC", Drop_rating: "1.8m" },
        variants: [
          { name: "Clear", stock: 300 },
          { name: "Frosted", priceDelta: 15000, stock: 180 },
        ],
      },
      {
        name: "Shield Rugged Armor Case",
        brand: "Shield",
        price: 385000,
        compareAtPrice: 450000,
        costPrice: 240000,
        stock: 140,
        description:
          "Dual-layer case with a shock-absorbing inner liner and a textured grip band. Military drop-test rated.",
        attributes: { Material: "TPU + PC", Drop_rating: "3m" },
      },
      {
        name: "Tempered Glass Protector",
        brand: "Clarity",
        price: 95000,
        costPrice: 42000,
        stock: 900,
        minOrder: 20,
        featured: true,
        description:
          "9H tempered glass with an oleophobic coating and an alignment tray in every box. Wholesale packs of twenty.",
        attributes: { Hardness: "9H", Thickness: "0.33mm" },
        variants: [
          { name: "Clear", stock: 600 },
          { name: "Privacy", priceDelta: 45000, stock: 200 },
          { name: "Matte", priceDelta: 25000, stock: 100 },
        ],
      },
      {
        name: "Camera Lens Guard",
        brand: "Clarity",
        price: 78000,
        costPrice: 33000,
        stock: 640,
        minOrder: 20,
        description:
          "Individually cut sapphire-coated rings that protect the camera housing without vignetting the flash.",
        attributes: { Coating: "Sapphire", Pack: "2 sets" },
      },
      {
        name: "Folio Wallet Case",
        brand: "Vantage",
        price: 420000,
        costPrice: 270000,
        stock: 88,
        description:
          "Vegan leather folio with three card slots and a magnetic closure that doubles as a landscape stand.",
        attributes: { Material: "Vegan leather", Card_slots: "3" },
      },
      {
        name: "Grip Ring Holder",
        brand: "Kata",
        price: 68000,
        costPrice: 28000,
        stock: 520,
        minOrder: 20,
        description:
          "Low-profile adhesive ring with a 360° swivel and a fold-flat kickstand position.",
        attributes: { Rotation: "360°", Height: "4mm" },
      },
    ],
  },
  {
    slug: "cables",
    name: "Cables & Adapters",
    description: "Charge and data cables, hubs and adapters.",
    hue: 38,
    products: [
      {
        name: "Braid USB-C to USB-C Cable",
        brand: "Volt",
        price: 145000,
        costPrice: 72000,
        stock: 700,
        minOrder: 10,
        featured: true,
        description:
          "100W nylon-braided cable with an e-marker chip, rated for 25,000 bend cycles.",
        attributes: { Power: "100W", Data: "480Mbps" },
        variants: [
          { name: "1m", stock: 400 },
          { name: "2m", priceDelta: 40000, stock: 220 },
          { name: "3m", priceDelta: 85000, stock: 80 },
        ],
      },
      {
        name: "Braid USB-C to Lightning Cable",
        brand: "Volt",
        price: 210000,
        costPrice: 130000,
        stock: 380,
        minOrder: 10,
        description: "MFi-style 20W fast-charge cable with reinforced strain relief at both ends.",
        attributes: { Power: "20W", Length: "1m" },
      },
      {
        name: "Port 7-in-1 USB-C Hub",
        brand: "Vantage",
        price: 1650000,
        compareAtPrice: 1890000,
        costPrice: 1180000,
        stock: 52,
        featured: true,
        description:
          "Aluminium hub with 4K60 HDMI, gigabit ethernet, SD/microSD, two USB-A ports and 100W pass-through.",
        attributes: { HDMI: "4K60", Ethernet: "1Gbps", Passthrough: "100W" },
      },
      {
        name: "Port USB-C to HDMI Adapter",
        brand: "Vantage",
        price: 480000,
        costPrice: 310000,
        stock: 120,
        description: "Single-cable 4K60 adapter for presentations, with a short flexible tail.",
        attributes: { Resolution: "4K60", Length: "15cm" },
      },
      {
        name: "Coil Retractable Car Cable",
        brand: "Kata",
        price: 125000,
        costPrice: 60000,
        stock: 300,
        minOrder: 10,
        description: "Coiled USB-C cable that extends to 1.2m and springs back out of the way.",
        attributes: { Extended: "1.2m", Power: "60W" },
      },
      {
        name: "Micro-USB Legacy Cable",
        brand: "Kata",
        price: 62000,
        costPrice: 24000,
        stock: 850,
        minOrder: 20,
        description:
          "Bulk-pack micro-USB cable for older handsets and accessories. Packs of twenty.",
        attributes: { Power: "10W", Length: "1m" },
      },
    ],
  },
  {
    slug: "power",
    name: "Power Banks",
    description: "Portable batteries from pocket-size to laptop-class.",
    hue: 12,
    products: [
      {
        name: "Reserve 10K Power Bank",
        brand: "Volt",
        price: 690000,
        compareAtPrice: 820000,
        costPrice: 470000,
        stock: 165,
        featured: true,
        description:
          "10,000mAh battery with 22.5W output and a display that shows the actual remaining percentage.",
        attributes: { Capacity: "10000mAh", Output: "22.5W", Display: "LED %" },
      },
      {
        name: "Reserve 20K Power Bank",
        brand: "Volt",
        price: 1240000,
        costPrice: 860000,
        stock: 92,
        description:
          "20,000mAh with 65W USB-C PD — enough to bring a 13-inch laptop back from empty.",
        attributes: { Capacity: "20000mAh", Output: "65W" },
      },
      {
        name: "Slim MagSafe Power Bank",
        brand: "Halo",
        price: 980000,
        costPrice: 660000,
        stock: 74,
        featured: true,
        description:
          "5,000mAh magnetic pack that snaps to the back of a phone and charges while you keep using it.",
        attributes: { Capacity: "5000mAh", Standard: "Qi2 magnetic" },
      },
      {
        name: "Pocket 5K Power Bank",
        brand: "Kata",
        price: 380000,
        costPrice: 240000,
        stock: 210,
        minOrder: 5,
        description:
          "Lipstick-sized 5,000mAh backup with a built-in USB-C connector — no cable needed.",
        attributes: { Capacity: "5000mAh", Connector: "Built-in USB-C" },
      },
      {
        name: "Solar Trail Power Bank",
        brand: "Northwave",
        price: 1450000,
        costPrice: 990000,
        stock: 38,
        description:
          "Rugged 26,800mAh pack with a solar top-up panel, IP66 shell and a dual-mode camp light.",
        attributes: { Capacity: "26800mAh", Rating: "IP66" },
      },
    ],
  },
  {
    slug: "wearables",
    name: "Wearables",
    description: "Watch bands, trackers and smart-watch accessories.",
    hue: 320,
    products: [
      {
        name: "Woven Sport Band",
        brand: "Loom",
        price: 285000,
        costPrice: 160000,
        stock: 260,
        minOrder: 5,
        featured: true,
        description:
          "Recycled-yarn watch band with a hidden magnetic clasp. Stretches on, no buckle to fasten.",
        attributes: { Material: "Recycled nylon", Fit: "130–200mm" },
        variants: [
          { name: "Slate", stock: 100 },
          { name: "Clay", stock: 80 },
          { name: "Olive", stock: 80 },
        ],
      },
      {
        name: "Milanese Steel Band",
        brand: "Loom",
        price: 640000,
        compareAtPrice: 740000,
        costPrice: 420000,
        stock: 96,
        description:
          "Stainless mesh band with an infinitely adjustable magnetic closure and a brushed finish.",
        attributes: { Material: "Stainless steel", Closure: "Magnetic" },
      },
      {
        name: "Silicone Everyday Band",
        brand: "Loom",
        price: 145000,
        costPrice: 68000,
        stock: 540,
        minOrder: 10,
        description:
          "Soft fluoroelastomer band that survives the gym and the shower. Bulk packs of ten.",
        attributes: { Material: "Fluoroelastomer" },
      },
      {
        name: "Trace Fitness Tracker",
        brand: "Northwave",
        price: 1980000,
        costPrice: 1420000,
        stock: 44,
        featured: true,
        description:
          "Slim tracker with continuous heart-rate, SpO2 and sleep staging, and a genuine ten-day battery.",
        attributes: { Battery: "10 days", Sensors: "HR, SpO2, accelerometer" },
      },
      {
        name: "Watch Charging Puck",
        brand: "Halo",
        price: 320000,
        costPrice: 190000,
        stock: 130,
        description:
          "Spare magnetic charging puck with a 1.5m braided USB-C tail for the bag or office.",
        attributes: { Length: "1.5m", Connector: "USB-C" },
      },
      {
        name: "Screen Guard for Smartwatch",
        brand: "Clarity",
        price: 88000,
        costPrice: 36000,
        stock: 410,
        minOrder: 20,
        description:
          "Curved-edge film that conforms to a domed watch face without lifting at the corners.",
        attributes: { Type: "TPU film", Pack: "3 pieces" },
      },
    ],
  },
];
