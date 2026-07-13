import type { FastifyInstance } from "fastify";
import { eq, asc } from "drizzle-orm";
import { db, schema } from "../db/client.js";
import { requireAdmin } from "../lib/auth.js";

export default async function articlesRoutes(app: FastifyInstance) {
  // GET /articles (public)
  app.get("/articles", async () => {
    return db.select().from(schema.articles).orderBy(asc(schema.articles.publishedAt));
  });

  // GET /articles/:slug (public)
  app.get("/articles/:slug", async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const [row] = await db
      .select()
      .from(schema.articles)
      .where(eq(schema.articles.slug, slug))
      .limit(1);
    if (!row) return reply.code(404).send({ message: "Not found" });
    return row;
  });

  // POST /articles (admin)
  app.post("/articles", { preHandler: requireAdmin }, async (req, reply) => {
    const b = req.body as any;
    const [row] = await db
      .insert(schema.articles)
      .values({
        slug: b.slug,
        title: b.title,
        excerpt: b.excerpt ?? "",
        body: b.body ?? "",
        coverUrl: b.coverUrl ?? null,
      })
      .returning();
    return reply.code(201).send(row);
  });

  // PUT /articles/:id (admin)
  app.put("/articles/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const b = req.body as any;
    const [row] = await db
      .update(schema.articles)
      .set({
        ...(b.slug !== undefined && { slug: b.slug }),
        ...(b.title !== undefined && { title: b.title }),
        ...(b.excerpt !== undefined && { excerpt: b.excerpt }),
        ...(b.body !== undefined && { body: b.body }),
        ...(b.coverUrl !== undefined && { coverUrl: b.coverUrl }),
      })
      .where(eq(schema.articles.id, id))
      .returning();
    if (!row) return reply.code(404).send({ message: "Not found" });
    return row;
  });

  // DELETE /articles/:id (admin)
  app.delete("/articles/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    await db.delete(schema.articles).where(eq(schema.articles.id, id));
    return reply.code(204).send();
  });
}
