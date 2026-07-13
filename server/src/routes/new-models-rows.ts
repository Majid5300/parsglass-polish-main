import type { FastifyInstance } from "fastify";
import { asc } from "drizzle-orm";
import { db, schema } from "../db/client.js";
import { requireAdmin } from "../lib/auth.js";

export default async function newModelsRowsRoutes(app: FastifyInstance) {
  app.get("/new-models-rows", async () => {
    const rows = await db
      .select()
      .from(schema.newModelsRows)
      .orderBy(asc(schema.newModelsRows.sortIndex));
    return rows.map((r) => ({ id: r.id, groups: r.groups, models: r.modelsList, sortIndex: r.sortIndex }));
  });

  // PUT /new-models-rows — replace all
  app.put("/new-models-rows", { preHandler: requireAdmin }, async (req) => {
    const { rows } = req.body as { rows: any[] };
    await db.delete(schema.newModelsRows);
    if (rows?.length) {
      await db.insert(schema.newModelsRows).values(
        rows.map((r: any, i: number) => ({
          id: r.id ?? undefined,
          groups: r.groups ?? [],
          modelsList: r.models ?? [],
          sortIndex: i,
        }))
      );
    }
    const result = await db
      .select()
      .from(schema.newModelsRows)
      .orderBy(asc(schema.newModelsRows.sortIndex));
    return result.map((r) => ({ id: r.id, groups: r.groups, models: r.modelsList, sortIndex: r.sortIndex }));
  });
}
