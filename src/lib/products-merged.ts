import { useQuery } from "@tanstack/react-query";
import { GLASS_TYPES, type GlassType } from "@/data/glass-types";
import { productsApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import type { Product } from "@/lib/api/types";

export function mergeGlassTypes(products: Product[]): GlassType[] {
  const overrides = new Map(products.map((p) => [p.id, p]));
  return GLASS_TYPES.map((t) => {
    const o = overrides.get(t.id);
    if (!o) return t;
    return { ...t, label: o.name?.trim() || t.label, price: typeof o.salePrice === "number" && o.salePrice > 0 ? o.salePrice : t.price };
  });
}

export function useMergedGlassTypes(): GlassType[] {
  const { data: products = [] } = useQuery({ queryKey: queryKeys.products.all, queryFn: productsApi.list });
  return mergeGlassTypes(products);
}

export function getMergedGlassTypes(): GlassType[] { return GLASS_TYPES; }
export function getMergedGlassType(id: string): GlassType { return GLASS_TYPES.find((t) => t.id === id) ?? GLASS_TYPES[0]; }
