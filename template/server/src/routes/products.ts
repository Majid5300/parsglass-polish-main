import type { FastifyInstance } from "fastify";
import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  notInArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client.js";
import { categories, productVariants, products } from "../db/schema.js";
import { requireAdmin } from "../lib/auth.js";
import { paginate, paginationSchema } from "../lib/pagination.js";
import { slugify } from "../lib/slug.js";

const listQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().max(140).optional(),
  brand: z.string().trim().max(120).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  featured: z.coerce.boolean().optional(),
  inStock: z.coerce.boolean().optional(),
  sort: z.enum(["newest", "price-asc", "price-desc", "name"]).default("newest"),
});

const variantSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  sku: z.string().trim().max(80).optional(),
  priceDelta: z.number().int().optional(),
  stock: z.number().int().min(0).optional(),
  attributes: z.record(z.any()).optional(),
  sortIndex: z.number().int().optional(),
});

const upsertSchema = z.object({
  name: z.string().trim().min(1).max(200),
  slug: z.string().trim().max(220).optional(),
  description: z.string().max(8000).optional(),
  categoryId: z.string().uuid().nullable().optional(),
  brand: z.string().trim().max(120).optional(),
  sku: z.string().trim().max(80).optional(),
  price: z.number().int().min(0),
  compareAtPrice: z.number().int().min(0).nullable().optional(),
  costPrice: z.number().int().min(0).optional(),
  stock: z.number().int().min(0).optional(),
  minOrder: z.number().int().min(1).optional(),
  images: z.array(z.string().max(500)).optional(),
  attributes: z.record(z.any()).optional(),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  sortIndex: z.number().int().optional(),
  variants: z.array(variantSchema).optional(),
});

/** Public shape — `costPrice` is admin-only and must never be exposed. */
const publicColumns = {
  id: products.id,
  slug: products.slug,
  name: products.name,
  description: products.description,
  categoryId: products.categoryId,
  brand: products.brand,
  sku: products.sku,
  price: products.price,
  compareAtPrice: products.compareAtPrice,
  stock: products.stock,
  minOrder: products.minOrder,
  images: products.images,
  attributes: products.attributes,
  isActive: products.isActive,
  isFeatured: products.isFeatured,
  sortIndex: products.sortIndex,
  createdAt: products.createdAt,
  updatedAt: products.updatedAt,
  categorySlug: categories.slug,
  categoryName: categories.name,
};

