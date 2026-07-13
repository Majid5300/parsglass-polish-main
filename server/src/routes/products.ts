import type { FastifyInstance } from "fastify";
import { eq, asc } from "drizzle-orm";
import { db, schema } from "../db/client.js";
import { requireAdmin } from "../lib/auth.js";

async function getProductFull(id: string) {
  const [p] = await db.select().from(schema.products).where(eq(schema.products.id, id)).limit(1);
  if (!p) return null;
  const models = await db
    .select()
    .from(schema.productModels)
    .where(eq(schema.productModels.productId, id));
  const adjustments = await db
    .select()
    .from(schema.priceAdjustments)
    .where(eq(schema.priceAdjustments.productId, id));
  return {
    ...p,
    models: models.map((m) => ({ modelId: m.modelId, inventory: m.inventory })),
    priceAdjustments: adjustments.map((a) => ({ modelId: a.modelId, amount: a.amount })),
  };
}

export default async function productsRoutes(app: FastifyInstance) {
  // GET /products
  app.get("/products", async () => {
    const rows = await db
      .select()
      .from(schema.products)
      .orderBy(asc(schema.products.sortIndex), asc(schema.products.createdAt));
    const results = await Promise.all(rows.map((p) => getProductFull(p.id)));
    return results.filter(Boolean);
  });

  // GET /products/:id
  app.get("/products/:id", async (req, reply) => {
    const { id } = req.params as { id: string };
    const p = await getProductFull(id);
    if (!p) return reply.code(404).send({ message: "Not found" });
    return p;
  });

  // POST /products (admin)
  app.post("/products", { preHandler: requireAdmin }, async (req, reply) => {
    const b = req.body as any;
    const [p] = await db
      .insert(schema.products)
      .values({
        group: b.group,
        name: b.name,
        purchasePrice: b.purchasePrice ?? 0,
        salePrice: b.salePrice ?? 0,
        description: b.description ?? "",
        displayImage: b.displayImage ?? null,
        images: b.images ?? [],
        minOrder: b.minOrder ?? 1,
        displayOn: b.displayOn !== false,
        sortIndex: b.sortIndex ?? 0,
      })
      .returning();

    if (b.models?.length) {
      await db.insert(schema.productModels).values(
        b.models.map((m: any) => ({ productId: p.id, modelId: m.modelId, inventory: m.inventory ?? 0 }))
      );
    }
    if (b.priceAdjustments?.length) {
      await db.insert(schema.priceAdjustments).values(
        b.priceAdjustments.map((a: any) => ({ productId: p.id, modelId: a.modelId, amount: a.amount }))
      );
    }
    return reply.code(201).send(await getProductFull(p.id));
  });

  // PUT /products/:id (admin)
  app.put("/products/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const b = req.body as any;

    const [p] = await db
      .update(schema.products)
      .set({
        ...(b.group !== undefined && { group: b.group }),
        ...(b.name !== undefined && { name: b.name }),
        ...(b.purchasePrice !== undefined && { purchasePrice: b.purchasePrice }),
        ...(b.salePrice !== undefined && { salePrice: b.salePrice }),
        ...(b.description !== undefined && { description: b.description }),
        ...(b.displayImage !== undefined && { displayImage: b.displayImage }),
        ...(b.images !== undefined && { images: b.images }),
        ...(b.minOrder !== undefined && { minOrder: b.minOrder }),
        ...(b.displayOn !== undefined && { displayOn: b.displayOn }),
        ...(b.sortIndex !== undefined && { sortIndex: b.sortIndex }),
        updatedAt: new Date(),
      })
      .where(eq(schema.products.id, id))
      .returning();
    if (!p) return reply.code(404).send({ message: "Not found" });

    if (b.models !== undefined) {
      await db.delete(schema.productModels).where(eq(schema.productModels.productId, id));
      if (b.models.length) {
        await db.insert(schema.productModels).values(
          b.models.map((m: any) => ({ productId: id, modelId: m.modelId, inventory: m.inventory ?? 0 }))
        );
      }
    }
    if (b.priceAdjustments !== undefined) {
      await db.delete(schema.priceAdjustments).where(eq(schema.priceAdjustments.productId, id));
      if (b.priceAdjustments.length) {
        await db.insert(schema.priceAdjustments).values(
          b.priceAdjustments.map((a: any) => ({ productId: id, modelId: a.modelId, amount: a.amount }))
        );
      }
    }
    return getProductFull(id);
  });

  // DELETE /products/:id (admin)
  app.delete("/products/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    await db.delete(schema.products).where(eq(schema.products.id, id));
    return reply.code(204).send();
  });
}
