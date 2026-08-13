import type { FastifyInstance } from "fastify";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client.js";
import { users } from "../db/schema.js";
import { hashPassword, requireAuth, verifyPassword } from "../lib/auth.js";

/** Iranian mobile format; loosen this for other markets. */
const phoneSchema = z
  .string()
  .trim()
  .regex(/^09\d{9}$/, "Phone must be 11 digits starting with 09");

const registerSchema = z.object({
  phone: phoneSchema,
  name: z.string().trim().min(1).max(80),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  phone: phoneSchema,
  password: z.string().min(1).max(128),
});

const profileSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  email: z.string().trim().email().max(160).nullable().optional(),
});

function publicUser(row: typeof users.$inferSelect) {
  return {
    phone: row.phone,
    name: row.name,
    email: row.email,
    role: row.role,
    createdAt: row.createdAt,
  };
}

export default async function authRoutes(app: FastifyInstance) {
  app.post("/auth/register", async (req, reply) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: parsed.error.issues[0]?.message ?? "Invalid input" });
    }
    const { phone, name, password } = parsed.data;

    const [existing] = await db.select().from(users).where(eq(users.phone, phone)).limit(1);
    if (existing)
      return reply.code(409).send({ message: "This phone number is already registered" });

    const [row] = await db
      .insert(users)
      .values({ phone, name, passwordHash: await hashPassword(password) })
      .returning();

    const token = app.jwt.sign({ phone: row.phone, role: row.role }, { expiresIn: "30d" });
    return reply.code(201).send({ token, user: publicUser(row) });
  });

  app.post("/auth/login", async (req, reply) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid phone or password" });
    const { phone, password } = parsed.data;

    const [row] = await db.select().from(users).where(eq(users.phone, phone)).limit(1);
    // Same response for "no such user" and "wrong password" so the endpoint
    // can't be used to enumerate which phone numbers have accounts.
    if (!row || !(await verifyPassword(password, row.passwordHash))) {
      return reply.code(401).send({ message: "Invalid phone or password" });
    }
    if (row.blocked) return reply.code(403).send({ message: "Account is blocked" });

    const token = app.jwt.sign({ phone: row.phone, role: row.role }, { expiresIn: "30d" });
    return reply.send({ token, user: publicUser(row) });
  });

  app.get("/auth/me", { preHandler: requireAuth }, async (req, reply) => {
    const [row] = await db
      .select()
      .from(users)
      .where(eq(users.phone, req.currentUser!.phone))
      .limit(1);
    if (!row) return reply.code(404).send({ message: "User not found" });
    return reply.send(publicUser(row));
  });

  app.put("/auth/me", { preHandler: requireAuth }, async (req, reply) => {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid input" });

    const [row] = await db
      .update(users)
      .set(parsed.data)
      .where(eq(users.phone, req.currentUser!.phone))
      .returning();
    return reply.send(publicUser(row));
  });

  app.post("/auth/change-password", { preHandler: requireAuth }, async (req, reply) => {
    const schema = z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8).max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "New password must be at least 8 characters" });
    }

    const [row] = await db
      .select()
      .from(users)
      .where(eq(users.phone, req.currentUser!.phone))
      .limit(1);
    if (!row || !(await verifyPassword(parsed.data.currentPassword, row.passwordHash))) {
      return reply.code(401).send({ message: "Current password is incorrect" });
    }

    await db
      .update(users)
      .set({ passwordHash: await hashPassword(parsed.data.newPassword) })
      .where(eq(users.phone, row.phone));
    return reply.send({ ok: true });
  });
}
