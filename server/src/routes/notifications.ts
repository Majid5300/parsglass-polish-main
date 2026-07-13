import type { FastifyInstance } from "fastify";
import { eq, desc, or, isNull } from "drizzle-orm";
import { db, schema } from "../db/client.js";
import { requireAdmin, requireAuth } from "../lib/auth.js";

export default async function notificationsRoutes(app: FastifyInstance) {
  // GET /notifications
  app.get("/notifications", { preHandler: requireAuth }, async (req) => {
    const q = req.query as { userPhone?: string };
    const isAdmin = req.user?.role === "admin";

    let rows;
    if (isAdmin && !q.userPhone) {
      // Admin with no filter: all notifications
      rows = await db
        .select()
        .from(schema.notifications)
        .orderBy(desc(schema.notifications.createdAt));
    } else {
      const phone = q.userPhone ?? req.user!.phone;
      // User: their own + broadcast
      rows = await db
        .select()
        .from(schema.notifications)
        .where(or(eq(schema.notifications.userPhone, phone), isNull(schema.notifications.userPhone)))
        .orderBy(desc(schema.notifications.createdAt));
    }
    return rows;
  });

  // POST /notifications (admin)
  app.post("/notifications", { preHandler: requireAdmin }, async (req, reply) => {
    const b = req.body as any;
    const [row] = await db
      .insert(schema.notifications)
      .values({
        userPhone: b.userPhone ?? null,
        title: b.title ?? "",
        body: b.body ?? "",
        read: false,
      })
      .returning();
    return reply.code(201).send(row);
  });

  // PATCH /notifications/:id — mark read
  app.patch("/notifications/:id", { preHandler: requireAuth }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const { read } = req.body as { read: boolean };
    const [row] = await db
      .update(schema.notifications)
      .set({ read })
      .where(eq(schema.notifications.id, id))
      .returning();
    if (!row) return reply.code(404).send({ message: "Not found" });
    return row;
  });

  // DELETE /notifications/:id (admin)
  app.delete("/notifications/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    await db.delete(schema.notifications).where(eq(schema.notifications.id, id));
    return reply.code(204).send();
  });
}