export default async function productRoutes(app: FastifyInstance) {
  app.get("/products", async (req, reply) => {
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid query" });
    const { page, perPage, q, category, brand, minPrice, maxPrice, featured, inStock, sort } =
      parsed.data;

    const filters: SQL[] = [eq(products.isActive, true)];
    if (q) {
      const like = `%${q}%`;
      filters.push(
        or(ilike(products.name, like), ilike(products.brand, like), ilike(products.sku, like))!,
      );
    }
    if (category) filters.push(eq(categories.slug, category));
    if (brand) filters.push(eq(products.brand, brand));
    if (minPrice !== undefined) filters.push(gte(products.price, minPrice));
    if (maxPrice !== undefined) filters.push(lte(products.price, maxPrice));
    if (featured) filters.push(eq(products.isFeatured, true));
    if (inStock) filters.push(sql`${products.stock} > 0`);

    const where = and(...filters);
    const orderBy = {
      newest: [desc(products.createdAt)],
      "price-asc": [asc(products.price)],
      "price-desc": [desc(products.price)],
      name: [asc(products.name)],
    }[sort];

    const rows = await db
      .select(publicColumns)
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(where)
      .orderBy(...orderBy, asc(products.sortIndex))
      .limit(perPage)
      .offset((page - 1) * perPage);

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(where);

    return paginate(rows, count, page, perPage);
  });

  /** Distinct brand list, used to populate the storefront filter panel. */
  app.get("/products/brands", async () => {
    const rows = await db
      .selectDistinct({ brand: products.brand })
      .from(products)
      .where(and(eq(products.isActive, true), sql`${products.brand} <> ''`))
      .orderBy(asc(products.brand));
    return rows.map((r) => r.brand);
  });

  /** Overall min/max price, so the price filter can size its own range. */
  app.get("/products/price-range", async () => {
    const [row] = await db
      .select({
        min: sql<number>`coalesce(min(${products.price}), 0)::int`,
        max: sql<number>`coalesce(max(${products.price}), 0)::int`,
      })
      .from(products)
      .where(eq(products.isActive, true));
    return row;
  });

  app.get("/products/:slug", async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const [row] = await db
      .select(publicColumns)
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(eq(products.slug, slug))
      .limit(1);
    if (!row || !row.isActive) return reply.code(404).send({ message: "Product not found" });

    const variants = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, row.id))
      .orderBy(asc(productVariants.sortIndex), asc(productVariants.name));

    const related = row.categoryId
      ? await db
          .select(publicColumns)
          .from(products)
          .leftJoin(categories, eq(products.categoryId, categories.id))
          .where(
            and(
              eq(products.categoryId, row.categoryId),
              eq(products.isActive, true),
              sql`${products.id} <> ${row.id}`,
            ),
          )
          .limit(4)
      : [];

    return { ...row, variants, related };
  });

  // ─────────────────────────── admin ───────────────────────────

  /** Admin listing: includes inactive products and `costPrice`. */
  app.get("/admin/products", { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = paginationSchema
      .extend({ q: z.string().trim().max(120).optional() })
      .safeParse(req.query);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid query" });
    const { page, perPage, q } = parsed.data;

    const where = q ? ilike(products.name, `%${q}%`) : undefined;

    const rows = await db
      .select()
      .from(products)
      .where(where)
      .orderBy(desc(products.createdAt))
      .limit(perPage)
      .offset((page - 1) * perPage);

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(products)
      .where(where);

    return paginate(rows, count, page, perPage);
  });

  app.get("/admin/products/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [row] = await db.select().from(products).where(eq(products.id, id)).limit(1);
    if (!row) return reply.code(404).send({ message: "Product not found" });
    const variants = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, id))
      .orderBy(asc(productVariants.sortIndex));
    return { ...row, variants };
  });

  app.post("/admin/products", { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = upsertSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: parsed.error.issues[0]?.message ?? "Invalid input" });
    }
    const { variants, ...fields } = parsed.data;

    const slug = slugify(fields.slug || fields.name);
    const [clash] = await db.select().from(products).where(eq(products.slug, slug)).limit(1);
    if (clash) return reply.code(409).send({ message: "A product with this slug already exists" });

    const [row] = await db
      .insert(products)
      .values({ ...fields, slug })
      .returning();

    if (variants?.length) {
      await db
        .insert(productVariants)
        .values(variants.map((v, i) => ({ ...v, sortIndex: v.sortIndex ?? i, productId: row.id })));
    }
    return reply.code(201).send(row);
  });

  app.put("/admin/products/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = upsertSchema.partial().safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid input" });
    const { variants, ...fields } = parsed.data;

    const values: Record<string, unknown> = { ...fields, updatedAt: new Date() };
    if (fields.slug || fields.name) values.slug = slugify(fields.slug || fields.name!);

    const [row] = await db.update(products).set(values).where(eq(products.id, id)).returning();
    if (!row) return reply.code(404).send({ message: "Product not found" });

    // Variants are sent as the complete desired set: rows missing from the
    // payload are deleted, which is what the admin form expects.
    if (variants) {
      const keepIds = variants.map((v) => v.id).filter(Boolean) as string[];
      await db
        .delete(productVariants)
        .where(
          keepIds.length
            ? and(eq(productVariants.productId, id), notInArray(productVariants.id, keepIds))
            : eq(productVariants.productId, id),
        );
      for (const [i, v] of variants.entries()) {
        const payload = { ...v, sortIndex: v.sortIndex ?? i, productId: id };
        if (v.id) await db.update(productVariants).set(payload).where(eq(productVariants.id, v.id));
        else await db.insert(productVariants).values(payload);
      }
    }
    return row;
  });

  app.delete("/admin/products/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [row] = await db.delete(products).where(eq(products.id, id)).returning();
    if (!row) return reply.code(404).send({ message: "Product not found" });
    return { ok: true };
  });

  /** Bulk activate/deactivate from the admin table's selection checkbox. */
  app.post("/admin/products/bulk", { preHandler: requireAdmin }, async (req, reply) => {
    const schema = z.object({
      ids: z.array(z.string().uuid()).min(1).max(200),
      isActive: z.boolean(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid input" });

    await db
      .update(products)
      .set({ isActive: parsed.data.isActive, updatedAt: new Date() })
      .where(inArray(products.id, parsed.data.ids));
    return { ok: true, updated: parsed.data.ids.length };
  });
}
