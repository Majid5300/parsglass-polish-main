import type { FastifyInstance } from "fastify";
import { and, desc, eq, ilike, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client.js";
import { orderItems, orders, productVariants, products, users } from "../db/schema.js";
import type { AddressSnapshot } from "../db/schema.js";
import { requireAdmin, requireAuth } from "../lib/auth.js";
import { paginate, paginationSchema } from "../lib/pagination.js";
import { initiatePayment } from "../lib/payment.js";
import { env } from "../lib/env.js";

export const ORDER_STATUSES = [
  "pending",
  "paid",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
] as const;

const addressSchema = z.object({
  recipient: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(1).max(20),
  province: z.string().trim().max(80).default(""),
  city: z.string().trim().max(80).default(""),
  postalCode: z.string().trim().max(20).default(""),
  line1: z.string().trim().min(1).max(400),
});

const checkoutSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        variantId: z.string().uuid().nullable().optional(),
        quantity: z.number().int().min(1).max(9999),
      }),
    )
    .min(1)
    .max(100),
  shippingAddress: addressSchema,
  note: z.string().max(1000).optional(),
});

/** `SHOP-<base36 time>-<4 random>` — short, sortable, and human-readable. */
function makeOrderNumber(): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.floor(Math.random() * 36 ** 4)
    .toString(36)
    .toUpperCase()
    .padStart(4, "0");
  return `SHOP-${stamp}-${rand}`;
}

