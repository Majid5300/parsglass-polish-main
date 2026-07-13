import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq, sql } from "drizzle-orm";
import pg from "pg";
import * as schema from "../db/schema.js";
import bcrypt from "bcryptjs";

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema });

const phone = process.env.ADMIN_PHONE ?? "";
const password = process.env.ADMIN_PASSWORD ?? "";

if (!phone || !password) {
  console.error("Set ADMIN_PHONE and ADMIN_PASSWORD in .env");
  process.exit(1);
}

function bannerSvg(title: string, subtitle: string, from = "#0ea5e9", to = "#4f46e5") {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="1600" height="900" fill="url(#g)"/><circle cx="420" cy="240" r="280" fill="rgba(255,255,255,.14)"/><text x="800" y="430" text-anchor="middle" direction="rtl" font-family="Tahoma,Arial" font-size="64" font-weight="700" fill="white">${title}</text><text x="800" y="515" text-anchor="middle" direction="rtl" font-family="Tahoma,Arial" font-size="34" fill="rgba(255,255,255,.86)">${subtitle}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

async function upsertUser(phone: string, password: string, role: "admin" | "user", name = "", family = "") {
  const hash = await bcrypt.hash(password, 10);
  await db.insert(schema.users).values({ phone, name, family, passwordHash: hash, role })
    .onConflictDoUpdate({ target: schema.users.phone, set: { passwordHash: hash, role, name, family } });
}

await upsertUser(phone, password, "admin", "Admin", "");
await upsertUser("09120000000", "1234", "user", "کاربر", "تست");

const [settingsRow] = await db.select().from(schema.settings).where(eq(schema.settings.id, 1)).limit(1);
const current = (settingsRow?.data ?? {}) as Record<string, any>;
const mergedSettings = {
  logoUrl: current.logoUrl ?? "",
  card: current.card ?? "پارس گلس؛ عرضه‌کننده تخصصی گلس و محافظ صفحه موبایل برای همکاران سراسر کشور.",
  iban: current.iban ?? "",
  groups: Array.isArray(current.groups) && current.groups.length ? current.groups : ["معمولی", "مات", "پرایوسی"],
  newModelsHeading: current.newModelsHeading ?? "مشابه و به‌روزترین مدل‌های گلس را از ما بخواهید",
  newModelsUpdatedAt: current.newModelsUpdatedAt ?? "",
  productOrder: current.productOrder ?? [],
  productHidden: current.productHidden ?? [],
  lowStockThreshold: current.lowStockThreshold ?? 5,
  contact: current.contact ?? {
    telegram: { link: "", imageUrl: "" }, whatsapp: { link: "", imageUrl: "" }, instagram: { link: "", imageUrl: "" }, rubika: { link: "", imageUrl: "" }, phones: []
  },
  trustBadge: current.trustBadge ?? { enabled: false, imageUrl: "", link: "" },
};
await db.insert(schema.settings).values({ id: 1, data: mergedSettings })
  .onConflictDoUpdate({ target: schema.settings.id, set: { data: mergedSettings, updatedAt: new Date() } });

const [{ count: bannerCount }] = await db.select({ count: sql<number>`count(*)::int` }).from(schema.banners);
if (bannerCount === 0) {
  await db.insert(schema.banners).values([
    { imageUrl: bannerSvg("گلس‌های پرمیوم با گارانتی کیفیت", "محافظ صفحه نمایش برای تمامی برندها", "#0ea5e9", "#7c3aed"), link: "#products", sortIndex: 0 },
    { imageUrl: bannerSvg("تخفیف ویژه خرید عمده", "بهترین قیمت برای همکاران و فروشندگان", "#10b981", "#0284c7"), link: "#products", sortIndex: 1 },
    { imageUrl: bannerSvg("گلس مات، پرایوسی، نانو", "تنوع کامل برای هر سلیقه و نیاز", "#d946ef", "#4f46e5"), link: "#products", sortIndex: 2 },
  ]);
}

const [{ count: whyCount }] = await db.select({ count: sql<number>`count(*)::int` }).from(schema.whyUs);
if (whyCount === 0) {
  await db.insert(schema.whyUs).values([
    { title: "کیفیت تضمینی", text: "تمامی محصولات دارای گارانتی کیفیت هستند", imageUrl: "", sortIndex: 0 },
    { title: "ارسال سریع", text: "ارسال به سراسر کشور در کمتر از ۴۸ ساعت", imageUrl: "", sortIndex: 1 },
    { title: "قیمت عمده", text: "بهترین قیمت برای خریدهای عمده همکاران", imageUrl: "", sortIndex: 2 },
  ]);
}

const [{ count: rowCount }] = await db.select({ count: sql<number>`count(*)::int` }).from(schema.newModelsRows);
if (rowCount === 0) {
  await db.insert(schema.newModelsRows).values([
    { groups: ["معمولی"], modelsList: ["Redmi 13C / Poco C65", "A15 / A16 / A25", "Poco X3 / Poco X6"], sortIndex: 0 },
    { groups: ["مات"], modelsList: ["iPhone 15 / 15 Pro", "Galaxy S24 / S24+", "Pixel 8 / 8 Pro"], sortIndex: 1 },
    { groups: ["پرایوسی"], modelsList: ["iPhone 14 / 14 Pro", "Galaxy A54 / A34", "Honor X9 / X8"], sortIndex: 2 },
  ]);
}

const [{ count: articleCount }] = await db.select({ count: sql<number>`count(*)::int` }).from(schema.articles);
if (articleCount === 0) {
  await db.insert(schema.articles).values([
    { slug: "glass-types-guide", title: "راهنمای انواع گلس موبایل", excerpt: "تفاوت گلس‌های مختلف را بشناسید و بهترین انتخاب را داشته باشید.", body: "گلس‌های موبایل در انواع مختلفی از جمله گلس شیشه‌ای، گلس سرامیکی و فیلم‌های نانو تولید می‌شوند. هر کدام ویژگی‌های خاص خود را دارند.", coverUrl: null },
    { slug: "screen-protector-care", title: "نگه‌داری از محافظ صفحه", excerpt: "با رعایت چند نکته ساده عمر گلس موبایل خود را افزایش دهید.", body: "برای افزایش عمر گلس موبایل از تمیز کردن آن با دستمال نرم و خشک استفاده کنید. از قرار دادن موبایل در کنار اشیاء تیز خودداری نمایید.", coverUrl: null },
  ]);
}

console.log(`Admin user created/updated: ${phone}`);
console.log("Test user created/updated: 09120000000 / 1234");
console.log("Default public content seeded when missing.");
await pool.end();
