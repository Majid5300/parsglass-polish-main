import bcrypt from "bcryptjs";
import type { FastifyReply, FastifyRequest } from "fastify";
import { eq } from "drizzle-orm";
import { db } from "../db/client.js";
import { users } from "../db/schema.js";

export type JwtPayload = { phone: string; role: string };

declare module "fastify" {
  interface FastifyRequest {
    /** Populated by `requireAuth` / `requireAdmin`. */
    currentUser?: JwtPayload;
  }
}

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export function verifyPassword(plain: string, hash: string | null): Promise<boolean> {
  if (!hash) return Promise.resolve(false);
  return bcrypt.compare(plain, hash);
}

/**
 * preHandler: rejects unless a valid bearer token is present. Re-checks the
 * `blocked` flag on every request so blocking a user takes effect immediately
 * rather than whenever their token happens to expire.
 */
export async function requireAuth(req: FastifyRequest, reply: FastifyReply) {
  try {
    const payload = await req.jwtVerify<JwtPayload>();
    const [row] = await db.select().from(users).where(eq(users.phone, payload.phone)).limit(1);
    if (!row) return reply.code(401).send({ message: "Account no longer exists" });
    if (row.blocked) return reply.code(403).send({ message: "Account is blocked" });
    req.currentUser = { phone: row.phone, role: row.role };
  } catch {
    return reply.code(401).send({ message: "Authentication required" });
  }
}

/** preHandler: `requireAuth` plus an admin role check. */
export async function requireAdmin(req: FastifyRequest, reply: FastifyReply) {
  await requireAuth(req, reply);
  if (reply.sent) return;
  if (req.currentUser?.role !== "admin") {
    return reply.code(403).send({ message: "Admin access required" });
  }
}
