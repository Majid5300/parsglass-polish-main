import { api } from "./client";
import type {
  Address,
  AddressInput,
  AdminProductDetail,
  AdminProduct,
  AdminStats,
  AdminUser,
  AuthResponse,
  Category,
  CheckoutPayload,
  Order,
  OrderDetail,
  Paginated,
  PaymentIntent,
  Product,
  ProductDetail,
  ProductFilters,
  StoreSettings,
  Upload,
  User,
} from "./types";

/** One typed function per endpoint. Query hooks compose these; nothing else calls `api` directly. */

export const authApi = {
  register: (body: { phone: string; name: string; password: string }) =>
    api.post<AuthResponse>("/auth/register", body),
  login: (body: { phone: string; password: string }) => api.post<AuthResponse>("/auth/login", body),
  me: () => api.get<User>("/auth/me"),
  updateProfile: (body: { name?: string; email?: string | null }) =>
    api.put<User>("/auth/me", body),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    api.post<{ ok: true }>("/auth/change-password", body),
};

export const categoriesApi = {
  list: () => api.get<Category[]>("/categories"),
  detail: (slug: string) => api.get<Category>(`/categories/${slug}`),
  create: (body: Partial<Category>) => api.post<Category>("/categories", body),
  update: (id: string, body: Partial<Category>) => api.put<Category>(`/categories/${id}`, body),
  remove: (id: string) => api.delete<{ ok: true }>(`/categories/${id}`),
};

export const productsApi = {
  list: (filters: ProductFilters = {}) =>
    api.get<Paginated<Product>>("/products", { query: filters }),
  detail: (slug: string) => api.get<ProductDetail>(`/products/${slug}`),
  brands: () => api.get<string[]>("/products/brands"),
  priceRange: () => api.get<{ min: number; max: number }>("/products/price-range"),
};

export const ordersApi = {
  checkout: (body: CheckoutPayload) =>
    api.post<{ order: Order; payment: PaymentIntent }>("/orders", body),
  mine: (page = 1) => api.get<Paginated<Order>>("/orders", { query: { page } }),
  detail: (id: string) => api.get<OrderDetail>(`/orders/${id}`),
};

export const addressesApi = {
  list: () => api.get<Address[]>("/addresses"),
  create: (body: AddressInput) => api.post<Address>("/addresses", body),
  update: (id: string, body: Partial<AddressInput>) => api.put<Address>(`/addresses/${id}`, body),
  remove: (id: string) => api.delete<{ ok: true }>(`/addresses/${id}`),
};

export const settingsApi = {
  get: () => api.get<StoreSettings>("/settings"),
  update: (body: Partial<StoreSettings>) => api.put<StoreSettings>("/settings", body),
};

export const adminApi = {
  stats: () => api.get<AdminStats>("/admin/stats"),

  products: (page = 1, q?: string) =>
    api.get<Paginated<AdminProduct>>("/admin/products", { query: { page, q } }),
  product: (id: string) => api.get<AdminProductDetail>(`/admin/products/${id}`),
  createProduct: (body: Record<string, unknown>) => api.post<AdminProduct>("/admin/products", body),
  updateProduct: (id: string, body: Record<string, unknown>) =>
    api.put<AdminProduct>(`/admin/products/${id}`, body),
  deleteProduct: (id: string) => api.delete<{ ok: true }>(`/admin/products/${id}`),
  bulkProducts: (ids: string[], isActive: boolean) =>
    api.post<{ ok: true; updated: number }>("/admin/products/bulk", { ids, isActive }),

  orders: (page = 1, status?: string, q?: string) =>
    api.get<Paginated<Order>>("/admin/orders", { query: { page, status, q } }),
  updateOrder: (id: string, body: { status?: string; paymentStatus?: string; note?: string }) =>
    api.patch<Order>(`/admin/orders/${id}`, body),
  orderCustomer: (id: string) =>
    api.get<{ phone: string; name: string; email: string | null }>(`/admin/orders/${id}/customer`),

  users: (page = 1, q?: string) =>
    api.get<Paginated<AdminUser>>("/admin/users", { query: { page, q } }),
  updateUser: (phone: string, body: { blocked?: boolean; role?: "user" | "admin" }) =>
    api.patch<AdminUser>(`/admin/users/${phone}`, body),

  uploads: () => api.get<Upload[]>("/admin/uploads"),
  upload: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return api.upload<Upload>("/admin/uploads", fd);
  },
};
