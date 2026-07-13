import type { FastifyInstance } from "fastify";
import { eq, asc } from "drizzle-orm";
import { db, schema } from "../db/client.js";
import { requireAdmin } from "../lib/auth.js";

export default async function modelsRoutes(app: FastifyInstance) {
  // GET /models
  app.get("/models", async (req) => {
    const q = req.query as { kind?: string; category?: string };
    let rows = await db
      .select()
      .from(schema.models)
      .orderBy(asc(schema.models.sortIndex), asc(schema.models.createdAt));
    if (q.kind) rows = rows.filter((r) => r.kind === q.kind);
    if (q.category) rows = rows.filter((r) => r.category === q.category);
    return rows;
  });

  // POST /models (admin)
  app.post("/models", { preHandler: requireAdmin }, async (req, reply) => {
    const b = req.body as any;
    const [row] = await db
      .insert(schema.models)
      .values({
        name: b.name,
        brand: b.brand ?? "",
        category: b.category,
        kind: b.kind ?? "glass",
        similar: b.similar ?? [],
        sortIndex: b.sortIndex ?? 0,
      })
      .returning();
    return reply.code(201).send(row);
  });

  // PUT /models/:id (admin)
  app.put("/models/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const b = req.body as any;
    const [row] = await db
      .update(schema.models)
      .set({
        ...(b.name !== undefined && { name: b.name }),
        ...(b.brand !== undefined && { brand: b.brand }),
        ...(b.category !== undefined && { category: b.category }),
        ...(b.kind !== undefined && { kind: b.kind }),
        ...(b.similar !== undefined && { similar: b.similar }),
        ...(b.sortIndex !== undefined && { sortIndex: b.sortIndex }),
        updatedAt: new Date(),
      })
      .where(eq(schema.models.id, id))
      .returning();
    if (!row) return reply.code(404).send({ message: "Not found" });
    return row;
  });

  // DELETE /models/:id (admin)
  app.delete("/models/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    await db.delete(schema.models).where(eq(schema.models.id, id));
    return reply.code(204).send();
  });

  // POST /models/reorder (admin)
  app.post("/models/reorder", { preHandler: requireAdmin }, async (req) => {
    const { orderedIds } = req.body as { orderedIds: string[] };
    await Promise.all(
      orderedIds.map((id, i) =>
        db.update(schema.models).set({ sortIndex: i }).where(eq(schema.models.id, id))
      )
    );
    return { ok: true };
  });
}
