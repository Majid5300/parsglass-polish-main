import "dotenv/config";

const jwtSecret = process.env.JWT_SECRET ?? "";
if (!jwtSecret || jwtSecret === "dev-insecure-secret-change-me" || jwtSecret.length < 32) {
  if (process.env.NODE_ENV === "production") {
    console.error("[FATAL] JWT_SECRET is not set or is insecure. Set a strong secret in .env");
    process.exit(1);
  } else {
    console.warn("[WARN] JWT_SECRET is weak — OK for dev, NOT for production");
  }
}

export const env = {
  DATABASE_URL: process.env.DATABASE_URL ?? "",
  JWT_SECRET: jwtSecret || "dev-insecure-secret-change-me",
  PORT: Number(process.env.PORT ?? 3001),
  HOST: process.env.HOST ?? "0.0.0.0",
  CORS_ORIGIN: process.env.CORS_ORIGIN ?? "*",
  UPLOADS_DIR: process.env.UPLOADS_DIR ?? "uploads",
  PUBLIC_BASE_URL: process.env.PUBLIC_BASE_URL ?? "",
  // Directory of the built static frontend (dist/client). Empty = auto-detect.
  FRONTEND_DIR: process.env.FRONTEND_DIR ?? "",
};