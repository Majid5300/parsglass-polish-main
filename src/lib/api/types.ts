/**
 * Shared DTO types for the REST backend.
 * The backend MUST return JSON matching these shapes.
 */

export type ModelKind = "glass" | "lens";
export type ModelCategory = "iphone" | "samsung_xiaomi" | "curved";

export interface Model {
  id: string;
  name: string;
  brand: string;
  category: ModelCategory;
  kind: ModelKind;
  similar: string[];
  /** Server-controlled display order (ascending). */
  sortIndex: number;
  createdAt: string;
  updatedAt: string;
}

export interface PriceAdjustment {
  modelId: string;
  amount: number;
}

export interface ProductModel {
  modelId: string;
  inventory: number;
}

export interface Product {
  id: string;
  group: string;
  name: string;
  purchasePrice: number;
  salePrice: number;
  description: string;
  /** Absolute or relative URL to display image. */
  displayImage?: string | null;
  /** Absolute or relative URLs of gallery images. */
  images: string[];
  models: ProductModel[];
  minOrder?: number;
  displayOn?: boolean;
  sortIndex?: number;
  priceAdjustments?: PriceAdjustment[];
  createdAt: string;
  updatedAt: string;
}

export interface UploadedFile {
  /** Stable id (e.g. database row id). */
  id: string;
  /** Public URL the frontend uses in <img src>. */
  url: string;
  /** Original filename (optional). */
  name?: string;
  /** Bytes (optional). */
  size?: number;
  /** MIME type (optional). */
  mime?: string;
}

export interface Banner {
  id: string;
  imageUrl: string;
  link: string;
  sortIndex: number;
}

export interface NewModelsRow {
  id: string;
  groups: string[];
  models: string[];
}

export interface WhyUsItem {
  id: string;
  imageUrl: string;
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

export interface SiteSettings {
  logoUrl: string;
  card: string;
  iban: string;
  cardHolder?: string;
  groups: string[];
  newModelsHeading: string;
  newModelsUpdatedAt: string;
  productOrder: string[];
  productHidden: string[];
  lowStockThreshold: number;
  /** Minimum cart total (Toman) required to check out. */
  minOrderTotal?: number;
  /** Admin contact phone shown in min-order popup. */
  adminPhone?: string;
  contact: ContactSettings;
  trustBadge: TrustBadge;
}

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

export interface DiscountRedemption {
  id: string;
  code: string;
  userPhone: string;
  userName: string;
  date: string;
  invoiceAmount: number;
  invoice?: string;
}

export interface User {
  phone: string;
  name: string;
  family: string;
  address?: string;
  blocked: boolean;
  joinedAt: string;
}

export interface OrderItem {
  productId: string;
  modelId: string;
  /** Snapshotted product name at the moment the order was placed. */
  productName?: string;
  /** Snapshotted model name at the moment the order was placed. */
  modelName?: string;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  userPhone: string;
  items: OrderItem[];
  total: number;
  discountCode?: string;
  discountAmount?: number;
  status: "pending" | "paid" | "shipped" | "delivered" | "cancelled";
  trackingCode?: string;
  receiptUrl?: string | null;
  userName?: string;
  userAddress?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Notification {
  id: string;
  userPhone?: string | null;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface Article {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  coverUrl?: string;
  publishedAt: string;
}

export interface AuthLoginResponse {
  token: string;
  user: { phone: string; name: string; role: "admin" | "user" };
}
