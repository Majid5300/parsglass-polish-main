/**
 * Idempotent database seed.
 *
 * Runs on every backend container start (see docker/Dockerfile.backend) and
 * no-ops when the catalog is already populated, so a restart never duplicates
 * data or clobbers a real store's products.
 *
 * Set SEED_DEMO_DATA=false in the root .env to create only the admin account.
 */
import "dotenv/config";
import path from "path";
import { eq, sql } from "drizzle-orm";
import { db, pool } from "../db/client.js";
import {
  addresses,
  categories,
  orderItems,
  orders,
  productVariants,
  products,
  settings,
  users,
} from "../db/schema.js";
import { DEMO_CATEGORIES } from "../db/demo-catalog.js";
import { env } from "../lib/env.js";
import { hashPassword } from "../lib/auth.js";
import { slugify } from "../lib/slug.js";
import {
  bannerPlaceholderSvg,
  productPlaceholderSvg,
  writePlaceholder,
} from "../lib/placeholder-image.js";
import { DEFAULT_SETTINGS } from "../routes/settings.js";

const uploadsDir = path.resolve(env.UPLOADS_DIR);
const DEMO_CUSTOMER_PHONE = "09120000000";

async function seedAdmin() {
  if (!env.ADMIN_PHONE || !env.ADMIN_PASSWORD) {
    console.log("[seed] ADMIN_PHONE/ADMIN_PASSWORD not set — skipping admin bootstrap");
    return;
  }
  const [existing] = await db.select().from(users).where(eq(users.phone, env.ADMIN_PHONE)).limit(1);
  if (existing) {
    // Make sure an existing account is actually an admin, but never silently
    // reset a password that someone may have already changed.
    if (existing.role !== "admin") {
      await db.update(users).set({ role: "admin" }).where(eq(users.phone, env.ADMIN_PHONE));
      console.log(`[seed] promoted ${env.ADMIN_PHONE} to admin`);
    } else {
      console.log(`[seed] admin ${env.ADMIN_PHONE} already exists`);
    }
    return;
  }
  await db.insert(users).values({
    phone: env.ADMIN_PHONE,
    name: "Store Admin",
    role: "admin",
    passwordHash: await hashPassword(env.ADMIN_PASSWORD),
  });
  console.log(`[seed] created admin ${env.ADMIN_PHONE}`);
}

async function seedSettings() {
  const [row] = await db.select().from(settings).where(eq(settings.id, 1)).limit(1);
  if (row) return;
  await db.insert(settings).values({ id: 1, data: DEFAULT_SETTINGS });
  console.log("[seed] wrote default settings");
}

async function seedCatalog() {
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(products);
  if (count > 0) {
    console.log(`[seed] catalog already has ${count} products — skipping`);
    return false;
  }

  for (const [ci, cat] of DEMO_CATEGORIES.entries()) {
    const imageUrl = await writePlaceholder(
      uploadsDir,
      `category-${cat.slug}.svg`,
      bannerPlaceholderSvg(cat.name, cat.hue),
    );

    const [categoryRow] = await db
      .insert(categories)
      .values({
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
        imageUrl,
        sortIndex: ci,
      })
      .returning();

    for (const [pi, p] of cat.products.entries()) {
      const slug = slugify(p.name);
      // Two angles per product so the detail-page gallery has something to show.
      const images = await Promise.all(
        [0, 1].map((n) =>
          writePlaceholder(
            uploadsDir,
            `product-${slug}-${n}.svg`,
            productPlaceholderSvg(p.name, cat.hue, n),
          ),
        ),
      );

      const [productRow] = await db
        .insert(products)
        .values({
          slug,
          name: p.name,
          description: p.description,
          categoryId: categoryRow.id,
          brand: p.brand,
          sku: `${cat.slug.slice(0, 3).toUpperCase()}-${String(pi + 1).padStart(3, "0")}`,
          price: p.price,
          compareAtPrice: p.compareAtPrice ?? null,
          costPrice: p.costPrice ?? Math.round(p.price * 0.65),
          stock: p.stock ?? 50,
          minOrder: p.minOrder ?? 1,
          images,
          attributes: p.attributes ?? {},
          isFeatured: p.featured ?? false,
          sortIndex: pi,
        })
        .returning();

      if (p.variants?.length) {
        await db.insert(productVariants).values(
          p.variants.map((v, vi) => ({
            productId: productRow.id,
            name: v.name,
            sku: `${productRow.sku}-${vi + 1}`,
            priceDelta: v.priceDelta ?? 0,
            stock: v.stock ?? 20,
            attributes: v.attributes ?? {},
            sortIndex: vi,
          })),
        );
      }
    }
  }

  const total = DEMO_CATEGORIES.reduce((n, c) => n + c.products.length, 0);
  console.log(`[seed] inserted ${DEMO_CATEGORIES.length} categories and ${total} products`);
  return true;
}

