/** Shared API payload shapes. Mirrors server/src/db/schema.ts. */

export type Paginated<T> = {
  items: T[];
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
};

export type User = {
  phone: string;
  name: string;
  email: string | null;
  role: "user" | "admin";
  createdAt: string;
};

export type AuthResponse = { token: string; user: User };

export type Category = {
  id: string;
  slug: string;
  name: string;
  description: string;
  parentId: string | null;
  imageUrl: string | null;
  sortIndex: number;
  /** Present on the list endpoint only. */
  productCount?: number;
};

export type AttributeBag = Record<string, string | number | boolean | string[]>;

export type ProductVariant = {
  id: string;
  productId: string;
  name: string;
  sku: string;
  priceDelta: number;
  stock: number;
  attributes: AttributeBag;
  sortIndex: number;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  categoryId: string | null;
  brand: string;
  sku: string;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  minOrder: number;
  images: string[];
  attributes: AttributeBag;
  isActive: boolean;
  isFeatured: boolean;
  sortIndex: number;
  createdAt: string;
  updatedAt: string;
  categorySlug?: string | null;
  categoryName?: string | null;
};

export type ProductDetail = Product & {
  variants: ProductVariant[];
  related: Product[];
};

/** Admin listing rows carry the margin fields the storefront never sees. */
export type AdminProduct = Product & { costPrice: number };
export type AdminProductDetail = AdminProduct & { variants: ProductVariant[] };

export type Address = {
  id: string;
  userPhone: string;
  label: string;
  recipient: string;
  phone: string;
  province: string;
  city: string;
  postalCode: string;
  line1: string;
  isDefault: boolean;
  createdAt: string;
};

export type AddressInput = Omit<Address, "id" | "userPhone" | "createdAt">;

export const ORDER_STATUSES = [
  "pending",
  "paid",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentStatus = "unpaid" | "paid" | "refunded";

export type OrderItem = {
  id: number;
  orderId: string;
  productId: string | null;
  variantId: string | null;
  productName: string;
  variantName: string;
  sku: string;
  imageUrl: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
};

export type Order = {
  id: string;
  orderNumber: string;
  userPhone: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentRef: string | null;
  subtotal: number;
  discountTotal: number;
  shippingTotal: number;
  grandTotal: number;
  shippingAddress: {
    recipient: string;
    phone: string;
    province: string;
    city: string;
    postalCode: string;
    line1: string;
  } | null;
  note: string;
  createdAt: string;
  updatedAt: string;
};

export type OrderDetail = Order & { items: OrderItem[] };

export type CheckoutPayload = {
  items: { productId: string; variantId?: string | null; quantity: number }[];
  shippingAddress: Order["shippingAddress"];
  note?: string;
};

export type PaymentIntent = {
  provider: string;
  reference: string;
  redirectUrl: string;
  mocked: boolean;
};

export type StoreSettings = {
  storeName: string;
  tagline: string;
  currency: string;
  supportPhone: string;
  supportEmail: string;
  address: string;
  shippingFlatRate: number;
  freeShippingThreshold: number;
  announcement: string;
  socials: { instagram: string; telegram: string; whatsapp: string };
};

export type AdminStats = {
  orderCount: number;
  revenue: number;
  pendingCount: number;
  productCount: number;
  lowStockCount: number;
  customerCount: number;
  revenueByDay: { day: string; total: number }[];
  recentOrders: Order[];
};

export type AdminUser = {
  phone: string;
  name: string;
  email: string | null;
  role: "user" | "admin";
  blocked: boolean;
  createdAt: string;
};

export type Upload = {
  id: string;
  url: string;
  storagePath: string;
  name: string | null;
  mime: string | null;
  size: number | null;
  width: number | null;
  height: number | null;
  createdAt: string;
};

export type ProductFilters = {
  q?: string;
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  featured?: boolean;
  inStock?: boolean;
  sort?: "newest" | "price-asc" | "price-desc" | "name";
  page?: number;
  perPage?: number;
};
