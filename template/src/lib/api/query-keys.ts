import type { ProductFilters } from "./types";

/**
 * Central query-key registry.
 *
 * Keeping keys in one place means an invalidation after a mutation can target
 * a whole branch (`queryKeys.products.all`) without every call site having to
 * remember the exact tuple shape.
 */
export const queryKeys = {
  auth: {
    me: ["auth", "me"] as const,
  },
  categories: {
    all: ["categories"] as const,
    detail: (slug: string) => ["categories", slug] as const,
  },
  products: {
    all: ["products"] as const,
    list: (filters: ProductFilters) => ["products", "list", filters] as const,
    detail: (slug: string) => ["products", "detail", slug] as const,
    brands: ["products", "brands"] as const,
    priceRange: ["products", "price-range"] as const,
  },
  orders: {
    all: ["orders"] as const,
    mine: (page: number) => ["orders", "mine", page] as const,
    detail: (id: string) => ["orders", "detail", id] as const,
  },
  addresses: {
    all: ["addresses"] as const,
  },
  settings: {
    all: ["settings"] as const,
  },
  admin: {
    stats: ["admin", "stats"] as const,
    products: (page: number, q?: string) => ["admin", "products", page, q ?? ""] as const,
    product: (id: string) => ["admin", "products", "detail", id] as const,
    orders: (page: number, status?: string, q?: string) =>
      ["admin", "orders", page, status ?? "", q ?? ""] as const,
    orderCustomer: (id: string) => ["admin", "orders", id, "customer"] as const,
    users: (page: number, q?: string) => ["admin", "users", page, q ?? ""] as const,
    uploads: ["admin", "uploads"] as const,
  },
};
