import type { FastifyInstance } from "fastify";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "../db/client.js";
import { orders, products, users } from "../db/schema.js";
import { requireAdmin } from "../lib/auth.js";

export default async function statsRoutes(app: FastifyInstance) {
  /** Counters + a 14-day revenue series for the admin dashboard. */
  app.get("/admin/stats", { preHandler: requireAdmin }, async () => {
    const [counts] = await db
      .select({
        orderCount: sql<number>`count(*)::int`,
        // Cancelled orders are excluded from revenue — they were never money.
        revenue: sql<number>`coalesce(sum(case when ${orders.status} <> 'cancelled' then ${orders.grandTotal} else 0 end), 0)::int`,
        pendingCount: sql<number>`count(*) filter (where ${orders.status} = 'pending')::int`,
      })
      .from(orders);

    const [{ productCount }] = await db
      .select({ productCount: sql<number>`count(*)::int` })
      .from(products)
      .where(eq(products.isActive, true));

    const [{ lowStockCount }] = await db
      .select({ lowStockCount: sql<number>`count(*)::int` })
      .from(products)
      .where(sql`${products.isActive} and ${products.stock} <= 5`);

    const [{ customerCount }] = await db
      .select({ customerCount: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.role, "user"));

    const revenueByDay = await db
      .select({
        day: sql<string>`to_char(date_trunc('day', ${orders.createdAt}), 'YYYY-MM-DD')`,
        total: sql<number>`coalesce(sum(${orders.grandTotal}), 0)::int`,
      })
      .from(orders)
      .where(
        sql`${orders.createdAt} >= now() - interval '14 days' and ${orders.status} <> 'cancelled'`,
      )
      .groupBy(sql`date_trunc('day', ${orders.createdAt})`)
      .orderBy(sql`date_trunc('day', ${orders.createdAt})`);

    const recentOrders = await db.select().from(orders).orderBy(desc(orders.createdAt)).limit(8);

    return {
      orderCount: counts?.orderCount ?? 0,
      revenue: counts?.revenue ?? 0,
      pendingCount: counts?.pendingCount ?? 0,
      productCount,
      lowStockCount,
      customerCount,
      revenueByDay,
      recentOrders,
    };
  });
}
