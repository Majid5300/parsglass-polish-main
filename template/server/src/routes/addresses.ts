import type { FastifyInstance } from "fastify";
import { and, asc, desc, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client.js";
import { addresses } from "../db/schema.js";
import { requireAuth } from "../lib/auth.js";

const upsertSchema = z.object({
  label: z.string().trim().max(60).optional(),
  recipient: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(1).max(20),
  province: z.string().trim().max(80).optional(),
  city: z.string().trim().max(80).optional(),
  postalCode: z.string().trim().max(20).optional(),
  line1: z.string().trim().min(1).max(400),
  isDefault: z.boolean().optional(),
});

/** Exactly one default per user — clears the flag on the others. */
async function clearOtherDefaults(userPhone: string, keepId: string) {
  await db
    .update(addresses)
    .set({ isDefault: false })
    .where(and(eq(addresses.userPhone, userPhone), ne(addresses.id, keepId)));
}

export default async function addressRoutes(app: FastifyInstance) {
  app.get("/addresses", { preHandler: requireAuth }, async (req) => {
    return db
      .select()
      .from(addresses)
      .where(eq(addresses.userPhone, req.currentUser!.phone))
      .orderBy(desc(addresses.isDefault), asc(addresses.createdAt));
  });

  app.post("/addresses", { preHandler: requireAuth }, async (req, reply) => {
    const parsed = upsertSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: parsed.error.issues[0]?.message ?? "Invalid input" });
    }
    const userPhone = req.currentUser!.phone;

    const existing = await db.select().from(addresses).where(eq(addresses.userPhone, userPhone));
    // The first address a customer adds is always their default.
    const isDefault = parsed.data.isDefault ?? existing.length === 0;

    const [row] = await db
      .insert(addresses)
      .values({ ...parsed.data, isDefault, userPhone })
      .returning();
    if (isDefault) await clearOtherDefaults(userPhone, row.id);
    return reply.code(201).send(row);
  });

  app.put("/addresses/:id", { preHandler: requireAuth }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = upsertSchema.partial().safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid input" });
    const userPhone = req.currentUser!.phone;

    const [row] = await db
      .update(addresses)
      .set(parsed.data)
      .where(and(eq(addresses.id, id), eq(addresses.userPhone, userPhone)))
      .returning();
    if (!row) return reply.code(404).send({ message: "Address not found" });
    if (row.isDefault) await clearOtherDefaults(userPhone, row.id);
    return row;
  });

  app.delete("/addresses/:id", { preHandler: requireAuth }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [row] = await db
      .delete(addresses)
      .where(and(eq(addresses.id, id), eq(addresses.userPhone, req.currentUser!.phone)))
      .returning();
    if (!row) return reply.code(404).send({ message: "Address not found" });
    return { ok: true };
  });
}
