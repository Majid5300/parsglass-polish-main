import type { FastifyInstance } from "fastify";
import { desc, eq, ilike, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client.js";
import { users } from "../db/schema.js";
import { requireAdmin } from "../lib/auth.js";
import { paginate, paginationSchema } from "../lib/pagination.js";

export default async function userRoutes(app: FastifyInstance) {
  app.get("/admin/users", { preHandler: requireAdmin }, async (req, reply) => {
    const schema = paginationSchema.extend({ q: z.string().trim().max(120).optional() });
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid query" });
    const { page, perPage, q } = parsed.data;

    const where = q ? or(ilike(users.name, `%${q}%`), ilike(users.phone, `%${q}%`)) : undefined;

    const rows = await db
      .select({
        phone: users.phone,
        name: users.name,
        email: users.email,
        role: users.role,
        blocked: users.blocked,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(where)
      .orderBy(desc(users.createdAt))
      .limit(perPage)
      .offset((page - 1) * perPage);

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(where);

    return paginate(rows, count, page, perPage);
  });

  app.patch("/admin/users/:phone", { preHandler: requireAdmin }, async (req, reply) => {
    const { phone } = req.params as { phone: string };
    const schema = z.object({
      blocked: z.boolean().optional(),
      role: z.enum(["user", "admin"]).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid input" });

    // Guard against an admin locking themselves out of their own panel.
    if (phone === req.currentUser!.phone) {
      if (parsed.data.blocked === true || parsed.data.role === "user") {
        return reply.code(400).send({ message: "You cannot remove your own admin access" });
      }
    }

    const [row] = await db.update(users).set(parsed.data).where(eq(users.phone, phone)).returning();
    if (!row) return reply.code(404).send({ message: "User not found" });
    return { phone: row.phone, name: row.name, role: row.role, blocked: row.blocked };
  });
}
