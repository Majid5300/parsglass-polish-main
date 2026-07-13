/**
 * URL slug helpers.
 *
 * Product URLs are human-readable: e.g. `/product/glass-iphone-15-matte-a3f2b891`.
 * The final dash-delimited token is always the first 8 chars of the product UUID
 * so we can resolve a slug back to a product without any extra database lookup
 * on top of the already-cached `/products` list.
 */
import type { Product } from "./api/types";

const SHORT_ID_LEN = 8;

/** Normalize a string for use inside a URL slug. */
export function slugify(input: string): string {
  const s = (input || "")
    .toString()
    .trim()
    .toLowerCase()
    // keep letters, digits, arabic/persian range, then collapse whitespace/other to dashes
    .replace(/[^a-z0-9\u0600-\u06FF]+/gi, "-")
    .replace(/^-+|-+$/g, "");
  return s.length > 0 ? s : "item";
}

export function shortIdOf(id: string): string {
  return (id || "").replace(/-/g, "").slice(0, SHORT_ID_LEN);
}

/** Build a product slug: `<group>-<name>-<short-id>`. */
export function slugForProduct(p: Pick<Product, "id" | "name" | "group">): string {
  const parts = [p.group, p.name].filter(Boolean).map(slugify).join("-");
  const short = shortIdOf(p.id);
  return parts ? `${parts}-${short}` : short;
}

/** Resolve a slug (or bare UUID) back to a product from a known list. */
export function resolveProductSlug<T extends Pick<Product, "id" | "name" | "group">>(
  slugOrId: string,
  products: T[],
): T | undefined {
  if (!slugOrId) return undefined;
  // exact UUID match wins first (back-compat)
  const exact = products.find((p) => p.id === slugOrId);
  if (exact) return exact;
  // otherwise match by short id (last dash-token) then confirm the slug matches
  const parts = slugOrId.split("-");
  const short = parts[parts.length - 1] || "";
  const byShort = products.filter((p) => shortIdOf(p.id) === short);
  if (byShort.length === 1) return byShort[0];
  // multiple collisions — pick the one whose full slug matches
  return byShort.find((p) => slugForProduct(p) === slugOrId) || byShort[0];
}

/** Category landing slug config. Kept in sync with `src/routes/category.$cat.tsx`. */
export type CategoryDef = {
  slug: string;
  title: string;
  description: string;
  heading: string;
  /** Product matcher: return true when `p` should appear on this landing page. */
  match: (p: Pick<Product, "group" | "name">) => boolean;
};

const norm = (s: string) => (s || "").toString().toLowerCase();

export const CATEGORY_LANDINGS: CategoryDef[] = [
  {
    slug: "iphone",
    title: "گلس و محافظ صفحه آیفون | خرید عمده — پارس گلس",
    description:
      "لیست کامل گلس، محافظ صفحه و لنز دوربین مناسب گوشی‌های آیفون iPhone به قیمت عمده — پارس گلس.",
    heading: "گلس آیفون",
    match: (p) => /iphone|آیفون/i.test(norm(p.name)),
  },
  {
    slug: "samsung",
    title: "گلس و محافظ صفحه سامسونگ | خرید عمده — پارس گلس",
    description:
      "خرید عمده گلس، محافظ صفحه و لنز دوربین مناسب گوشی‌های سامسونگ Samsung Galaxy — پارس گلس.",
    heading: "گلس سامسونگ",
    match: (p) => /samsung|galaxy|سامسونگ/i.test(norm(p.name)),
  },
  {
    slug: "privacy-glass",
    title: "گلس پرایوسی موبایل | خرید عمده — پارس گلس",
    description:
      "خرید عمده گلس پرایوسی (Privacy) با حفظ حریم شخصی — تمام مدل‌های آیفون و سامسونگ در پارس گلس.",
    heading: "گلس پرایوسی",
    match: (p) => /privacy|پرایوسی/i.test(norm(p.group)) || /privacy|پرایوسی/i.test(norm(p.name)),
  },
  {
    slug: "ceramic-glass",
    title: "گلس سرامیکی موبایل | خرید عمده — پارس گلس",
    description:
      "خرید عمده گلس سرامیکی منعطف و مقاوم (Ceramic) برای همه مدل‌های موبایل — پارس گلس.",
    heading: "گلس سرامیکی",
    match: (p) => /ceramic|سرامیک/i.test(norm(p.group)) || /ceramic|سرامیک/i.test(norm(p.name)),
  },
  {
    slug: "matte-glass",
    title: "گلس مات موبایل | خرید عمده — پارس گلس",
    description:
      "خرید عمده گلس مات (Matte) ضد اثر انگشت برای همه مدل‌های آیفون و اندروید — پارس گلس.",
    heading: "گلس مات",
    match: (p) => /matte|مات/i.test(norm(p.group)) || /matte|مات/i.test(norm(p.name)),
  },
];

export function findCategory(slug: string): CategoryDef | undefined {
  return CATEGORY_LANDINGS.find((c) => c.slug === slug);
}