export default async function orderRoutes(app: FastifyInstance) {
  /**
   * Checkout. Prices, names and stock are all resolved server-side from the
   * database — the client only supplies ids and quantities, so a tampered cart
   * payload can never set its own prices.
   */
  app.post("/orders", { preHandler: requireAuth }, async (req, reply) => {
    const parsed = checkoutSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: parsed.error.issues[0]?.message ?? "Invalid order" });
    }
    const { items, shippingAddress, note } = parsed.data;
    const phone = req.currentUser!.phone;

    const productRows = await db
      .select()
      .from(products)
      .where(
        inArray(
          products.id,
          items.map((i) => i.productId),
        ),
      );
    const productById = new Map(productRows.map((p) => [p.id, p]));

    const variantIds = items.map((i) => i.variantId).filter(Boolean) as string[];
    const variantRows = variantIds.length
      ? await db.select().from(productVariants).where(inArray(productVariants.id, variantIds))
      : [];
    const variantById = new Map(variantRows.map((v) => [v.id, v]));

    const lines: (typeof orderItems.$inferInsert)[] = [];
    let subtotal = 0;

    for (const item of items) {
      const product = productById.get(item.productId);
      if (!product || !product.isActive) {
        return reply.code(400).send({ message: "A product in your cart is no longer available" });
      }
      const variant = item.variantId ? variantById.get(item.variantId) : undefined;
      if (item.variantId && (!variant || variant.productId !== product.id)) {
        return reply.code(400).send({ message: "Invalid variant selection" });
      }
      if (item.quantity < product.minOrder) {
        return reply
          .code(400)
          .send({ message: `${product.name} has a minimum order of ${product.minOrder}` });
      }
      const available = variant ? variant.stock : product.stock;
      if (available < item.quantity) {
        return reply.code(409).send({ message: `${product.name} does not have enough stock` });
      }

      const unitPrice = product.price + (variant?.priceDelta ?? 0);
      const lineTotal = unitPrice * item.quantity;
      subtotal += lineTotal;

      lines.push({
        orderId: "", // filled in inside the transaction
        productId: product.id,
        variantId: variant?.id ?? null,
        productName: product.name,
        variantName: variant?.name ?? "",
        sku: variant?.sku || product.sku,
        imageUrl: product.images[0] ?? null,
        unitPrice,
        quantity: item.quantity,
        lineTotal,
      });
    }

    const shippingTotal =
      env.FREE_SHIPPING_THRESHOLD > 0 && subtotal >= env.FREE_SHIPPING_THRESHOLD
        ? 0
        : env.SHIPPING_FLAT_RATE;
    const grandTotal = subtotal + shippingTotal;

    // One transaction: order + items + stock decrements either all land or
    // none do, so a mid-checkout failure can't leave phantom stock movements.
    let created: typeof orders.$inferSelect;
    try {
      created = await db.transaction(async (tx) => {
        const [order] = await tx
          .insert(orders)
          .values({
            orderNumber: makeOrderNumber(),
            userPhone: phone,
            status: "pending",
            paymentStatus: "unpaid",
            subtotal,
            shippingTotal,
            grandTotal,
            shippingAddress: shippingAddress as AddressSnapshot,
            note: note ?? "",
          })
          .returning();

        await tx.insert(orderItems).values(lines.map((l) => ({ ...l, orderId: order.id })));

        for (const item of items) {
          if (item.variantId) {
            await tx
              .update(productVariants)
              .set({ stock: sql`${productVariants.stock} - ${item.quantity}` })
              .where(eq(productVariants.id, item.variantId));
          }
          await tx
            .update(products)
            .set({ stock: sql`${products.stock} - ${item.quantity}` })
            .where(eq(products.id, item.productId));
        }
        return order;
      });
    } catch (err) {
      req.log.error({ err }, "checkout failed");
      return reply.code(500).send({ message: "Could not place the order" });
    }

    const payment = await initiatePayment({
      orderId: created.id,
      orderNumber: created.orderNumber,
      amount: created.grandTotal,
    });
    await db.update(orders).set({ paymentRef: payment.reference }).where(eq(orders.id, created.id));

    return reply.code(201).send({ order: { ...created, paymentRef: payment.reference }, payment });
  });

  app.get("/orders", { preHandler: requireAuth }, async (req, reply) => {
    const parsed = paginationSchema.safeParse(req.query);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid query" });
    const { page, perPage } = parsed.data;
    const phone = req.currentUser!.phone;

    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.userPhone, phone))
      .orderBy(desc(orders.createdAt))
      .limit(perPage)
      .offset((page - 1) * perPage);

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(orders)
      .where(eq(orders.userPhone, phone));

    return paginate(rows, count, page, perPage);
  });

  app.get("/orders/:id", { preHandler: requireAuth }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const isAdmin = req.currentUser!.role === "admin";

    const [order] = await db
      .select()
      .from(orders)
      .where(
        isAdmin
          ? eq(orders.id, id)
          : and(eq(orders.id, id), eq(orders.userPhone, req.currentUser!.phone)),
      )
      .limit(1);
    if (!order) return reply.code(404).send({ message: "Order not found" });

    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    return { ...order, items };
  });

  // ─────────────────────────── admin ───────────────────────────

  app.get("/admin/orders", { preHandler: requireAdmin }, async (req, reply) => {
    const schema = paginationSchema.extend({
      status: z.enum(ORDER_STATUSES).optional(),
      q: z.string().trim().max(120).optional(),
    });
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid query" });
    const { page, perPage, status, q } = parsed.data;

    const filters = [];
    if (status) filters.push(eq(orders.status, status));
    if (q) filters.push(ilike(orders.orderNumber, `%${q}%`));
    const where = filters.length ? and(...filters) : undefined;

    const rows = await db
      .select()
      .from(orders)
      .where(where)
      .orderBy(desc(orders.createdAt))
      .limit(perPage)
      .offset((page - 1) * perPage);

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(orders)
      .where(where);

    return paginate(rows, count, page, perPage);
  });

  app.patch("/admin/orders/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const schema = z.object({
      status: z.enum(ORDER_STATUSES).optional(),
      paymentStatus: z.enum(["unpaid", "paid", "refunded"]).optional(),
      note: z.string().max(1000).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid input" });

    const [row] = await db
      .update(orders)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(orders.id, id))
      .returning();
    if (!row) return reply.code(404).send({ message: "Order not found" });
    return row;
  });

  /** Customer contact details for the admin order detail page. */
  app.get("/admin/orders/:id/customer", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
    if (!order) return reply.code(404).send({ message: "Order not found" });
    const [user] = await db.select().from(users).where(eq(users.phone, order.userPhone)).limit(1);
    return user
      ? { phone: user.phone, name: user.name, email: user.email }
      : { phone: order.userPhone, name: "", email: null };
  });
}
