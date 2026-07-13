import type { FastifyInstance } from "fastify";
import { eq, asc } from "drizzle-orm";
import { db, schema } from "../db/client.js";
import { requireAdmin } from "../lib/auth.js";

export default async function bannersRoutes(app: FastifyInstance) {
  app.get("/banners", async () => {
    return db.select().from(schema.banners).orderBy(asc(schema.banners.sortIndex));
  });

  app.post("/banners", { preHandler: requireAdmin }, async (req, reply) => {
    const b = req.body as any;
    const [row] = await db
      .insert(schema.banners)
      .values({ imageUrl: b.imageUrl ?? "", link: b.link ?? "", sortIndex: b.sortIndex ?? 0 })
      .returning();
    return reply.code(201).send(row);
  });

  app.put("/banners/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const b = req.body as any;
    const [row] = await db
      .update(schema.banners)
      .set({
        ...(b.imageUrl !== undefined && { imageUrl: b.imageUrl }),
        ...(b.link !== undefined && { link: b.link }),
        ...(b.sortIndex !== undefined && { sortIndex: b.sortIndex }),
      })
      .where(eq(schema.banners.id, id))
      .returning();
    if (!row) return reply.code(404).send({ message: "Not found" });
    return row;
  });

  app.delete("/banners/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    await db.delete(schema.banners).where(eq(schema.banners.id, id));
    return reply.code(204).send();
  });
}
