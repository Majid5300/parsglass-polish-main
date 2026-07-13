import type { FastifyInstance } from "fastify";
import { eq, desc, and } from "drizzle-orm";
import { db, schema } from "../db/client.js";
import { requireAdmin, requireAuth } from "../lib/auth.js";

async function getOrderFull(id: string) {
  const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, id)).limit(1);
  if (!o) return null;
  const items = await db.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, id));
  return {
    ...o,
    items: items.map((i) => ({
      productId: i.productId ?? "",
      modelId: i.modelId ?? "",
      productName: i.productName ?? "",
      modelName: i.modelName ?? "",
      quantity: i.quantity,
      unitPrice: i.unitPrice,
    })),
  };
}

export default async function ordersRoutes(app: FastifyInstance) {

  app.get("/orders", { preHandler: requireAuth }, async (req) => {
    const q = req.query as { userPhone?: string; status?: string };
    const isAdmin = req.user!.role === "admin";

    const conditions = [];

    if (isAdmin) {
      if (q.userPhone) conditions.push(eq(schema.orders.userPhone, q.userPhone));
      if (q.status) conditions.push(eq(schema.orders.status, q.status));
    } else {
      conditions.push(eq(schema.orders.userPhone, req.user!.phone));
      if (q.status) conditions.push(eq(schema.orders.status, q.status));
    }

    const rows = await db
      .select()
      .from(schema.orders)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(schema.orders.createdAt));

    const results = await Promise.all(rows.map((o) => getOrderFull(o.id)));
    return results.filter(Boolean);
  });

  // ─── Whether the current user has an order awaiting admin review ─────────
  app.get("/orders/has-pending", { preHandler: requireAuth }, async (req) => {
    const [existing] = await db
      .select({ id: schema.orders.id })
      .from(schema.orders)
      .where(
        and(
          eq(schema.orders.userPhone, req.user!.phone),
          eq(schema.orders.status, "pending"),
        ),
      )
      .limit(1);
    return { hasPending: !!existing, orderId: existing?.id ?? null };
  });

  app.get("/orders/:id", { preHandler: requireAuth }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const o = await getOrderFull(id);
    if (!o) return reply.code(404).send({ message: "Not found" });

    if (req.user!.role !== "admin" && o.userPhone !== req.user!.phone) {
      return reply.code(403).send({ message: "Forbidden" });
    }
    return o;
  });

  app.post("/orders", { preHandler: requireAuth }, async (req, reply) => {
    const b = req.body as any;

    const userPhone = req.user!.phone;

    // ─── Block a new order while a previous one is still pending review ────
    const [existingPending] = await db
      .select({ id: schema.orders.id })
      .from(schema.orders)
      .where(
        and(
          eq(schema.orders.userPhone, userPhone),
          eq(schema.orders.status, "pending"),
        ),
      )
      .limit(1);
    if (existingPending) {
      return reply.code(400).send({
        code: "PENDING_ORDER_EXISTS",
        message:
          "شما یک سفارش در انتظار بررسی مدیر دارید. لطفاً تا تعیین وضعیت آن، سفارش جدید ثبت نکنید.",
        pendingOrderId: existingPending.id,
      });
    }

    let total = 0;
    const resolvedItems: {
      productId: string;
      modelId: string | null;
      productName: string;
      modelName: string;
      quantity: number;
      unitPrice: number;
    }[] = [];

    if (b.items?.length) {
      for (const item of b.items) {
        const [product] = await db
          .select()
          .from(schema.products)
          .where(eq(schema.products.id, item.productId))
          .limit(1);

        if (!product) continue;

        let unitPrice = product.salePrice;
        let modelName = "";
        if (item.modelId) {
          const [adj] = await db
            .select()
            .from(schema.priceAdjustments)
            .where(
              and(
                eq(schema.priceAdjustments.productId, item.productId),
                eq(schema.priceAdjustments.modelId, item.modelId),
              ),
            )
            .limit(1);
          if (adj) unitPrice += adj.amount;

          const [model] = await db
            .select({ name: schema.models.name })
            .from(schema.models)
            .where(eq(schema.models.id, item.modelId))
            .limit(1);
          modelName = model?.name ?? "";
        }

        const qty = Math.max(1, parseInt(item.quantity) || 1);
        total += unitPrice * qty;
        resolvedItems.push({
          productId: item.productId,
          modelId: item.modelId ?? null,
          productName: product.name,
          modelName,
          quantity: qty,
          unitPrice,
        });
      }
    }

    let discountAmount = 0;
    let discountCode: string | null = null;
    if (b.discountCode) {
      const [d] = await db
        .select()
        .from(schema.discounts)
        .where(eq(schema.discounts.code, b.discountCode.toUpperCase()))
        .limit(1);

      if (d && d.active && (!d.expiry || new Date(d.expiry) > new Date())) {
        if (d.kind === "fixed") discountAmount = d.amount;
        else if (d.kind === "percent") discountAmount = Math.floor((total * d.amount) / 100);
        discountCode = d.code;
        await db.update(schema.discounts).set({ used: d.used + 1 }).where(eq(schema.discounts.id, d.id));
      }
    }

    const finalTotal = Math.max(0, total - discountAmount);

    const [user] = await db.select().from(schema.users).where(eq(schema.users.phone, userPhone)).limit(1);
    const [o] = await db
      .insert(schema.orders)
      .values({
        userPhone,
        total: finalTotal,
        discountCode,
        discountAmount,
        status: "pending",
        trackingCode: "",
        receiptUrl: b.receiptUrl ?? null,
        userName: user ? `${user.name ?? ""} ${user.family ?? ""}`.trim() : "",
        userAddress: b.userAddress ?? user?.address ?? "",
      })
      .returning();

    if (resolvedItems.length) {
      await db.insert(schema.orderItems).values(
        resolvedItems.map((item) => ({
          orderId: o.id,
          ...item,
        })),
      );
    }

    return reply.code(201).send(await getOrderFull(o.id));
  });

  app.patch("/orders/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const b = req.body as { status?: string; trackingCode?: string };
    const [o] = await db
      .update(schema.orders)
      .set({
        ...(b.status !== undefined && { status: b.status }),
        ...(b.trackingCode !== undefined && { trackingCode: b.trackingCode }),
        updatedAt: new Date(),
      })
      .where(eq(schema.orders.id, id))
      .returning();
    if (!o) return reply.code(404).send({ message: "Not found" });
    return getOrderFull(id);
  });
}
