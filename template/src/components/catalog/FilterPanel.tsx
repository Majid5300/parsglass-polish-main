import { useQuery } from "@tanstack/react-query";
import { SlidersHorizontal, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/misc";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { categoriesApi, productsApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { formatPrice } from "@/lib/format";
import type { ProductFilters } from "@/lib/api/types";

export type FilterValue = Pick<
  ProductFilters,
  "category" | "brand" | "minPrice" | "maxPrice" | "inStock"
>;

/** Count of applied filters, used for the mobile trigger badge and "clear all". */
export function activeFilterCount(value: FilterValue): number {
  return [
    value.category,
    value.brand,
    value.minPrice,
    value.maxPrice,
    value.inStock || undefined,
  ].filter((v) => v !== undefined && v !== null && v !== "").length;
}

function FilterBody({
  value,
  onChange,
  onClear,
}: {
  value: FilterValue;
  onChange: (next: FilterValue) => void;
  onClear: () => void;
}) {
  const { data: categories = [] } = useQuery({
    queryKey: queryKeys.categories.all,
    queryFn: categoriesApi.list,
    staleTime: 5 * 60 * 1000,
  });
  const { data: brands = [] } = useQuery({
    queryKey: queryKeys.products.brands,
    queryFn: productsApi.brands,
    staleTime: 5 * 60 * 1000,
  });
  const { data: range } = useQuery({
    queryKey: queryKeys.products.priceRange,
    queryFn: productsApi.priceRange,
    staleTime: 5 * 60 * 1000,
  });

  const count = activeFilterCount(value);

  return (
    <div className="space-y-7">
      {count > 0 && (
        <Button variant="ghost" size="sm" onClick={onClear} className="w-full justify-start">
          <X /> Clear all filters ({count})
        </Button>
      )}

      <section>
        <h3 className="mb-3 text-sm font-semibold">Category</h3>
        <ul className="space-y-1">
          {categories.map((c) => {
            const selected = value.category === c.slug;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onChange({ ...value, category: selected ? undefined : c.slug })}
                  className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-sm transition-colors ${
                    selected
                      ? "bg-accent font-medium text-accent-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <span>{c.name}</span>
                  <span className="num text-xs opacity-60">{c.productCount ?? 0}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {brands.length > 0 && (
        <section>
          <h3 className="mb-3 text-sm font-semibold">Brand</h3>
          <ul className="space-y-1">
            {brands.map((b) => {
              const selected = value.brand === b;
              return (
                <li key={b}>
                  <button
                    type="button"
                    onClick={() => onChange({ ...value, brand: selected ? undefined : b })}
                    className={`w-full rounded-md px-2 py-1.5 text-start text-sm transition-colors ${
                      selected
                        ? "bg-accent font-medium text-accent-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    {b}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section>
        <h3 className="mb-3 text-sm font-semibold">Price</h3>
        <div className="flex items-center gap-2">
          <Input
            type="text"
            inputMode="numeric"
            placeholder={range ? formatPrice(range.min) : "Min"}
            value={value.minPrice ?? ""}
            onChange={(e) => {
              const n = Number(e.target.value.replace(/\D/g, ""));
              onChange({ ...value, minPrice: e.target.value ? n : undefined });
            }}
            className="num"
            aria-label="Minimum price"
          />
          <span className="text-muted-foreground">–</span>
          <Input
            type="text"
            inputMode="numeric"
            placeholder={range ? formatPrice(range.max) : "Max"}
            value={value.maxPrice ?? ""}
            onChange={(e) => {
              const n = Number(e.target.value.replace(/\D/g, ""));
              onChange({ ...value, maxPrice: e.target.value ? n : undefined });
            }}
            className="num"
            aria-label="Maximum price"
          />
        </div>
      </section>

      <section>
        <div className="flex items-center gap-2">
          <Checkbox
            id="in-stock"
            checked={Boolean(value.inStock)}
            onCheckedChange={(checked) =>
              onChange({ ...value, inStock: checked === true ? true : undefined })
            }
          />
          <Label htmlFor="in-stock" className="cursor-pointer font-normal">
            In stock only
          </Label>
        </div>
      </section>
    </div>
  );
}

type FilterProps = {
  value: FilterValue;
  onChange: (next: FilterValue) => void;
  onClear: () => void;
};

/** Persistent sidebar, desktop only. */
export function FilterSidebar(props: FilterProps) {
  return (
    <aside className="hidden w-60 shrink-0 lg:block">
      <FilterBody {...props} />
    </aside>
  );
}

/** The same controls behind a trigger button, for narrow screens. */
export function FilterDialog(props: FilterProps) {
  const [open, setOpen] = useState(false);
  const count = activeFilterCount(props.value);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="lg:hidden">
          <SlidersHorizontal />
          Filters
          {count > 0 && (
            <span className="num rounded-full bg-primary px-1.5 text-[10px] text-primary-foreground">
              {count}
            </span>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh]">
        <DialogHeader>
          <DialogTitle>Filters</DialogTitle>
        </DialogHeader>
        <FilterBody {...props} />
        <Button className="mt-6 w-full" onClick={() => setOpen(false)}>
          Show results
        </Button>
      </DialogContent>
    </Dialog>
  );
}
