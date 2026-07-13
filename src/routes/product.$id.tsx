import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { ArrowRight, ShoppingCart } from "lucide-react";
import { productsApi, modelsApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import type { Product } from "@/lib/api/types";
import { openCartPanel, useCart } from "@/hooks/use-cart";
import { ProductDetailView } from "@/components/site/ProductDetailView";
import { resolveProductSlug, slugForProduct } from "@/lib/slug";

/**
 * `/product/$id` — canonical product detail route.
 *
 * `$id` accepts either the human-readable slug
 * (`glass-iphone-15-matte-a3f2b891`) OR the raw UUID, so historical links
 * keep resolving. All new internal links emit the slug form.
 */
export const Route = createFileRoute("/product/$id")({
  loader: async ({ params, context }) => {
    // Prefetch the full catalog once — used both for slug resolution and
    // for the "related products" strip below.
    const products = await context.queryClient
      .ensureQueryData({
        queryKey: queryKeys.products.all,
        queryFn: productsApi.list,
      })
      .catch(() => [] as Awaited<ReturnType<typeof productsApi.list>>);
    const resolved = resolveProductSlug(params.id, products);
    if (resolved) {
      // Warm the detail cache too so the client can hydrate without an
      // extra network round-trip on interactive nav.
      context.queryClient.setQueryData(queryKeys.products.detail(resolved.id), resolved);
      return { product: resolved as Product, products };
    }
    // Last-ditch: try direct fetch by id (older shared links).
    try {
      const product = await productsApi.get(params.id);
      return { product, products };
    } catch {
      return { product: null as Product | null, products };
    }
  },
  head: ({ loaderData, params }) => {
    const p = loaderData?.product;
    const title = p ? `${p.name} | خرید عمده — پارس گلس` : "محصول | پارس گلس";
    const rawDesc = p?.description?.replace(/\s+/g, " ").trim() || "";
    const desc = p
      ? rawDesc
        ? rawDesc.slice(0, 155)
        : `خرید عمده ${p.name} با قیمت مناسب از پارس گلس — گلس، محافظ صفحه و لنز دوربین موبایل.`
      : "محصول مورد نظر یافت نشد.";
    const slug = p ? slugForProduct(p) : params.id;
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "product" },
        { property: "og:url", content: `/product/${slug}` },
        ...(p?.displayImage ? [{ property: "og:image", content: p.displayImage }] : []),
      ],
      links: [{ rel: "canonical", href: `/product/${slug}` }],
    };
  },
  component: ProductDetailPage,
});

function ProductDetailPage() {
  const { product: seedProduct, products: seedList } = Route.useLoaderData();
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const { distinctCount } = useCart();

  const { data: products = seedList } = useQuery({
    queryKey: queryKeys.products.all,
    queryFn: productsApi.list,
    initialData: seedList,
  });
  const { data: models = [] } = useQuery({
    queryKey: queryKeys.models.all,
    queryFn: () => modelsApi.list(),
  });

  const visibleProducts = useMemo(
    () => products.filter((p) => p.displayOn !== false),
    [products],
  );

  const activeInList =
    resolveProductSlug(id, visibleProducts) || (seedProduct ?? null);

  const related = useMemo(() => {
    if (!activeInList) return visibleProducts;
    const sameGroup = visibleProducts.filter((p) => p.group === activeInList.group);
    return sameGroup.length > 0 ? sameGroup : visibleProducts;
  }, [visibleProducts, activeInList]);

  const notFound =
    !seedProduct && products.length > 0 && !activeInList;

  if (notFound) {
    return (
      <div dir="rtl" className="min-h-screen pt-14 pb-20">
        <main className="mx-auto max-w-3xl px-4 py-16 text-center">
          <h1 className="text-2xl font-extrabold">محصول پیدا نشد</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            شاید حذف شده یا آدرس اشتباه باشد.
          </p>
          <Link
            to="/products"
            className="mt-6 inline-flex rounded-xl btn-primary-gradient px-5 py-2.5 text-sm font-bold"
          >
            بازگشت به فهرست محصولات
          </Link>
        </main>
      </div>
    );
  }

  const active = activeInList ?? seedProduct ?? null;
  const activeId = active?.id ?? id;
  const brandName = active?.group ? `پارس گلس — ${active.group}` : "پارس گلس";

  return (
    <div className="min-h-screen pb-20 pt-14" dir="rtl">
      <header className="fixed inset-x-0 top-0 z-40 w-full">
        <div className="glass-strong border-b border-black/10">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
            <Link
              to="/products"
              search={{}}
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
        <nav aria-label="breadcrumbs" className="mt-3 text-[11px] text-muted-foreground">
          <Link to="/" className="hover:text-foreground">خانه</Link>
          <span className="mx-1">/</span>
          <Link to="/products" search={{}} className="hover:text-foreground">محصولات</Link>
          {active && (
            <>
              <span className="mx-1">/</span>
              <span className="text-foreground">{active.name}</span>
            </>
          )}
        </nav>

        <div className="mt-3">
          <ProductDetailView
            activeId={activeId}
            products={related}
            allProducts={visibleProducts.length > 0 ? visibleProducts : (seedProduct ? [seedProduct] : [])}
            models={models}
            isPrimaryHeading
            onSelectProduct={(pid) => {
              const p = visibleProducts.find((x) => x.id === pid);
              navigate({
                to: "/product/$id",
                params: { id: p ? slugForProduct(p) : pid },
              });
            }}
          />
        </div>

        {/* Crawlable list of related products so search engines can follow
            the top-strip switcher (which is a button-based UI). */}
        {related.length > 1 && (
          <nav aria-label="محصولات مرتبط" className="sr-only">
            <h2>محصولات مرتبط</h2>
            <ul>
              {related.filter((r) => r.id !== activeId).map((r) => (
                <li key={r.id}>
                  <Link to="/product/$id" params={{ id: slugForProduct(r) }}>
                    {r.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {active && (
          <script
            type="application/ld+json"
            // eslint-disable-next-line react/no-danger
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "Product",
                name: active.name || "گلس موبایل",
                sku: active.id,
                brand: { "@type": "Brand", name: brandName },
                image: active.displayImage
                  ? [active.displayImage, ...(active.images || [])].filter(Boolean)
                  : undefined,
                description:
                  active.description?.trim() ||
                  `خرید عمده ${active.name || "گلس موبایل"} از پارس گلس.`,
                offers: {
                  "@type": "Offer",
                  priceCurrency: "IRR",
                  price: active.salePrice,
                  availability:
                    (active.models?.some((m) => m.inventory > 0) ?? true)
                      ? "https://schema.org/InStock"
                      : "https://schema.org/OutOfStock",
                  seller: { "@type": "Organization", name: "پارس گلس" },
                },
              }),
            }}
          />
        )}
      </main>
    </div>
  );
}
