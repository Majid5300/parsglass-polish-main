/**
 * Applies pending Drizzle migrations from ./drizzle.
 *
 * Runs automatically as the first step of the backend container's CMD, so a
 * fresh `docker compose up -d --build` produces a fully migrated database with
 * no manual server-side command. Safe to run repeatedly — drizzle tracks
 * applied migrations in its own table.
 */
import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  console.error("[migrate] DATABASE_URL is not set — aborting.");
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

// Resolves to <server>/drizzle from both src/ (tsx) and dist/ (compiled).
const migrationsFolder = path.resolve(__dirname, "../../drizzle");

console.log(`[migrate] applying migrations from ${migrationsFolder}`);
await migrate(db, { migrationsFolder });
console.log("[migrate] done");
await pool.end();
