import bcrypt from "bcryptjs";
import type { FastifyReply, FastifyRequest } from "fastify";

export type JwtUser = { phone: string; role: "admin" | "user"; name?: string };

// Note: @fastify/jwt already augments FastifyRequest with `user` based on the
// FastifyJWT["user"] type below, so we must NOT re-declare it on "fastify"
// (that caused a conflicting-modifier TS error). Just declare the JWT shape.
declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: JwtUser;
    user: JwtUser;
  }
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function requireAuth(req: FastifyRequest, reply: FastifyReply) {
  try {
    await req.jwtVerify();
  } catch {
    return reply.code(401).send({ message: "Unauthorized" });
  }
}

export async function requireAdmin(req: FastifyRequest, reply: FastifyReply) {
  try {
    await req.jwtVerify();
  } catch {
    return reply.code(401).send({ message: "Unauthorized" });
  }
  if (req.user?.role !== "admin") {
    return reply.code(403).send({ message: "Forbidden" });
  }
}