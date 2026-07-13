import type { FastifyInstance } from "fastify";
import { asc } from "drizzle-orm";
import { db, schema } from "../db/client.js";
import { requireAdmin } from "../lib/auth.js";

export default async function faqRoutes(app: FastifyInstance) {
  app.get("/faq", async () => {
    return db.select().from(schema.faq).orderBy(asc(schema.faq.sortIndex));
  });

  // PUT /faq — replace all items
  app.put("/faq", { preHandler: requireAdmin }, async (req) => {
    const { items } = req.body as { items: any[] };
    await db.delete(schema.faq);
    if (items?.length) {
      await db.insert(schema.faq).values(
        items.map((item: any, i: number) => ({
          id: item.id ?? undefined,
          q: item.q ?? "",
          a: item.a ?? "",
          sortIndex: item.sortIndex ?? i,
        }))
      );
    }
    return db.select().from(schema.faq).orderBy(asc(schema.faq.sortIndex));
  });
}
