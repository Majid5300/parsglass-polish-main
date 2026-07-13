import { ShoppingCart } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { productsApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import type { Product } from "@/lib/api/types";
import { GLASS_TYPES } from "@/data/glass-types";
import { slugForProduct } from "@/lib/slug";

const HUE_FALLBACK = "from-sky-400/30 to-indigo-400/30";
function hueFor(id: string): string {
  return GLASS_TYPES.find((t) => t.id === id)?.hue || HUE_FALLBACK;
}

export function Products() {
  const { data: products = [] } = useQuery({
    queryKey: queryKeys.products.all,
    queryFn: productsApi.list,
  });

  const showcase = useMemo(
    () =>
      products
        .filter((p) => p.displayOn !== false)
        .slice()
        .sort((a, b) => (a.sortIndex ?? 9999) - (b.sortIndex ?? 9999)),
    [products],
  );

  if (showcase.length === 0) return null;

  return (
    <section id="products" className="mx-auto mt-14 max-w-7xl px-4">
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-xl font-extrabold md:text-2xl">محصولات ما</h2>
        <div className="h-px flex-1 mx-4 bg-gradient-to-l from-primary/40 to-transparent" />
      </div>
      <div dir="rtl" className="grid grid-cols-3 gap-3 md:grid-cols-5 md:gap-5">
        {showcase.map((p: Product) => {
          const hue = hueFor(p.id);
          const slug = slugForProduct(p);
          // Descriptive alt keyed to the product group so crawlers can index
          // Persian search intent like "بسته‌بندی عمده گلس …".
          const imgAlt = `${p.name || "گلس موبایل"} — بسته‌بندی عمده پارس گلس مدل ${p.group || ""}`.trim();
          return (
            <article
              key={p.id}
              className="group flex flex-col overflow-hidden rounded-2xl glass transition hover:-translate-y-1 hover:border-black/20"
            >
              <Link
                to="/product/$id"
                params={{ id: slug }}
                className={`relative block aspect-square w-full bg-gradient-to-br ${hue}`}
              >
                {p.displayImage ? (
                  <img
                    src={p.displayImage}
                    alt={imgAlt}
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-[10px] text-muted-foreground">
                    بدون تصویر
                  </div>
                )}
              </Link>
              <div className="flex flex-1 flex-col p-3 md:p-4">
                <Link to="/product/$id" params={{ id: slug }}>
                  <h3 className="text-xs font-bold hover:text-primary md:text-sm truncate">
                    {p.name || "بی‌نام"}
                  </h3>
                </Link>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-sm font-extrabold text-price md:text-base tabular-nums">
                    {(p.salePrice || 0).toLocaleString("en-US")}
                  </span>
                  <span className="text-[10px] text-muted-foreground md:text-xs">تومان</span>
                </div>
                <Link
                  to="/product/$id"
                  params={{ id: slug }}
                  className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl btn-primary-gradient px-2 py-2 text-[11px] font-bold shadow-lg shadow-primary/20 hover:opacity-90 md:text-sm"
                >
                  <ShoppingCart className="h-3.5 w-3.5 md:h-4 md:w-4" />
                  <span>افزودن به سبد خرید</span>
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
