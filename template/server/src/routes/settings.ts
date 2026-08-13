import type { FastifyInstance } from "fastify";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client.js";
import { settings } from "../db/schema.js";
import { requireAdmin } from "../lib/auth.js";
import { env } from "../lib/env.js";

/**
 * Store settings live in a single jsonb row so adding a field is a frontend
 * change, not a migration. These are the defaults a fresh install starts with.
 */
export const DEFAULT_SETTINGS = {
  storeName: "Storefront",
  tagline: "A minimal commerce template",
  currency: "Toman",
  supportPhone: "",
  supportEmail: "",
  address: "",
  shippingFlatRate: env.SHIPPING_FLAT_RATE,
  freeShippingThreshold: env.FREE_SHIPPING_THRESHOLD,
  announcement: "",
  socials: { instagram: "", telegram: "", whatsapp: "" },
};

export async function readSettings(): Promise<Record<string, unknown>> {
  const [row] = await db.select().from(settings).where(eq(settings.id, 1)).limit(1);
  return { ...DEFAULT_SETTINGS, ...(row?.data ?? {}) };
}

export default async function settingsRoutes(app: FastifyInstance) {
  app.get("/settings", async () => readSettings());

  app.put("/settings", { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = z.record(z.any()).safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid settings payload" });

    const merged = { ...(await readSettings()), ...parsed.data };
    await db
      .insert(settings)
      .values({ id: 1, data: merged, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: settings.id,
        set: { data: merged, updatedAt: new Date() },
      });
    return merged;
  });
}
