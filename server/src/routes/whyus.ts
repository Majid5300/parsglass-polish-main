import type { FastifyInstance } from "fastify";
import { asc } from "drizzle-orm";
import { db, schema } from "../db/client.js";
import { requireAdmin } from "../lib/auth.js";

export default async function whyUsRoutes(app: FastifyInstance) {
  app.get("/why-us", async () => {
    return db.select().from(schema.whyUs).orderBy(asc(schema.whyUs.sortIndex));
  });

  // PUT /why-us — replace all items
  app.put("/why-us", { preHandler: requireAdmin }, async (req) => {
    const { items } = req.body as { items: any[] };
    await db.delete(schema.whyUs);
    if (items?.length) {
      await db.insert(schema.whyUs).values(
        items.map((item: any, i: number) => ({
          id: item.id ?? undefined,
          imageUrl: item.imageUrl ?? "",
          title: item.title ?? null,
          text: item.text ?? "",
          sortIndex: item.sortIndex ?? i,
        }))
      );
    }
    return db.select().from(schema.whyUs).orderBy(asc(schema.whyUs.sortIndex));
  });
}
