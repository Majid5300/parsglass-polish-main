import "dotenv/config";

/**
 * Typed environment access with a fail-fast guard on the JWT secret.
 *
 * In production a weak/absent secret is fatal — a template that silently boots
 * with a default signing key is a template that ships one to production.
 */
const jwtSecret = process.env.JWT_SECRET ?? "";
const isProd = process.env.NODE_ENV === "production";

if (!jwtSecret || jwtSecret.length < 32) {
  if (isProd) {
    console.error(
      "[FATAL] JWT_SECRET is missing or shorter than 32 chars. Set a strong value in the root .env.",
    );
    process.exit(1);
  }
  console.warn("[WARN] JWT_SECRET is weak — acceptable for local dev, never for production.");
}

if (isProd && !process.env.DATABASE_URL) {
  console.error("[FATAL] DATABASE_URL is not set.");
  process.exit(1);
}

export const env = {
  NODE_ENV: process.env.NODE_ENV ?? "development",
  DATABASE_URL: process.env.DATABASE_URL ?? "",
  JWT_SECRET: jwtSecret || "dev-only-insecure-secret-change-me-please",
  PORT: Number(process.env.PORT ?? 3001),
  HOST: process.env.HOST ?? "0.0.0.0",
  CORS_ORIGIN: process.env.CORS_ORIGIN ?? "*",
  UPLOADS_DIR: process.env.UPLOADS_DIR ?? "uploads",
  /** Absolute origin used to build public URLs for uploaded files. */
  PUBLIC_BASE_URL: (process.env.PUBLIC_BASE_URL ?? "").replace(/\/+$/, ""),
  ADMIN_PHONE: process.env.ADMIN_PHONE ?? "",
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD ?? "",
  /** Flat shipping fee applied at checkout, in Toman. */
  SHIPPING_FLAT_RATE: Number(process.env.SHIPPING_FLAT_RATE ?? 45000),
  /** Order subtotal above which shipping is free, in Toman. 0 disables it. */
  FREE_SHIPPING_THRESHOLD: Number(process.env.FREE_SHIPPING_THRESHOLD ?? 2000000),
  /** Skip the demo catalog when seeding a real store. */
  SEED_DEMO_DATA: (process.env.SEED_DEMO_DATA ?? "true") !== "false",
};
