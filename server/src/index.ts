import Fastify from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import multipart from "@fastify/multipart";
import staticFiles from "@fastify/static";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { env } from "./lib/env.js";

import authRoutes from "./routes/auth.js";
import otpRoutes from "./routes/otp.js";
import modelsRoutes from "./routes/models.js";
import productsRoutes from "./routes/products.js";
import settingsRoutes from "./routes/settings.js";
import { sitemapHandler } from "./routes/settings.js";
import bannersRoutes from "./routes/banners.js";
import whyUsRoutes from "./routes/whyus.js";
import faqRoutes from "./routes/faq.js";
import newModelsRowsRoutes from "./routes/new-models-rows.js";
import ordersRoutes from "./routes/orders.js";
import usersRoutes from "./routes/users.js";
import discountsRoutes from "./routes/discounts.js";
import notificationsRoutes from "./routes/notifications.js";
import articlesRoutes from "./routes/articles.js";
import uploadsRoutes from "./routes/uploads.js";
import glassFinderRoutes from "./routes/glass-finder.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const app = Fastify({ logger: true });

  await app.register(cors, {
    origin: env.CORS_ORIGIN === "*" ? true : env.CORS_ORIGIN.split(",").map((s) => s.trim()),
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type"],
  });

  await app.register(jwt, { secret: env.JWT_SECRET });

  await app.register(multipart, {
    limits: { fileSize: 20 * 1024 * 1024 }, // 20MB
  });

  // Serve uploaded files statically
  const uploadsDir = path.resolve(env.UPLOADS_DIR);
  await app.register(staticFiles, {
    root: uploadsDir,
    prefix: "/uploads/",
    decorateReply: false,
  });

  // Health check
  app.get("/health", async () => ({ ok: true }));

  // Register all routes under /api prefix
  await app.register(async (api) => {
    await api.register(authRoutes);
    await api.register(otpRoutes);
    await api.register(modelsRoutes);
    await api.register(productsRoutes);
    await api.register(settingsRoutes);
    await api.register(bannersRoutes);
    await api.register(whyUsRoutes);
    await api.register(faqRoutes);
    await api.register(newModelsRowsRoutes);
    await api.register(ordersRoutes);
    await api.register(usersRoutes);
    await api.register(discountsRoutes);
    await api.register(notificationsRoutes);
    await api.register(articlesRoutes);
    await api.register(uploadsRoutes);
    await api.register(glassFinderRoutes);
  }, { prefix: "/api" });

  // sitemap.xml — بدون /api prefix
  app.get("/sitemap.xml", sitemapHandler);

  // robots.txt
  app.get("/robots.txt", async (_, reply) => {
    const base = env.PUBLIC_BASE_URL ?? "http://localhost";
    reply.header("Content-Type", "text/plain");
    return reply.send(
      [
        "User-agent: *",
        "Allow: /",
        "Disallow: /admin",
        "Disallow: /admin/login",
        "Disallow: /auth",
        "Disallow: /profile",
        "Disallow: /cart",
        "Disallow: /payment",
        "",
        `Sitemap: ${base}/sitemap.xml`,
        "",
      ].join("\n"),
    );
  });


  // ─── Serve the built static frontend (SPA) from the same process ───
  // On a locked-down VPS (no Docker, no nginx) the Fastify server also
  // serves the prerendered client bundle. Set FRONTEND_DIR in .env to
  // override; defaults to ../../dist/client relative to this file.
  const frontendDir = env.FRONTEND_DIR
    ? path.resolve(env.FRONTEND_DIR)
    : path.resolve(__dirname, "../../dist/client");
  const indexHtmlPath = path.join(frontendDir, "index.html");
  const hasFrontend = fs.existsSync(indexHtmlPath);

  if (hasFrontend) {
    await app.register(staticFiles, {
      root: frontendDir,
      prefix: "/",
      decorateReply: false,
      wildcard: false,
    });

    // SPA fallback: any non-API, non-uploads GET route returns index.html
    // so client-side routing (TanStack Router) can take over.
    const indexHtml = fs.readFileSync(indexHtmlPath);
    app.setNotFoundHandler((req, reply) => {
      if (
        req.method === "GET" &&
        !req.url.startsWith("/api") &&
        !req.url.startsWith("/uploads") &&
        !req.url.startsWith("/health")
      ) {
        reply.type("text/html; charset=utf-8").send(indexHtml);
        return;
      }
      reply.code(404).send({ error: "Not Found" });
    });
    app.log.info(`Serving static frontend from ${frontendDir}`);
  } else {
    app.log.warn(
      `Frontend build not found at ${frontendDir} — API only. Run "npm run build" in the project root.`,
    );
  }

  await app.listen({ host: env.HOST, port: env.PORT });
  console.log(`Server running on http://${env.HOST}:${env.PORT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
