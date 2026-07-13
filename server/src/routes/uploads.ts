import type { FastifyInstance } from "fastify";
import { eq, desc } from "drizzle-orm";
import { db, schema } from "../db/client.js";
import { requireAdmin, requireAuth } from "../lib/auth.js";
import { env } from "../lib/env.js";
import { sanitizeSvg } from "../lib/sanitize-svg.js";
import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// فقط این پسوندها مجازند
const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg"]);
const ALLOWED_FOLDERS = new Set(["logos", "banners", "products", "why-us", "contact", "trust", "articles", "receipts", "misc"]);

export default async function uploadsRoutes(app: FastifyInstance) {
  const uploadsDir = path.resolve(env.UPLOADS_DIR);
  ensureDir(uploadsDir);

  // POST /uploads — upload a file
  app.post("/uploads", { preHandler: requireAdmin }, async (req, reply) => {
    const data = await req.file();
    if (!data) return reply.code(400).send({ message: "No file" });

    // ─── بررسی نوع فایل (فقط تصویر) ──────────────────────────────────
    const ext = path.extname(data.filename).toLowerCase() || ".bin";
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return reply.code(400).send({ message: "فقط فایل‌های تصویری (jpg, png, gif, webp, svg) مجازند" });
    }

    // ─── sanitize نام folder (جلوگیری از path traversal) ─────────────
    const rawFolder = (data.fields?.folder as any)?.value ?? "misc";
    const folder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : "misc";
    const id = randomUUID();
    const filename = `${id}${ext}`;
    const folderDir = path.join(uploadsDir, folder);
    ensureDir(folderDir);
    const storagePath = path.join(folderDir, filename);

    const chunks: Buffer[] = [];
    for await (const chunk of data.file) chunks.push(chunk);
    let buf = Buffer.concat(chunks);

    // ─── Sanitize SVG uploads (strip <script>, event handlers, js: URIs) ──
    if (ext === ".svg") {
      const cleaned = sanitizeSvg(buf.toString("utf8"));
      if (!cleaned) {
        return reply.code(400).send({ message: "فایل SVG معتبر نیست" });
      }
      buf = Buffer.from(cleaned, "utf8");
    }

    fs.writeFileSync(storagePath, buf);

    const relPath = `/uploads/${folder}/${filename}`;
    const publicUrl = env.PUBLIC_BASE_URL ? `${env.PUBLIC_BASE_URL}${relPath}` : relPath;

    const [row] = await db
      .insert(schema.uploads)
      .values({
        id,
        url: publicUrl,
        name: data.filename,
        size: buf.length,
        mime: data.mimetype,
        folder,
        storagePath: relPath,
      })
      .returning();

    return reply.code(201).send({ id: row.id, url: row.url, name: row.name, size: row.size, mime: row.mime });
  });

  // POST /uploads/receipt — آپلود رسید توسط کاربر عادی (فقط folder=receipts)
  app.post("/uploads/receipt", { preHandler: requireAuth }, async (req, reply) => {
    const data = await req.file();
    if (!data) return reply.code(400).send({ message: "No file" });

    const ext = path.extname(data.filename).toLowerCase() || ".bin";
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return reply.code(400).send({ message: "فقط فایل‌های تصویری مجازند" });
    }

    const folder = "receipts";
    const id = randomUUID();
    const filename = `${id}${ext}`;
    const folderDir = path.join(uploadsDir, folder);
    ensureDir(folderDir);
    const storagePath = path.join(folderDir, filename);

    const chunks: Buffer[] = [];
    for await (const chunk of data.file) chunks.push(chunk);
    let buf = Buffer.concat(chunks);

    if (buf.length > 5 * 1024 * 1024) {
      return reply.code(400).send({ message: "حجم فایل نباید بیشتر از ۵ مگابایت باشد" });
    }

    if (ext === ".svg") {
      const cleaned = sanitizeSvg(buf.toString("utf8"));
      if (!cleaned) {
        return reply.code(400).send({ message: "فایل SVG معتبر نیست" });
      }
      buf = Buffer.from(cleaned, "utf8");
    }

    fs.writeFileSync(storagePath, buf);

    const relPath = `/uploads/${folder}/${filename}`;
    const publicUrl = env.PUBLIC_BASE_URL ? `${env.PUBLIC_BASE_URL}${relPath}` : relPath;

    return reply.code(201).send({ url: publicUrl });
  });

  // GET /uploads/library (admin)
  app.get("/uploads/library", { preHandler: requireAdmin }, async () => {
    const rows = await db
      .select()
      .from(schema.uploads)
      .orderBy(desc(schema.uploads.createdAt));
    return rows.map((r) => ({ id: r.id, url: r.url, name: r.name, size: r.size, mime: r.mime }));
  });

  // DELETE /uploads/:id (admin)
  app.delete("/uploads/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [row] = await db.select().from(schema.uploads).where(eq(schema.uploads.id, id)).limit(1);
    if (!row) return reply.code(404).send({ message: "Not found" });

    // Delete file from disk
    try {
      const filePath = path.join(path.resolve(env.UPLOADS_DIR), row.storagePath.replace(/^\/uploads\//, ""));
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch { /* ignore */ }

    await db.delete(schema.uploads).where(eq(schema.uploads.id, id));
    return reply.code(204).send();
  });
}
