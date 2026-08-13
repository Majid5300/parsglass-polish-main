import type { FastifyInstance } from "fastify";
import { desc } from "drizzle-orm";
import path from "path";
import { db } from "../db/client.js";
import { uploads } from "../db/schema.js";
import { requireAdmin } from "../lib/auth.js";
import { env } from "../lib/env.js";
import { isAllowedImageMime, processImage } from "../lib/images.js";

const MAX_BYTES = 20 * 1024 * 1024;

export default async function uploadRoutes(app: FastifyInstance) {
  /**
   * Admin image upload. Everything goes through sharp, which both normalises
   * the output to webp and acts as a content check: a file that only claims to
   * be an image will fail to decode and never reach disk.
   */
  app.post("/admin/uploads", { preHandler: requireAdmin }, async (req, reply) => {
    const file = await req.file({ limits: { fileSize: MAX_BYTES } });
    if (!file) return reply.code(400).send({ message: "No file uploaded" });

    if (!isAllowedImageMime(file.mimetype)) {
      return reply
        .code(415)
        .send({ message: "Only JPEG, PNG, WebP, AVIF and GIF images are accepted" });
    }

    const buffer = await file.toBuffer();
    if (buffer.byteLength > MAX_BYTES) {
      return reply.code(413).send({ message: "Image is larger than 20MB" });
    }

    let processed;
    try {
      processed = await processImage(buffer, path.resolve(env.UPLOADS_DIR), file.filename);
    } catch (err) {
      req.log.warn({ err }, "image processing failed");
      return reply.code(400).send({ message: "That file could not be read as an image" });
    }

    const url = `${env.PUBLIC_BASE_URL}/uploads/${processed.fileName}`;
    const [row] = await db
      .insert(uploads)
      .values({
        url,
        storagePath: processed.storagePath,
        name: file.filename,
        mime: processed.mime,
        size: processed.size,
        width: processed.width,
        height: processed.height,
      })
      .returning();

    return reply.code(201).send(row);
  });

  app.get("/admin/uploads", { preHandler: requireAdmin }, async () => {
    return db.select().from(uploads).orderBy(desc(uploads.createdAt)).limit(100);
  });
}
