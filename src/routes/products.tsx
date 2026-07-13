import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ShoppingCart } from "lucide-react";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { modelsApi, productsApi, settingsApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import type { Product as AdminProduct } from "@/lib/api/types";
import { openCartPanel, useCart } from "@/hooks/use-cart";
import { ProductDetailView } from "@/components/site/ProductDetailView";
import { hasPendingInvoice, restoreLatestPendingToCart } from "@/lib/orders";
import { resolveProductSlug, slugForProduct } from "@/lib/slug";

const search = z.object({
  /** Slug of the currently viewed product (accepts legacy UUID too). */
  type: z.string().optional(),
  cat: z.string().optional(),
  model: z.string().optional(),
});

/**
 * `/products` — rich product-detail experience with sidebar filter groups
 * and a horizontal product switcher. State (active product, group filter,
 * optional model filter) is URL-driven via search params so external links
 * hydrate straight into the correct product without falling back to "first".
 */
export const Route = createFileRoute("/products")({
  validateSearch: (s) => search.parse(s),
  loader: async ({ context }) => {
    // Prefetch so the initial paint includes real product data — otherwise
    // the SSR/prerendered HTML shows an empty shell that Google can't index.
    const [products, models, settings] = await Promise.all([
      context.queryClient
        .ensureQueryData({
          queryKey: queryKeys.products.all,
          queryFn: productsApi.list,
        })
        .catch(() => [] as Awaited<ReturnType<typeof productsApi.list>>),
      context.queryClient
        .ensureQueryData({
          queryKey: queryKeys.models.all,
          queryFn: () => modelsApi.list(),
        })
        .catch(() => [] as Awaited<ReturnType<typeof modelsApi.list>>),
      context.queryClient
        .ensureQueryData({
          queryKey: queryKeys.settings.all,
          queryFn: settingsApi.get,
        })
        .catch(() => undefined),
    ]);
    return { products, models, settings };
  },
  head: () => ({
    meta: [
      { title: "محصولات | خرید عمده گلس و محافظ صفحه — پارس گلس" },
      {
        name: "description",
        content:
          "خرید عمده گلس معمولی، مات، پرایوسی، سرامیکی و لنز دوربین موبایل — قیمت همکار پارس گلس.",
      },
      { property: "og:title", content: "محصولات پارس گلس" },
      { property: "og:description", content: "لیست کامل گلس و محافظ صفحه موبایل با قیمت عمده." },
    ],
    links: [{ rel: "canonical", href: "/products" }],
  }),
  component: ProductsPage,
});

function sortProducts(list: AdminProduct[]): AdminProduct[] {
  return list.slice().sort((a, b) => (a.sortIndex ?? 9999) - (b.sortIndex ?? 9999));
}

function ProductsPage() {
  const { type, cat, model } = Route.useSearch();
  const seed = Route.useLoaderData();
  const navigate = useNavigate();
  const { distinctCount } = useCart();

  const { data: products = seed.products } = useQuery({
    queryKey: queryKeys.products.all,
    queryFn: productsApi.list,
    initialData: seed.products,
  });
  const { data: settings = seed.settings } = useQuery({
    queryKey: queryKeys.settings.all,
    queryFn: settingsApi.get,
    initialData: seed.settings,
  });
  const { data: models = seed.models } = useQuery({
    queryKey: queryKeys.models.all,
    queryFn: () => modelsApi.list(),
    initialData: seed.models,
  });
  const groups = settings?.groups || Array.from(new Set(products.map((p) => p.group).filter(Boolean)));

  const visibleProducts = useMemo(
    () => products.filter((p) => p.displayOn !== false),
    [products],
  );

  const categories = useMemo(
    () => [{ id: "all", label: "همه محصولات" }, ...groups.map((g) => ({ id: g, label: `گلس ${g}` }))],
    [groups],
  );

  const activeCat = cat && categories.some((c) => c.id === cat) ? cat : "all";

  const filtered = useMemo(() => {
    const base = activeCat === "all" ? visibleProducts : visibleProducts.filter((p) => p.group === activeCat);
    return sortProducts(base);
  }, [activeCat, visibleProducts]);

  // Resolve `type` as a slug first, then bare UUID, then default to the
  // first product in the currently-filtered group. External links land on
  // the intended product/group instead of always snapping back to "first".
  const active = useMemo(() => {
    if (type) {
      const found = resolveProductSlug(type, visibleProducts);
      if (found) return found;
    }
    return filtered[0] || visibleProducts[0] || null;
  }, [type, visibleProducts, filtered]);

  // If a `type` URL landed us on a product that isn't in the current
  // group filter, switch the group filter so the sidebar highlights match.
  useEffect(() => {
    if (!active || !type) return;
    if (activeCat !== "all" && active.group !== activeCat) {
      navigate({
        to: "/products",
        search: { cat: active.group, type: slugForProduct(active), model },
        replace: true,
      });
    }
  }, [active, type, activeCat, model, navigate]);

  const [pendingOpen, setPendingOpen] = useState(false);

  useEffect(() => {
    if (cat && cat !== "all" && !groups.includes(cat)) {
      navigate({
        to: "/products",
        search: { cat: "all", type: active ? slugForProduct(active) : undefined },
        replace: true,
      });
    }
  }, [groups, cat, active, navigate]);

  useEffect(() => {
    if (hasPendingInvoice()) setPendingOpen(true);
  }, []);

  const setCat = (id: string) => {
    const base = id === "all" ? visibleProducts : visibleProducts.filter((p) => p.group === id);
    const first = sortProducts(base)[0];
    navigate({
      to: "/products",
      search: { cat: id, type: first ? slugForProduct(first) : undefined },
    });
  };

  const setType = (id: string) => {
    const p = visibleProducts.find((x) => x.id === id);
    navigate({
      to: "/products",
      search: { cat: activeCat, type: p ? slugForProduct(p) : id },
    });
  };

  if (!active) {
    return (
      <div className="min-h-screen pb-20" dir="rtl">
        <p className="mt-20 text-center text-sm text-muted-foreground">محصولی برای نمایش ثبت نشده.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-20 pt-14" dir="rtl">
      <header className="fixed inset-x-0 top-0 z-40 w-full">
        <div className="glass-strong border-b border-black/10">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
            <Link
              to="/"
              className="flex h-9 w-9 items-center justify-center rounded-xl glass hover:bg-black/5"
              aria-label="بازگشت"
            >
              <ArrowRight className="h-5 w-5" />
            </Link>
            <span className="text-base font-extrabold" style={{ color: "#0ea5e9" }}>
              پارس گلس
            </span>
            <button
              aria-label="سبد خرید"
              onClick={() => openCartPanel()}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl glass hover:bg-black/5"
            >
              <ShoppingCart className="h-5 w-5" />
              {distinctCount > 0 && (
                <span className="absolute -top-1 -left-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary px-1 text-[10px] font-bold text-white">
                  {distinctCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4">
        <div className="mt-4 flex gap-3">
          <div className="min-w-0 flex-1 order-2">
            <ProductDetailView
              activeId={active.id}
              products={filtered}
              allProducts={visibleProducts}
              models={models}
              onSelectProduct={setType}
              filterModelId={model}
            />
          </div>

          <aside className="order-1 w-36 shrink-0 rounded-2xl glass-strong p-3">
            <ul className="space-y-1 overflow-y-auto no-scrollbar pr-0.5" style={{ maxHeight: "13.5rem" }}>
              {categories.map((c) => {
                const isActive = c.id === activeCat;
                return (
                  <li key={c.id}>
                    <button
                      onClick={() => setCat(c.id)}
                      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-right text-xs transition ${
                        isActive
                          ? "bg-primary/15 font-extrabold text-primary"
                          : "text-foreground/80 hover:bg-white/5"
                      }`}
                    >
                      <span
                        className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border-2 ${
                          isActive ? "border-primary" : "border-foreground/40"
                        }`}
                      >
                        {isActive && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
                      </span>
                      <span className="whitespace-nowrap">{c.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
        </div>
      </main>

      {pendingOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setPendingOpen(false)}
        >
          <div
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl glass-strong border border-white/10 p-5 shadow-2xl"
          >
            <h3 className="text-center text-base font-extrabold">
              شما یک فاکتور در انتظار پرداخت دارید
            </h3>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              امکان ثبت همزمان دو فاکتور وجود ندارد
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                onClick={() => {
                  setPendingOpen(false);
                  navigate({ to: "/cart" });
                }}
                className="w-full rounded-xl btn-primary-gradient py-2.5 text-sm font-bold"
              >
                ادامه فرایند پرداخت
              </button>
              <button
                onClick={() => {
                  restoreLatestPendingToCart();
                  setPendingOpen(false);
                  openCartPanel();
                }}
                className="w-full rounded-xl border border-white/10 bg-white/5 py-2.5 text-sm font-bold hover:bg-white/10"
              >
                افزودن به سبد
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
