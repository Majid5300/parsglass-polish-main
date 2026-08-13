import type { FastifyInstance } from "fastify";
import { asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client.js";
import { categories, products } from "../db/schema.js";
import { requireAdmin } from "../lib/auth.js";
import { slugify } from "../lib/slug.js";

const upsertSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z.string().trim().max(140).optional(),
  description: z.string().max(1000).optional(),
  parentId: z.string().uuid().nullable().optional(),
  imageUrl: z.string().max(500).nullable().optional(),
  sortIndex: z.number().int().optional(),
});

export default async function categoryRoutes(app: FastifyInstance) {
  /** Flat list plus a live product count, which the storefront filter needs. */
  app.get("/categories", async () => {
    const rows = await db
      .select({
        id: categories.id,
        slug: categories.slug,
        name: categories.name,
        description: categories.description,
        parentId: categories.parentId,
        imageUrl: categories.imageUrl,
        sortIndex: categories.sortIndex,
        productCount: sql<number>`count(${products.id})::int`,
      })
      .from(categories)
      .leftJoin(products, sql`${products.categoryId} = ${categories.id} and ${products.isActive}`)
      .groupBy(categories.id)
      .orderBy(asc(categories.sortIndex), asc(categories.name));
    return rows;
  });

  app.get("/categories/:slug", async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const [row] = await db.select().from(categories).where(eq(categories.slug, slug)).limit(1);
    if (!row) return reply.code(404).send({ message: "Category not found" });
    return row;
  });

  app.post("/categories", { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = upsertSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid input" });

    const slug = slugify(parsed.data.slug || parsed.data.name);
    const [clash] = await db.select().from(categories).where(eq(categories.slug, slug)).limit(1);
    if (clash) return reply.code(409).send({ message: "A category with this slug already exists" });

    const [row] = await db
      .insert(categories)
      .values({ ...parsed.data, slug })
      .returning();
    return reply.code(201).send(row);
  });

  app.put("/categories/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = upsertSchema.partial().safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid input" });

    // A category that is its own parent would make the tree walk infinite.
    if (parsed.data.parentId === id) {
      return reply.code(400).send({ message: "A category cannot be its own parent" });
    }

    const values: Record<string, unknown> = { ...parsed.data };
    if (parsed.data.slug || parsed.data.name) {
      values.slug = slugify(parsed.data.slug || parsed.data.name!);
    }

    const [row] = await db.update(categories).set(values).where(eq(categories.id, id)).returning();
    if (!row) return reply.code(404).send({ message: "Category not found" });
    return row;
  });

  app.delete("/categories/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    // products.categoryId is `on delete set null`, so products survive as
    // uncategorised rather than disappearing with the category.
    const [row] = await db.delete(categories).where(eq(categories.id, id)).returning();
    if (!row) return reply.code(404).send({ message: "Category not found" });
    return { ok: true };
  });
}
