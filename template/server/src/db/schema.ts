/**
 * Generic storefront catalog schema.
 *
 * Deliberately niche-agnostic: there is no "device model" or "glass type"
 * concept here. Anything store-specific goes into the `attributes` jsonb
 * column on products/variants, so a second store (wholesale mobile
 * accessories, for example) can add `{ compatibleModels: [...] }` without a
 * migration.
 */
import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uuid,
  serial,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/** Shipping address snapshotted onto an order at checkout time. */
export type AddressSnapshot = {
  recipient: string;
  phone: string;
  province: string;
  city: string;
  postalCode: string;
  line1: string;
};

/** Free-form key/value bag rendered as a spec table on the product page. */
export type AttributeBag = Record<string, string | number | boolean | string[]>;

// ---------- Users ----------
// Phone is the identifier (matches Iranian e-commerce norms). `passwordHash`
// is nullable so a future OTP-only signup path needs no migration.
export const users = pgTable("users", {
  phone: text("phone").primaryKey(),
  name: text("name").default("").notNull(),
  email: text("email"),
  passwordHash: text("password_hash"),
  role: text("role").default("user").notNull(), // 'admin' | 'user'
  blocked: boolean("blocked").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------- OTP codes ----------
// Not wired into a login flow yet — present so phone-OTP auth can be added
// later without touching migrations. See server/src/lib/sms.ts for the seam.
export const otpCodes = pgTable(
  "otp_codes",
  {
    id: serial("id").primaryKey(),
    phone: text("phone").notNull(),
    code: text("code").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ phoneIdx: index("otp_codes_phone_idx").on(t.phone) }),
);

// ---------- Addresses ----------
export const addresses = pgTable(
  "addresses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userPhone: text("user_phone")
      .notNull()
      .references(() => users.phone, { onDelete: "cascade" }),
    label: text("label").default("").notNull(),
    recipient: text("recipient").default("").notNull(),
    phone: text("phone").default("").notNull(),
    province: text("province").default("").notNull(),
    city: text("city").default("").notNull(),
    postalCode: text("postal_code").default("").notNull(),
    line1: text("line1").default("").notNull(),
    isDefault: boolean("is_default").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ userIdx: index("addresses_user_idx").on(t.userPhone) }),
);

// ---------- Categories ----------
// Self-referencing parent so a two-level menu works without extra tables.
export const categories = pgTable(
  "categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description").default("").notNull(),
    parentId: uuid("parent_id"),
    imageUrl: text("image_url"),
    sortIndex: integer("sort_index").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ slugIdx: uniqueIndex("categories_slug_idx").on(t.slug) }),
);

// ---------- Products ----------
// Money is stored as an integer in the currency's smallest practical unit
// (Toman here) — never a float. `compareAtPrice` drives the struck-through
// "was" price; `costPrice` is admin-only and never leaves the admin API.
export const products = pgTable(
  "products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description").default("").notNull(),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    brand: text("brand").default("").notNull(),
    sku: text("sku").default("").notNull(),
    price: integer("price").default(0).notNull(),
    compareAtPrice: integer("compare_at_price"),
    costPrice: integer("cost_price").default(0).notNull(),
    stock: integer("stock").default(0).notNull(),
    minOrder: integer("min_order").default(1).notNull(),
    images: jsonb("images").$type<string[]>().default([]).notNull(),
    attributes: jsonb("attributes").$type<AttributeBag>().default({}).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    isFeatured: boolean("is_featured").default(false).notNull(),
    sortIndex: integer("sort_index").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    slugIdx: uniqueIndex("products_slug_idx").on(t.slug),
    categoryIdx: index("products_category_idx").on(t.categoryId),
  }),
);

// ---------- Product variants ----------
// `priceDelta` is added to the parent product price, so a bulk price change
// on the product does not have to be replicated across every variant row.
export const productVariants = pgTable(
  "product_variants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sku: text("sku").default("").notNull(),
    priceDelta: integer("price_delta").default(0).notNull(),
    stock: integer("stock").default(0).notNull(),
    attributes: jsonb("attributes").$type<AttributeBag>().default({}).notNull(),
    sortIndex: integer("sort_index").default(0).notNull(),
  },
  (t) => ({ productIdx: index("product_variants_product_idx").on(t.productId) }),
);

// ---------- Orders ----------
export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderNumber: text("order_number").notNull(),
    userPhone: text("user_phone").notNull(),
    status: text("status").default("pending").notNull(), // pending|paid|processing|shipped|delivered|cancelled
    paymentStatus: text("payment_status").default("unpaid").notNull(), // unpaid|paid|refunded
    paymentRef: text("payment_ref"),
    subtotal: integer("subtotal").default(0).notNull(),
    discountTotal: integer("discount_total").default(0).notNull(),
    shippingTotal: integer("shipping_total").default(0).notNull(),
    grandTotal: integer("grand_total").default(0).notNull(),
    // Snapshot, not a FK: editing or deleting an address must never mutate
    // where a past order was actually shipped.
    shippingAddress: jsonb("shipping_address").$type<AddressSnapshot | null>(),
    note: text("note").default("").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    numberIdx: uniqueIndex("orders_number_idx").on(t.orderNumber),
    userIdx: index("orders_user_idx").on(t.userPhone),
  }),
);

// ---------- Order items ----------
// Product/variant FKs are `set null` and the display fields are snapshotted,
// so deleting a product leaves order history intact and still readable.
export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
    variantId: uuid("variant_id").references(() => productVariants.id, { onDelete: "set null" }),
    productName: text("product_name").default("").notNull(),
    variantName: text("variant_name").default("").notNull(),
    sku: text("sku").default("").notNull(),
    imageUrl: text("image_url"),
    unitPrice: integer("unit_price").default(0).notNull(),
    quantity: integer("quantity").default(1).notNull(),
    lineTotal: integer("line_total").default(0).notNull(),
  },
  (t) => ({ orderIdx: index("order_items_order_idx").on(t.orderId) }),
);

// ---------- Uploads ----------
export const uploads = pgTable("uploads", {
  id: uuid("id").defaultRandom().primaryKey(),
  url: text("url").notNull(),
  storagePath: text("storage_path").notNull(),
  name: text("name"),
  mime: text("mime"),
  size: integer("size"),
  width: integer("width"),
  height: integer("height"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------- Settings (single row, id = 1) ----------
export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  data: jsonb("data").$type<Record<string, unknown>>().default({}).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
