// ─────────────────────────────────────────────────────────────────────────────
// admin-store.ts  –  localStorage data layer (pre-Supabase)
// TODO: replace all get/save functions with Supabase queries
// ─────────────────────────────────────────────────────────────────────────────

// ── Local types ───────────────────────────────────────────────────────────────
export type PriceAdjustment = { modelId: string; amount: number };
export type ModelKind = "glass" | "lens";
export type ModelCategory = "iphone" | "samsung_xiaomi" | "curved";
export type DiscountKind = "percent" | "fixed" | "percent_by_amount";

export interface DiscountTier {
  minAmount: number;
  percent: number;
}

export interface DiscountCode {
  id: string;
  code: string;
  kind: DiscountKind;
  amount: number;
  expiry: string;
  limit: number;
  used: number;
  targetGroup: "all" | "active" | "new";
  active: boolean;
  tiers: DiscountTier[];
  createdAt: string;
  updatedAt: string;
}

export interface ModelEntry {
  id: string;
  name: string;
  brand: string;
  category: ModelCategory;
  kind: ModelKind;
  similar: string[];
  sortIndex: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminProduct {
  id: string;
  group: string;
  name: string;
  purchasePrice: number;
  salePrice: number;
  description: string;
  displayImage?: string | null;
  images: string[];
  models: { modelId: string; inventory: number }[];
  minOrder?: number;
  displayOn?: boolean;
  sortIndex?: number;
  priceAdjustments?: PriceAdjustment[];
  createdAt: string;
  updatedAt: string;
}

export interface RegisteredUser {
  phone: string;
  name: string;
  family: string;
  address?: string;
  joinedAt: string;
  blocked?: boolean;
}

export interface LibraryImage {
  id: string;
  dataUrl: string;
  name?: string;
  size?: number;
}

export interface WhyUsItem {
  id: string;
  imageId?: string;
  title?: string;
  text: string;
  sortIndex: number;
}

export interface FaqItem {
  id: string;
  q: string;
  a: string;
  sortIndex: number;
}

export interface ContactChannel {
  link: string;
  imageUrl: string;
}

export interface ContactSettings {
  telegram: ContactChannel;
  whatsapp: ContactChannel;
  instagram: ContactChannel;
  rubika: ContactChannel;
  phones: string[];
}

export interface TrustBadge {
  enabled: boolean;
  imageUrl: string;
  link: string;
}

export interface BannerItem {
  id: string;
  imageId: string;
  link: string;
  sortIndex: number;
}

export interface NewModelsRow {
  id: string;
  groups: string[];
  models: string[];
}

export interface AboutSettings {
  mainText: string;
  whyUs: WhyUsItem[];
  faq: FaqItem[];
}

export interface SiteSettings {
  logoUrl: string;
  logoImageId: string;
  card: string;
  iban: string;
  groups: string[];
  newModelsHeading: string;
  newModelsUpdatedAt: string;
  newModelsRows: NewModelsRow[];
  productOrder: string[];
  productHidden: string[];
  lowStockThreshold: number;
  banners: BannerItem[];
  contact: ContactSettings;
  trustBadge: TrustBadge;
  about: AboutSettings;
}

// ── Storage keys ──────────────────────────────────────────────────────────────
const KEYS = {
  SETTINGS:  "parsglass_settings_v1",
  PRODUCTS:  "parsglass_products_v2",
  MODELS:    "parsglass_models_v1",
  USERS:     "parsglass_users_v1",
  DISCOUNTS: "parsglass_discounts_v1",
  LIBRARY:   "parsglass_library_v1",
} as const;

function ls<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function lsSet(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event("admin-updated"));
}

// ── Default values ────────────────────────────────────────────────────────────
const DEFAULT_SETTINGS: SiteSettings = {
  logoUrl: "",
  logoImageId: "",
  card: "",
  iban: "",
  groups: [],
  newModelsHeading: "مدل‌های جدید",
  newModelsUpdatedAt: "",
  newModelsRows: [],
  productOrder: [],
  productHidden: [],
  lowStockThreshold: 5,
  banners: [],
  contact: {
    telegram:  { link: "", imageUrl: "" },
    whatsapp:  { link: "", imageUrl: "" },
    instagram: { link: "", imageUrl: "" },
    rubika:    { link: "", imageUrl: "" },
    phones: [],
  },
  trustBadge: { enabled: false, imageUrl: "", link: "" },
  about: {
    mainText: "",
    whyUs: [],
    faq: [],
  },
};

