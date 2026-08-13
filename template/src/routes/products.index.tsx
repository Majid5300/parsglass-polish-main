import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Container } from "@/components/layout/Container";
import { StorefrontLayout } from "@/components/layout/StorefrontLayout";
import {
  FilterDialog,
  FilterSidebar,
  activeFilterCount,
  type FilterValue,
} from "@/components/catalog/FilterPanel";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { Pagination } from "@/components/catalog/Pagination";
import { categoriesApi, productsApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { formatNumber } from "@/lib/format";
import type { ProductFilters } from "@/lib/api/types";

/**
 * Every filter lives in the URL rather than component state, so a filtered
 * view is shareable, survives a refresh, and gives the back button something
 * sensible to do.
 */
const searchSchema = z.object({
  q: z.string().optional(),
  category: z.string().optional(),
  brand: z.string().optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  featured: z.coerce.boolean().optional(),
  inStock: z.coerce.boolean().optional(),
  sort: z.enum(["newest", "price-asc", "price-desc", "name"]).optional(),
  page: z.coerce.number().int().min(1).optional(),
});

type ProductSearch = z.infer<typeof searchSchema>;

const PER_PAGE = 12;

const SORT_LABELS: Record<NonNullable<ProductSearch["sort"]>, string> = {
  newest: "Newest",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
  name: "Name",
};

function toFilters(search: ProductSearch): ProductFilters {
  return {
    q: search.q,
    category: search.category,
    brand: search.brand,
    minPrice: search.minPrice,
    maxPrice: search.maxPrice,
    featured: search.featured,
    inStock: search.inStock,
    sort: search.sort ?? "newest",
    page: search.page ?? 1,
    perPage: PER_PAGE,
  };
}

export const Route = createFileRoute("/products/")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    const filters = toFilters(deps);
    await Promise.all([
      context.queryClient
        .ensureQueryData({
          queryKey: queryKeys.products.list(filters),
          queryFn: () => productsApi.list(filters),
        })
        .catch(() => null),
      context.queryClient
        .ensureQueryData({ queryKey: queryKeys.categories.all, queryFn: categoriesApi.list })
        .catch(() => []),
    ]);
  },
  component: ProductListPage,
});

function ProductListPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const filters = toFilters(search);

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.products.list(filters),
    queryFn: () => productsApi.list(filters),
  });
  const { data: categories = [] } = useQuery({
    queryKey: queryKeys.categories.all,
    queryFn: categoriesApi.list,
  });

  const activeCategory = categories.find((c) => c.slug === search.category);

  /** Any filter change resets to page 1 — page 7 of a new result set is meaningless. */
  const update = (patch: Partial<ProductSearch>) =>
    navigate({ search: (prev) => ({ ...prev, ...patch, page: 1 }) });

  const filterValue: FilterValue = {
    category: search.category,
    brand: search.brand,
    minPrice: search.minPrice,
    maxPrice: search.maxPrice,
    inStock: search.inStock,
  };

  const clearAll = () => navigate({ search: { q: search.q, sort: search.sort, page: 1 } });

  return (
    <StorefrontLayout>
      <Container className="py-8 sm:py-12">
        <header className="mb-8">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {search.q
              ? `Search: ${search.q}`
              : activeCategory
                ? activeCategory.name
                : search.featured
                  ? "Featured products"
                  : "All products"}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {activeCategory?.description ??
              (data ? <span>{formatNumber(data.total)} products found</span> : "Loading products…")}
          </p>
        </header>

        <div className="flex gap-8">
          <FilterSidebar value={filterValue} onChange={(next) => update(next)} onClear={clearAll} />

          <div className="min-w-0 flex-1">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <FilterDialog
                  value={filterValue}
                  onChange={(next) => update(next)}
                  onClear={clearAll}
                />
                <ActiveChips search={search} onRemove={(patch) => update(patch)} />
              </div>

              <Select
                value={search.sort ?? "newest"}
                onValueChange={(v) => update({ sort: v as ProductSearch["sort"] })}
              >
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Sort" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SORT_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <ProductGrid
              products={data?.items ?? []}
              loading={isLoading}
              emptyAction={
                activeFilterCount(filterValue) > 0 || search.q ? (
                  <Button variant="outline" onClick={clearAll}>
                    Clear filters
                  </Button>
                ) : undefined
              }
            />

            <Pagination
              page={data?.page ?? 1}
              totalPages={data?.totalPages ?? 1}
              onChange={(page) => navigate({ search: (prev) => ({ ...prev, page }) })}
            />
          </div>
        </div>
      </Container>
    </StorefrontLayout>
  );
}

/** Removable chips mirroring the sidebar state, so mobile users can see what's applied. */
function ActiveChips({
  search,
  onRemove,
}: {
  search: ProductSearch;
  onRemove: (patch: Partial<ProductSearch>) => void;
}) {
  const chips: { label: string; patch: Partial<ProductSearch> }[] = [];
  if (search.q) chips.push({ label: `"${search.q}"`, patch: { q: undefined } });
  if (search.category) chips.push({ label: search.category, patch: { category: undefined } });
  if (search.brand) chips.push({ label: search.brand, patch: { brand: undefined } });
  if (search.inStock) chips.push({ label: "In stock", patch: { inStock: undefined } });
  if (search.minPrice !== undefined || search.maxPrice !== undefined) {
    chips.push({
      label: `${search.minPrice ?? 0} – ${search.maxPrice ?? "∞"}`,
      patch: { minPrice: undefined, maxPrice: undefined },
    });
  }
  if (chips.length === 0) return null;

  return (
    <>
      {chips.map((chip) => (
        <button key={chip.label} type="button" onClick={() => onRemove(chip.patch)}>
          <Badge variant="outline" className="cursor-pointer hover:bg-muted">
            {chip.label}
            <X className="size-3" />
          </Badge>
        </button>
      ))}
    </>
  );
}
