import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uuid,
  primaryKey,
  serial,
} from "drizzle-orm/pg-core";

// ---------- Users ----------
export const users = pgTable("users", {
  phone: text("phone").primaryKey(),
  name: text("name").default("").notNull(),
  family: text("family").default("").notNull(),
  address: text("address").default("").notNull(),
  passwordHash: text("password_hash"), // null for OTP-only users
  role: text("role").default("user").notNull(), // 'admin' | 'user'
  blocked: boolean("blocked").default(false).notNull(),
  joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------- OTP codes (for phone verification) ----------
export const otpCodes = pgTable("otp_codes", {
  id: serial("id").primaryKey(),
  phone: text("phone").notNull(),
  code: text("code").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------- Uploads ----------
export const uploads = pgTable("uploads", {
  id: uuid("id").defaultRandom().primaryKey(),
  url: text("url").notNull(),
  name: text("name"),
  size: integer("size"),
  mime: text("mime"),
  folder: text("folder"),
  storagePath: text("storage_path").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------- Models (glass / lens database) ----------
export const models = pgTable("models", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  brand: text("brand").default("").notNull(),
  category: text("category").notNull(), // 'iphone' | 'samsung_xiaomi' | 'curved'
  kind: text("kind").default("glass").notNull(), // 'glass' | 'lens'
  similar: jsonb("similar").$type<string[]>().default([]).notNull(),
  sortIndex: integer("sort_index").default(0).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------- Product groups ----------
export const productGroups = pgTable("product_groups", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  sortIndex: integer("sort_index").default(0).notNull(),
});

// ---------- Products ----------
export const products = pgTable("products", {
  id: uuid("id").defaultRandom().primaryKey(),
  group: text("group").notNull(),
  name: text("name").notNull(),
  purchasePrice: integer("purchase_price").default(0).notNull(),
  salePrice: integer("sale_price").default(0).notNull(),
  description: text("description").default("").notNull(),
  displayImage: text("display_image"),
  images: jsonb("images").$type<string[]>().default([]).notNull(),
  minOrder: integer("min_order").default(1).notNull(),
  displayOn: boolean("display_on").default(true).notNull(),
  sortIndex: integer("sort_index").default(0).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// product <-> model (inventory per model)
export const productModels = pgTable(
  "product_models",
  {
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    modelId: uuid("model_id")
      .notNull()
      .references(() => models.id, { onDelete: "cascade" }),
    inventory: integer("inventory").default(0).notNull(),
  },
  (t) => ({ pk: primaryKey({ columns: [t.productId, t.modelId] }) }),
);

// per-model price adjustments
export const priceAdjustments = pgTable(
  "price_adjustments",
  {
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    modelId: uuid("model_id")
      .notNull()
      .references(() => models.id, { onDelete: "cascade" }),
    amount: integer("amount").default(0).notNull(),
  },
  (t) => ({ pk: primaryKey({ columns: [t.productId, t.modelId] }) }),
);

// ---------- Site settings (single row) ----------
export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  data: jsonb("data").$type<Record<string, unknown>>().default({}).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------- Banners ----------
export const banners = pgTable("banners", {
  id: uuid("id").defaultRandom().primaryKey(),
  imageUrl: text("image_url").notNull(),
  link: text("link").default("").notNull(),
  sortIndex: integer("sort_index").default(0).notNull(),
});

// ---------- Why-Us ----------
export const whyUs = pgTable("why_us", {
  id: uuid("id").defaultRandom().primaryKey(),
  imageUrl: text("image_url").default("").notNull(),
  title: text("title"),
  text: text("text").default("").notNull(),
  sortIndex: integer("sort_index").default(0).notNull(),
});

// ---------- FAQ ----------
export const faq = pgTable("faq", {
  id: uuid("id").defaultRandom().primaryKey(),
  q: text("q").notNull(),
  a: text("a").notNull(),
  sortIndex: integer("sort_index").default(0).notNull(),
});

// ---------- New models rows ----------
export const newModelsRows = pgTable("new_models_rows", {
  id: uuid("id").defaultRandom().primaryKey(),
  groups: jsonb("groups").$type<string[]>().default([]).notNull(),
  modelsList: jsonb("models_list").$type<string[]>().default([]).notNull(),
  sortIndex: integer("sort_index").default(0).notNull(),
});

// ---------- Discounts ----------
export const discounts = pgTable("discounts", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  kind: text("kind").notNull(), // 'percent' | 'fixed' | 'percent_by_amount'
  amount: integer("amount").default(0).notNull(),
  expiry: timestamp("expiry", { withTimezone: true }),
  limit: integer("limit"),
  used: integer("used").default(0).notNull(),
  targetGroup: text("target_group").default("all").notNull(),
  active: boolean("active").default(true).notNull(),
  tiers: jsonb("tiers").$type<{ minAmount: number; percent: number }[]>().default([]).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const discountRedemptions = pgTable("discount_redemptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull(),
  userPhone: text("user_phone").notNull(),
  orderId: uuid("order_id"),
  amount: integer("amount").default(0).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------- Orders ----------
export const orders = pgTable("orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  userPhone: text("user_phone").notNull(),
  total: integer("total").default(0).notNull(),
  discountCode: text("discount_code"),
  discountAmount: integer("discount_amount").default(0).notNull(),
  status: text("status").default("pending").notNull(),
  trackingCode: text("tracking_code").default("").notNull(),
  receiptUrl: text("receipt_url"),          // آدرس تصویر رسید پرداخت
  userName: text("user_name").default("").notNull(),
  userAddress: text("user_address").default("").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  // Deleting a product must NOT cascade-delete order history, so we keep the
  // row but null the FK and rely on the snapshotted productName/modelName below.
  productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
  modelId: uuid("model_id"),
  // Snapshot the product/model names AT THE TIME OF PURCHASE so historical
  // orders keep meaningful labels even after a product or model is deleted.
  productName: text("product_name").default("").notNull(),
  modelName: text("model_name").default("").notNull(),
  quantity: integer("quantity").default(1).notNull(),
  unitPrice: integer("unit_price").default(0).notNull(),
});

// ---------- Login attempts (persistent lockout across restarts) ----------
// Tracks failed login/OTP verification attempts, keyed by either a phone
// number, an IP address, or "phone|ip" (admin path). We use a separate row
// per identifier so we can enforce different windows for regular users vs.
// admins without touching an in-memory Map that resets on restart.
export const loginAttempts = pgTable("login_attempts", {
  identifier: text("identifier").primaryKey(),
  attemptCount: integer("attempt_count").default(0).notNull(),
  lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------- Notifications ----------
export const notifications = pgTable("notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  userPhone: text("user_phone"), // null = broadcast
  title: text("title").default("").notNull(),
  body: text("body").default("").notNull(),
  read: boolean("read").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------- Articles ----------
export const articles = pgTable("articles", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  excerpt: text("excerpt").default("").notNull(),
  body: text("body").default("").notNull(),
  coverUrl: text("cover_url"),
  publishedAt: timestamp("published_at", { withTimezone: true }).defaultNow().notNull(),
});
