import type { FastifyInstance } from "fastify";
import { requireAdmin } from "../lib/auth.js";

// In-memory store for glass-finder visit stats (resets on server restart)
// For production, consider persisting to DB
const visitLog: { date: string; ts: number }[] = [];

export default async function glassFinderRoutes(app: FastifyInstance) {
  // POST /glass-finder/visit (public)
  app.post("/glass-finder/visit", async () => {
    const today = new Date().toISOString().split("T")[0];
    visitLog.push({ date: today, ts: Date.now() });
    // Keep only last 90 days
    const cutoff = Date.now() - 90 * 24 * 3600 * 1000;
    while (visitLog.length && visitLog[0].ts < cutoff) visitLog.shift();
    return { ok: true };
  });

  // GET /glass-finder/stats (admin)
  app.get("/glass-finder/stats", { preHandler: requireAdmin }, async () => {
    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];

    const byDate: Record<string, number> = {};
    for (const v of visitLog) {
      byDate[v.date] = (byDate[v.date] ?? 0) + 1;
    }

    const today = byDate[todayStr] ?? 0;
    const total = visitLog.length;

    // Last 30 days chart
    const chart: { date: string; visits: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const ds = d.toISOString().split("T")[0];
      chart.push({ date: ds, visits: byDate[ds] ?? 0 });
    }

    return { today, total, chart };
  });
}
