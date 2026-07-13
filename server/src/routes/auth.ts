import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "../db/client.js";
import { requireAuth, verifyPassword, hashPassword } from "../lib/auth.js";

const changePwBody = z.object({
  oldPassword: z.string().min(1),
  newPassword: z.string().min(4),
});

export default async function authRoutes(app: FastifyInstance) {
  // GET /auth/me
  app.get("/auth/me", { preHandler: requireAuth }, async (req) => {
    const phone = req.user!.phone;
    const [u] = await db.select().from(schema.users).where(eq(schema.users.phone, phone)).limit(1);
    if (!u) return { phone, name: "", role: req.user!.role };
    return { phone: u.phone, name: u.name, role: u.role };
  });

  // POST /auth/change-password
  app.post("/auth/change-password", { preHandler: requireAuth }, async (req, reply) => {
    const parsed = changePwBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid body" });
    const phone = req.user!.phone;
    const [u] = await db.select().from(schema.users).where(eq(schema.users.phone, phone)).limit(1);
    if (!u || !u.passwordHash) return reply.code(404).send({ message: "User not found" });
    const ok = await verifyPassword(parsed.data.oldPassword, u.passwordHash);
    if (!ok) return reply.code(401).send({ message: "رمز عبور فعلی اشتباه است" });
    const newHash = await hashPassword(parsed.data.newPassword);
    await db.update(schema.users).set({ passwordHash: newHash }).where(eq(schema.users.phone, phone));
    return { ok: true };
  });
}