// ── Settings ──────────────────────────────────────────────────────────────────
export function getSettings(): SiteSettings {
  // TODO: replace with Supabase query
  const saved = ls<Partial<SiteSettings>>(KEYS.SETTINGS, {});
  return { ...DEFAULT_SETTINGS, ...saved, about: { ...DEFAULT_SETTINGS.about, ...(saved.about ?? {}) }, contact: { ...DEFAULT_SETTINGS.contact, ...(saved.contact ?? {}) } };
}
export function saveSettings(s: SiteSettings) {
  lsSet(KEYS.SETTINGS, s);
}

// ── Products ──────────────────────────────────────────────────────────────────
export function getAdminProducts(): AdminProduct[] {
  // TODO: replace with Supabase query
  return ls<AdminProduct[]>(KEYS.PRODUCTS, []);
}
export function saveAdminProducts(list: AdminProduct[]) {
  lsSet(KEYS.PRODUCTS, list);
}
export function getAdminGroups(): string[] {
  const products = getAdminProducts();
  const seen = new Set<string>();
  const groups: string[] = [];
  for (const p of products) {
    if (p.group && !seen.has(p.group)) {
      seen.add(p.group);
      groups.push(p.group);
    }
  }
  return groups;
}

// ── Models ────────────────────────────────────────────────────────────────────
export function getModels(): ModelEntry[] {
  // TODO: replace with Supabase query
  return ls<ModelEntry[]>(KEYS.MODELS, []);
}
export function saveModels(list: ModelEntry[]) {
  lsSet(KEYS.MODELS, list);
}

// ── Users ─────────────────────────────────────────────────────────────────────
export function getUsers(): RegisteredUser[] {
  // TODO: replace with Supabase query
  return ls<RegisteredUser[]>(KEYS.USERS, []);
}
export function saveUsers(list: RegisteredUser[]) {
  lsSet(KEYS.USERS, list);
}

// ── Discounts ─────────────────────────────────────────────────────────────────
export function getDiscounts(): DiscountCode[] {
  // TODO: replace with Supabase query
  return ls<DiscountCode[]>(KEYS.DISCOUNTS, []);
}
export function saveDiscounts(list: DiscountCode[]) {
  lsSet(KEYS.DISCOUNTS, list);
}

/** Apply a discount code to an order total. Returns null if invalid. */
export function resolveDiscount(
  code: string,
  total: number,
): { code: DiscountCode; amount: number } | null {
  const dc = getDiscounts().find(
    (d) => d.active && d.code.toLowerCase() === code.toLowerCase().trim(),
  );
  if (!dc) return null;
  if (dc.expiry && new Date(dc.expiry) < new Date()) return null;
  if (dc.limit > 0 && dc.used >= dc.limit) return null;

  let amount = 0;
  if (dc.kind === "percent") {
    amount = Math.round((total * dc.amount) / 100);
  } else if (dc.kind === "fixed") {
    amount = dc.amount;
  } else if (dc.kind === "percent_by_amount" && dc.tiers?.length) {
    const tier = [...dc.tiers]
      .sort((a, b) => b.minAmount - a.minAmount)
      .find((t) => total >= t.minAmount);
    if (tier) amount = Math.round((total * tier.percent) / 100);
  }
  return { code: dc, amount: Math.min(amount, total) };
}

// ── Image library ─────────────────────────────────────────────────────────────
export function getLibrary(): LibraryImage[] {
  // TODO: replace with Supabase query
  return ls<LibraryImage[]>(KEYS.LIBRARY, []);
}
export function getLibraryImage(id: string): LibraryImage | null {
  if (!id) return null;
  return getLibrary().find((img) => img.id === id) ?? null;
}
export function saveLibrary(list: LibraryImage[]) {
  lsSet(KEYS.LIBRARY, list);
}

// ── UI constants ──────────────────────────────────────────────────────────────
export const MODEL_CATEGORIES: { id: ModelCategory; label: string }[] = [
  { id: "iphone",         label: "آیفون" },
  { id: "samsung_xiaomi", label: "سامسونگ / شیائومی" },
  { id: "curved",         label: "کاوردار" },
];

export function splitModelTokens(s: string): string[] {
  return (s || "")
    .split(/[\u060c,.]+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

export function applyProductOrder(allIds: string[], savedOrder: string[]): string[] {
  const ordered = savedOrder.filter((id) => allIds.includes(id));
  const rest = allIds.filter((id) => !ordered.includes(id));
  return [...ordered, ...rest];
}
