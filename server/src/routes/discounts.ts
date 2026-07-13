import type { FastifyInstance } from "fastify";
import { eq, desc } from "drizzle-orm";
import { db, schema } from "../db/client.js";
import { requireAdmin } from "../lib/auth.js";

function formatDiscount(d: any) {
  return {
    id: d.id,
    code: d.code,
    kind: d.kind,
    amount: d.amount,
    expiry: d.expiry ? d.expiry.toISOString() : "",
    limit: d.limit ?? 0,
    used: d.used,
    targetGroup: d.targetGroup ?? "all",
    active: d.active,
    tiers: d.tiers ?? [],
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  };
}

export default async function discountsRoutes(app: FastifyInstance) {
  // GET /discounts (admin)
  app.get("/discounts", { preHandler: requireAdmin }, async () => {
    const rows = await db.select().from(schema.discounts).orderBy(desc(schema.discounts.createdAt));
    return rows.map(formatDiscount);
  });

  // POST /discounts (admin)
  app.post("/discounts", { preHandler: requireAdmin }, async (req, reply) => {
    const b = req.body as any;
    const [row] = await db
      .insert(schema.discounts)
      .values({
        code: (b.code ?? "").toUpperCase(),
        kind: b.kind,
        amount: b.amount ?? 0,
        expiry: b.expiry ? new Date(b.expiry) : new Date(Date.now() + 365 * 24 * 3600 * 1000),
        limit: b.limit ?? 0,
        targetGroup: b.targetGroup ?? "all",
        active: b.active !== false,
        tiers: b.tiers ?? [],
      })
      .returning();
    return reply.code(201).send(formatDiscount(row));
  });

  // PUT /discounts/:id (admin)
  app.put("/discounts/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const b = req.body as any;
    const [row] = await db
      .update(schema.discounts)
      .set({
        ...(b.code !== undefined && { code: b.code.toUpperCase() }),
        ...(b.kind !== undefined && { kind: b.kind }),
        ...(b.amount !== undefined && { amount: b.amount }),
        ...(b.expiry !== undefined && { expiry: new Date(b.expiry) }),
        ...(b.limit !== undefined && { limit: b.limit }),
        ...(b.targetGroup !== undefined && { targetGroup: b.targetGroup }),
        ...(b.active !== undefined && { active: b.active }),
        ...(b.tiers !== undefined && { tiers: b.tiers }),
        updatedAt: new Date(),
      })
      .where(eq(schema.discounts.id, id))
      .returning();
    if (!row) return reply.code(404).send({ message: "Not found" });
    return formatDiscount(row);
  });

  // DELETE /discounts/:id (admin)
  app.delete("/discounts/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    await db.delete(schema.discounts).where(eq(schema.discounts.id, id));
    return reply.code(204).send();
  });

  // POST /discounts/validate (public)
  app.post("/discounts/validate", async (req) => {
    const { code, cartTotal } = req.body as { code: string; cartTotal: number };
    const c = (code ?? "").trim().toUpperCase();
    const [d] = await db
      .select()
      .from(schema.discounts)
      .where(eq(schema.discounts.code, c))
      .limit(1);

    if (!d) return { valid: false, amount: 0, reason: "کد یافت نشد" };
    if (!d.active) return { valid: false, amount: 0, reason: "کد غیرفعال است" };
    if (d.expiry && new Date(d.expiry) < new Date()) return { valid: false, amount: 0, reason: "کد منقضی شده" };
    if (d.limit && d.limit > 0 && d.used >= d.limit) return { valid: false, amount: 0, reason: "ظرفیت کد تمام شده" };

    let amount = 0;
    if (d.kind === "fixed") {
      amount = Math.max(0, d.amount);
    } else if (d.kind === "percent") {
      amount = Math.floor((cartTotal * Math.max(0, d.amount)) / 100);
    } else if (d.kind === "percent_by_amount") {
      const tiers = (d.tiers ?? []).filter((t: any) => t.minAmount > 0 && t.percent > 0).sort((a: any, b: any) => a.minAmount - b.minAmount);
      let pct = 0;
      for (const t of tiers as any[]) if (cartTotal >= t.minAmount) pct = t.percent;
      amount = Math.floor((cartTotal * pct) / 100);
    }
    if (amount <= 0) return { valid: false, amount: 0, reason: "مبلغ تخفیف صفر است" };
    return { valid: true, amount, code: formatDiscount(d) };
  });

  // GET /discounts/redemptions (admin)
  app.get("/discounts/redemptions", { preHandler: requireAdmin }, async (req) => {
    const { code } = req.query as { code?: string };
    let query = db.select().from(schema.discountRedemptions);
    if (code) {
      const rows = await db.select().from(schema.discountRedemptions).where(eq(schema.discountRedemptions.code, code)).orderBy(desc(schema.discountRedemptions.createdAt));
      return rows.map((r) => ({
        id: r.id, code: r.code, userPhone: r.userPhone,
        userName: r.userPhone, date: r.createdAt, invoiceAmount: r.amount,
        invoice: r.orderId ?? undefined,
      }));
    }
    const rows = await query.orderBy(desc(schema.discountRedemptions.createdAt));
    return rows.map((r) => ({
      id: r.id, code: r.code, userPhone: r.userPhone,
      userName: r.userPhone, date: r.createdAt, invoiceAmount: r.amount,
      invoice: r.orderId ?? undefined,
    }));
  });
}
