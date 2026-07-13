import type { FastifyInstance } from "fastify";
import { eq, asc } from "drizzle-orm";
import { db, schema } from "../db/client.js";
import { requireAdmin } from "../lib/auth.js";

export default async function usersRoutes(app: FastifyInstance) {
  // GET /users (admin)
  app.get("/users", { preHandler: requireAdmin }, async () => {
    const rows = await db
      .select()
      .from(schema.users)
      .orderBy(asc(schema.users.joinedAt));
    return rows.map((u) => ({
      phone: u.phone,
      name: u.name,
      family: u.family,
      address: u.address,
      blocked: u.blocked,
      joinedAt: u.joinedAt,
    }));
  });

  // PUT /users/:phone — upsert user (admin)
  app.put("/users/:phone", { preHandler: requireAdmin }, async (req, reply) => {
    const { phone } = req.params as { phone: string };
    const b = req.body as any;
    const [row] = await db
      .insert(schema.users)
      .values({
        phone,
        name: b.name ?? "",
        family: b.family ?? "",
        address: b.address ?? "",
        blocked: b.blocked ?? false,
      })
      .onConflictDoUpdate({
        target: schema.users.phone,
        set: {
          ...(b.name !== undefined && { name: b.name }),
          ...(b.family !== undefined && { family: b.family }),
          ...(b.address !== undefined && { address: b.address }),
          ...(b.blocked !== undefined && { blocked: b.blocked }),
        },
      })
      .returning();
    return reply.code(200).send({ phone: row.phone, name: row.name, family: row.family, address: row.address, blocked: row.blocked, joinedAt: row.joinedAt });
  });

  // PATCH /users/:phone — block/unblock (admin)
  app.patch("/users/:phone", { preHandler: requireAdmin }, async (req, reply) => {
    const { phone } = req.params as { phone: string };
    const { blocked } = req.body as { blocked: boolean };
    const [row] = await db
      .update(schema.users)
      .set({ blocked })
      .where(eq(schema.users.phone, phone))
      .returning();
    if (!row) return reply.code(404).send({ message: "Not found" });
    return { phone: row.phone, name: row.name, family: row.family, address: row.address, blocked: row.blocked, joinedAt: row.joinedAt };
  });
}
