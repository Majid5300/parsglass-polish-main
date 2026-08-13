import Fastify from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import multipart from "@fastify/multipart";
import staticFiles from "@fastify/static";
import path from "path";
import fs from "fs";
import { env } from "./lib/env.js";

import authRoutes from "./routes/auth.js";
import categoryRoutes from "./routes/categories.js";
import productRoutes from "./routes/products.js";
import orderRoutes from "./routes/orders.js";
import addressRoutes from "./routes/addresses.js";
import userRoutes from "./routes/users.js";
import uploadRoutes from "./routes/uploads.js";
import settingsRoutes from "./routes/settings.js";
import statsRoutes from "./routes/stats.js";

async function main() {
  const app = Fastify({
    logger: env.NODE_ENV === "production" ? true : { transport: undefined },
    // nginx sits in front in Docker, so trust its X-Forwarded-* headers.
    trustProxy: true,
  });

  await app.register(cors, {
    origin: env.CORS_ORIGIN === "*" ? true : env.CORS_ORIGIN.split(",").map((s) => s.trim()),
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type"],
  });

  await app.register(jwt, { secret: env.JWT_SECRET });
  await app.register(multipart, { limits: { fileSize: 20 * 1024 * 1024 } });

  const uploadsDir = path.resolve(env.UPLOADS_DIR);
  fs.mkdirSync(uploadsDir, { recursive: true });
  await app.register(staticFiles, {
    root: uploadsDir,
    prefix: "/uploads/",
    decorateReply: false,
  });

  // Used by the compose healthcheck and by nginx upstream checks.
  app.get("/health", async () => ({ ok: true, uptime: process.uptime() }));

  await app.register(
    async (api) => {
      await api.register(authRoutes);
      await api.register(categoryRoutes);
      await api.register(productRoutes);
      await api.register(orderRoutes);
      await api.register(addressRoutes);
      await api.register(userRoutes);
      await api.register(uploadRoutes);
      await api.register(settingsRoutes);
      await api.register(statsRoutes);
    },
    { prefix: "/api" },
  );

  await app.listen({ host: env.HOST, port: env.PORT });
  app.log.info(`API listening on http://${env.HOST}:${env.PORT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
