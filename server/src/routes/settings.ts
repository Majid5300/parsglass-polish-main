import type { FastifyInstance } from "fastify";
import { eq } from "drizzle-orm";
import { db, schema } from "../db/client.js";
import { requireAdmin } from "../lib/auth.js";

const DEFAULT_SETTINGS = {
  logoUrl: "",
  card: "",
  iban: "",
  cardHolder: "",
  groups: [],
  newModelsHeading: "مدل‌های جدید",
  newModelsUpdatedAt: "",
  productOrder: [],
  productHidden: [],
  lowStockThreshold: 5,
  contact: {
    telegram: { link: "", imageUrl: "" },
    whatsapp: { link: "", imageUrl: "" },
    instagram: { link: "", imageUrl: "" },
    rubika: { link: "", imageUrl: "" },
    phones: [],
  },
  trustBadge: { enabled: false, imageUrl: "", link: "" },
};

async function getOrCreateSettings() {
  let [row] = await db.select().from(schema.settings).where(eq(schema.settings.id, 1)).limit(1);
  if (!row) {
    [row] = await db.insert(schema.settings).values({ id: 1, data: DEFAULT_SETTINGS }).returning();
  }
  return { ...DEFAULT_SETTINGS, ...(row.data as object) };
}

export default async function settingsRoutes(app: FastifyInstance) {
  // GET /settings
  app.get("/settings", async () => {
    return getOrCreateSettings();
  });

  // PUT /settings (admin)
  app.put("/settings", { preHandler: requireAdmin }, async (req) => {
    const patch = req.body as Record<string, unknown>;
    const current = await getOrCreateSettings();
    const merged = { ...current, ...patch };
    await db
      .insert(schema.settings)
      .values({ id: 1, data: merged })
      .onConflictDoUpdate({ target: schema.settings.id, set: { data: merged, updatedAt: new Date() } });
    return merged;
  });
}

// ─── GET /sitemap.xml ─────────────────────────────────────────────────────
// (registered in index.ts separately for no /api prefix)

const SHORT_ID_LEN = 8;
function slugify(input: string): string {
  const s = (input || "")
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/gi, "-")
    .replace(/^-+|-+$/g, "");
  return s.length > 0 ? s : "item";
}
function shortIdOf(id: string): string {
  return (id || "").replace(/-/g, "").slice(0, SHORT_ID_LEN);
}
function productSlug(p: { id: string; name?: string | null; group?: string | null }): string {
  const parts = [p.group ?? "", p.name ?? ""].filter(Boolean).map(slugify).join("-");
  const short = shortIdOf(p.id);
  return parts ? `${parts}-${short}` : short;
}

/**
 * Fixed category landing slugs. Must stay in sync with
 * `src/lib/slug.ts` on the frontend.
 */
const CATEGORY_SLUGS = [
  "iphone",
  "samsung",
  "privacy-glass",
  "ceramic-glass",
  "matte-glass",
];

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function sitemapHandler(_req: any, reply: any) {
  const base = (process.env.PUBLIC_BASE_URL ?? "http://localhost").replace(/\/+$/, "");
  const { db, schema } = await import("../db/client.js");

  const [models, products, articles] = await Promise.all([
    db.select({
      id: schema.models.id,
      name: schema.models.name,
      updatedAt: schema.models.updatedAt,
    }).from(schema.models),
    db.select({
      id: schema.products.id,
      name: schema.products.name,
      group: schema.products.group,
      displayImage: schema.products.displayImage,
      displayOn: schema.products.displayOn,
      updatedAt: schema.products.updatedAt,
    }).from(schema.products),
    db.select({
      slug: schema.articles.slug,
      title: schema.articles.title,
      coverUrl: schema.articles.coverUrl,
      publishedAt: schema.articles.publishedAt,
    }).from(schema.articles).catch(() => [] as any[]),
  ]);

  const now = new Date().toISOString().split("T")[0];
  const fmt = (d: Date | string | null | undefined) =>
    d ? new Date(d).toISOString().split("T")[0] : now;

  type Entry = {
    url: string;
    priority: string;
    changefreq: string;
    lastmod?: string;
    image?: { loc: string; title?: string };
  };

  const staticPages: Entry[] = [
    { url: "/", priority: "1.0", changefreq: "weekly" },
    { url: "/products", priority: "0.9", changefreq: "daily" },
    { url: "/glass-finder", priority: "0.9", changefreq: "weekly" },
    { url: "/about", priority: "0.5", changefreq: "monthly" },
    { url: "/articles", priority: "0.7", changefreq: "weekly" },
  ];

  const categoryPages: Entry[] = CATEGORY_SLUGS.map((slug) => ({
    url: `/category/${slug}`,
    priority: "0.8",
    changefreq: "weekly",
  }));

  // Product URLs use slug form; only include products flagged for display.
  const productUrls: Entry[] = products
    .filter((p: any) => p.displayOn !== false)
    .map((p: any) => {
      const slug = productSlug(p);
      const entry: Entry = {
        url: `/product/${slug}`,
        priority: "0.8",
        changefreq: "weekly",
        lastmod: fmt(p.updatedAt),
      };
      if (p.displayImage) {
        // Absolute URL — image sitemap loc must be crawlable directly.
        const imgLoc = /^https?:/i.test(p.displayImage)
          ? p.displayImage
          : `${base}${p.displayImage.startsWith("/") ? "" : "/"}${p.displayImage}`;
        entry.image = { loc: imgLoc, title: p.name || undefined };
      }
      return entry;
    });

  const modelUrls: Entry[] = models.map((m: any) => ({
    url: `/model/${encodeURIComponent(m.id)}`,
    priority: "0.7",
    changefreq: "weekly",
    lastmod: fmt(m.updatedAt),
  }));

  const articleUrls: Entry[] = (articles || [])
    .filter((a: any) => a.slug)
    .map((a: any) => {
      const entry: Entry = {
        url: `/articles/${a.slug}`,
        priority: "0.6",
        changefreq: "monthly",
        lastmod: fmt(a.publishedAt),
      };
      if (a.coverUrl) {
        const imgLoc = /^https?:/i.test(a.coverUrl)
          ? a.coverUrl
          : `${base}${a.coverUrl.startsWith("/") ? "" : "/"}${a.coverUrl}`;
        entry.image = { loc: imgLoc, title: a.title || undefined };
      }
      return entry;
    });

  const allUrls: Entry[] = [
    ...staticPages,
    ...categoryPages,
    ...productUrls,
    ...modelUrls,
    ...articleUrls,
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${allUrls
  .map((u) => {
    const imageTag = u.image
      ? `\n    <image:image>\n      <image:loc>${xmlEscape(u.image.loc)}</image:loc>${
          u.image.title ? `\n      <image:title>${xmlEscape(u.image.title)}</image:title>` : ""
        }\n    </image:image>`
      : "";
    return `  <url>
    <loc>${base}${u.url}</loc>
    <lastmod>${u.lastmod ?? now}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>${imageTag}
  </url>`;
  })
  .join("\n")}
</urlset>`;

  reply.header("Content-Type", "application/xml");
  return reply.send(xml);
}

