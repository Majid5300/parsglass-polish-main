/**
 * Shared React Query key factory.
 */

export const queryKeys = {
  models: {
    all: ["models"] as const,
    detail: (id: string) => ["models", id] as const,
  },
  products: {
    all: ["products"] as const,
    detail: (id: string) => ["products", id] as const,
  },
  settings: {
    all: ["settings"] as const,
  },
  banners: {
    all: ["banners"] as const,
  },
  whyUs: {
    all: ["why-us"] as const,
  },
  faq: {
    all: ["faq"] as const,
  },
  newModelsRows: {
    all: ["new-models-rows"] as const,
  },
  orders: {
    all: ["orders"] as const,
    detail: (id: string) => ["orders", id] as const,
    byStatus: (status: string) => ["orders", { status }] as const,
  },
  users: {
    all: ["users"] as const,
    detail: (phone: string) => ["users", phone] as const,
  },
  discounts: {
    all: ["discounts"] as const,
    redemptions: (code?: string) => ["discounts", "redemptions", code] as const,
  },
  notifications: {
    all: ["notifications"] as const,
    byUser: (phone: string) => ["notifications", phone] as const,
  },
  articles: {
    all: ["articles"] as const,
    detail: (slug: string) => ["articles", slug] as const,
  },
  uploads: {
    library: () => ["uploads", "library"] as const,
  },
  glassFinder: {
    stats: ["glass-finder", "stats"] as const,
  },
  currentUser: ["auth", "me"] as const,
};
