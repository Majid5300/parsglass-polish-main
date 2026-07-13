/**
 * Thin wrappers around the REST endpoints. Use these in React Query hooks
 * (queryFn / mutationFn) instead of calling fetch directly.
 *
 * Every function maps 1:1 to a route documented in API.md at the project root.
 */
import { api } from "./client";
import type {
  AuthLoginResponse,
  Banner,
  DiscountCode,
  DiscountRedemption,
  FaqItem,
  Model,
  ModelCategory,
  ModelKind,
  NewModelsRow,
  Notification,
  Order,
  Product,
  SiteSettings,
  UploadedFile,
  User,
  WhyUsItem,
  Article,
} from "./types";

// ---------- Auth ----------
export const authApi = {
  login: (phone: string, password: string) =>
    api.post<AuthLoginResponse>("/auth/login", { phone, password }, { skipAuth: true }),
  me: () => api.get<AuthLoginResponse["user"]>("/auth/me"),
  otpSend: (phone: string) =>
    api.post<{ sent: boolean; cooldownSeconds: number; expiresInSeconds: number; devCode?: string }>(
      "/auth/otp/send", { phone }, { skipAuth: true }
    ),
  otpVerify: (phone: string, code: string) =>
    api.post<AuthLoginResponse>("/auth/otp/verify", { phone, code }, { skipAuth: true }),
};

// ---------- Uploads ----------
export const uploadsApi = {
  upload: (file: File, folder?: "logos" | "banners" | "products" | "why-us" | "contact" | "trust" | "articles" | "misc") => {
    const fd = new FormData();
    fd.append("file", file);
    if (folder) fd.append("folder", folder);
    return api.upload<UploadedFile>("/uploads", fd);
  },
  library: () => api.get<UploadedFile[]>("/uploads/library"),
  remove: (id: string) => api.delete<void>(`/uploads/${id}`),
};

// ---------- Models ----------
export const modelsApi = {
  list: (params?: { kind?: ModelKind; category?: ModelCategory }) =>
    api.get<Model[]>("/models", { query: params }),
  create: (input: Omit<Model, "id" | "sortIndex" | "createdAt" | "updatedAt">) =>
    api.post<Model>("/models", input),
  update: (id: string, input: Partial<Omit<Model, "id" | "createdAt" | "updatedAt">>) =>
    api.put<Model>(`/models/${id}`, input),
  remove: (id: string) => api.delete<void>(`/models/${id}`),
  reorder: (orderedIds: string[]) => api.post<void>("/models/reorder", { orderedIds }),
};

// ---------- Products ----------
export const productsApi = {
  list: () => api.get<Product[]>("/products"),
  get: (id: string) => api.get<Product>(`/products/${id}`),
  create: (input: Omit<Product, "id" | "createdAt" | "updatedAt">) =>
    api.post<Product>("/products", input),
  update: (id: string, input: Partial<Omit<Product, "id" | "createdAt" | "updatedAt">>) =>
    api.put<Product>(`/products/${id}`, input),
  remove: (id: string) => api.delete<void>(`/products/${id}`),
};

// ---------- Settings ----------
export const settingsApi = {
  get: () => api.get<SiteSettings>("/settings"),
  update: (input: Partial<SiteSettings>) => api.put<SiteSettings>("/settings", input),
};

// ---------- Banners ----------
export const bannersApi = {
  list: () => api.get<Banner[]>("/banners"),
  create: (input: Omit<Banner, "id">) => api.post<Banner>("/banners", input),
  update: (id: string, input: Partial<Omit<Banner, "id">>) => api.put<Banner>(`/banners/${id}`, input),
  remove: (id: string) => api.delete<void>(`/banners/${id}`),
};

// ---------- New Models / Why Us / FAQ ----------
export const newModelsRowsApi = {
  list: () => api.get<NewModelsRow[]>("/new-models-rows"),
  replace: (rows: NewModelsRow[]) => api.put<NewModelsRow[]>("/new-models-rows", { rows }),
};
export const whyUsApi = {
  list: () => api.get<WhyUsItem[]>("/why-us"),
  replace: (items: WhyUsItem[]) => api.put<WhyUsItem[]>("/why-us", { items }),
};
export const faqApi = {
  list: () => api.get<FaqItem[]>("/faq"),
  replace: (items: FaqItem[]) => api.put<FaqItem[]>("/faq", { items }),
};

// ---------- Discounts ----------
export const discountsApi = {
  list: () => api.get<DiscountCode[]>("/discounts"),
  create: (input: Omit<DiscountCode, "id" | "used" | "createdAt" | "updatedAt">) =>
    api.post<DiscountCode>("/discounts", input),
  update: (id: string, input: Partial<DiscountCode>) => api.put<DiscountCode>(`/discounts/${id}`, input),
  remove: (id: string) => api.delete<void>(`/discounts/${id}`),
  /** Public: validate a code at checkout. */
  validate: (code: string, cartTotal: number) =>
    api.post<{ valid: boolean; amount: number; code?: DiscountCode; reason?: string }>(
      "/discounts/validate",
      { code, cartTotal },
      { skipAuth: true },
    ),
  redemptions: (code?: string) =>
    api.get<DiscountRedemption[]>("/discounts/redemptions", { query: { code } }),
};

// ---------- Users ----------
export const usersApi = {
  list: () => api.get<User[]>("/users"),
  upsert: (input: User) => api.put<User>(`/users/${encodeURIComponent(input.phone)}`, input),
  setBlocked: (phone: string, blocked: boolean) =>
    api.patch<User>(`/users/${encodeURIComponent(phone)}`, { blocked }),
};

// ---------- Orders ----------
export const ordersApi = {
  list: (params?: { userPhone?: string; status?: Order["status"] }) =>
    api.get<Order[]>("/orders", { query: params }),
  get: (id: string) => api.get<Order>(`/orders/${id}`),
  create: (input: Omit<Order, "id" | "status" | "createdAt" | "updatedAt">) =>
    api.post<Order>("/orders", input),
  updateStatus: (id: string, status: Order["status"], trackingCode?: string) =>
    api.patch<Order>(`/orders/${id}`, { status, trackingCode }),
  hasPending: () =>
    api.get<{ hasPending: boolean; orderId: string | null }>("/orders/has-pending"),
};

// ---------- Notifications ----------
export const notificationsApi = {
  list: (userPhone?: string) => api.get<Notification[]>("/notifications", { query: { userPhone } }),
  create: (input: Omit<Notification, "id" | "read" | "createdAt">) =>
    api.post<Notification>("/notifications", input),
  markRead: (id: string) => api.patch<Notification>(`/notifications/${id}`, { read: true }),
  remove: (id: string) => api.delete<void>(`/notifications/${id}`),
};

// ---------- Articles ----------
export const articlesApi = {
  list: () => api.get<Article[]>("/articles"),
  get: (slug: string) => api.get<Article>(`/articles/${slug}`),
  create: (input: Omit<Article, "id" | "publishedAt">) => api.post<Article>("/articles", input),
  update: (id: string, input: Partial<Omit<Article, "id" | "publishedAt">>) => api.put<Article>(`/articles/${id}`, input),
  remove: (id: string) => api.delete<void>(`/articles/${id}`),
};

// ---------- Glass Finder ----------
export const glassFinderApi = {
  recordVisit: () => api.post<{ ok: boolean }>("/glass-finder/visit"),
  stats: () => api.get<{ today: number; total: number; chart: { date: string; visits: number }[] }>("/glass-finder/stats"),
};