/** A demo customer with orders in several states, so the panels aren't empty. */
async function seedDemoCustomer() {
  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.phone, DEMO_CUSTOMER_PHONE))
    .limit(1);
  if (existing) return;

  await db.insert(users).values({
    phone: DEMO_CUSTOMER_PHONE,
    name: "Demo Customer",
    email: "demo@example.com",
    passwordHash: await hashPassword("demo12345"),
  });

  const [address] = await db
    .insert(addresses)
    .values({
      userPhone: DEMO_CUSTOMER_PHONE,
      label: "Home",
      recipient: "Demo Customer",
      phone: DEMO_CUSTOMER_PHONE,
      province: "Tehran",
      city: "Tehran",
      postalCode: "1234567890",
      line1: "Unit 4, 12 Example Street",
      isDefault: true,
    })
    .returning();

  const catalog = await db.select().from(products).limit(12);
  if (catalog.length === 0) return;

  const snapshot = {
    recipient: address.recipient,
    phone: address.phone,
    province: address.province,
    city: address.city,
    postalCode: address.postalCode,
    line1: address.line1,
  };

  const plans = [
    { status: "delivered", paymentStatus: "paid", picks: [0, 1, 2], daysAgo: 21 },
    { status: "shipped", paymentStatus: "paid", picks: [3, 4], daysAgo: 6 },
    { status: "pending", paymentStatus: "unpaid", picks: [5, 6, 7], daysAgo: 1 },
  ] as const;

  for (const [i, plan] of plans.entries()) {
    const lines = plan.picks
      .map((idx) => catalog[idx])
      .filter(Boolean)
      .map((p, n) => {
        const quantity = Math.max(p.minOrder, n + 1);
        return {
          productId: p.id,
          productName: p.name,
          variantName: "",
          sku: p.sku,
          imageUrl: p.images[0] ?? null,
          unitPrice: p.price,
          quantity,
          lineTotal: p.price * quantity,
        };
      });
    if (lines.length === 0) continue;

    const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
    const shippingTotal = subtotal >= env.FREE_SHIPPING_THRESHOLD ? 0 : env.SHIPPING_FLAT_RATE;
    const createdAt = new Date(Date.now() - plan.daysAgo * 24 * 60 * 60 * 1000);

    const [order] = await db
      .insert(orders)
      .values({
        orderNumber: `SHOP-DEMO-${String(i + 1).padStart(3, "0")}`,
        userPhone: DEMO_CUSTOMER_PHONE,
        status: plan.status,
        paymentStatus: plan.paymentStatus,
        subtotal,
        shippingTotal,
        grandTotal: subtotal + shippingTotal,
        shippingAddress: snapshot,
        createdAt,
        updatedAt: createdAt,
      })
      .returning();

    await db.insert(orderItems).values(lines.map((l) => ({ ...l, orderId: order.id })));
  }
  console.log(`[seed] created demo customer ${DEMO_CUSTOMER_PHONE} (password: demo12345)`);
}

async function main() {
  await seedSettings();
  await seedAdmin();
  if (env.SEED_DEMO_DATA) {
    const fresh = await seedCatalog();
    if (fresh) await seedDemoCustomer();
  } else {
    console.log("[seed] SEED_DEMO_DATA=false — skipping demo catalog");
  }
  console.log("[seed] done");
}

main()
  .then(() => pool.end())
  .catch(async (err) => {
    console.error("[seed] failed:", err);
    await pool.end();
    process.exit(1);
  });
