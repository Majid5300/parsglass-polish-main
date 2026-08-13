/**
 * Creates or promotes an admin account from ADMIN_PHONE / ADMIN_PASSWORD.
 *
 * The seed already does this on container start; this script exists for the
 * "I need a second admin" and "I locked myself out" cases, where you can set
 * the two env vars inline:
 *
 *   ADMIN_PHONE=09120000001 ADMIN_PASSWORD=... npm run create-admin
 */
import "dotenv/config";
import { eq } from "drizzle-orm";
import { db, pool } from "../db/client.js";
import { users } from "../db/schema.js";
import { hashPassword } from "../lib/auth.js";
import { env } from "../lib/env.js";

async function main() {
  const phone = env.ADMIN_PHONE;
  const password = env.ADMIN_PASSWORD;

  if (!phone || !password) {
    console.error("[create-admin] ADMIN_PHONE and ADMIN_PASSWORD must both be set.");
    process.exit(1);
  }
  if (password.length < 8) {
    console.error("[create-admin] ADMIN_PASSWORD must be at least 8 characters.");
    process.exit(1);
  }

  const passwordHash = await hashPassword(password);
  const [existing] = await db.select().from(users).where(eq(users.phone, phone)).limit(1);

  if (existing) {
    await db
      .update(users)
      .set({ role: "admin", passwordHash, blocked: false })
      .where(eq(users.phone, phone));
    console.log(`[create-admin] updated ${phone} → admin (password reset)`);
  } else {
    await db.insert(users).values({ phone, name: "Store Admin", role: "admin", passwordHash });
    console.log(`[create-admin] created admin ${phone}`);
  }
}

main()
  .then(() => pool.end())
  .catch(async (err) => {
    console.error("[create-admin] failed:", err);
    await pool.end();
    process.exit(1);
  });
