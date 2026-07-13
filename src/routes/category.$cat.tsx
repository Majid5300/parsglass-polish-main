import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { Navbar } from "@/components/site/Navbar";
import { Footer } from "@/components/site/Footer";
import { productsApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { findCategory, CATEGORY_LANDINGS, slugForProduct } from "@/lib/slug";
import { GLASS_TYPES } from "@/data/glass-types";

const HUE_FALLBACK = "from-sky-400/30 to-indigo-400/30";
function hueFor(id: string): string {
  return GLASS_TYPES.find((t) => t.id === id)?.hue || HUE_FALLBACK;
}

/**
 * `/category/$cat` — static, crawlable landing page listing all products
 * that match a fixed category definition (see `CATEGORY_LANDINGS`).
 *
 * These pages exist purely for SEO — every product row is a real
 * `<Link to="/product/$id">` so crawlers can follow inventory.
 */
export const Route = createFileRoute("/category/$cat")({
  loader: async ({ params, context }) => {
    const def = findCategory(params.cat);
    if (!def) throw notFound();
    const products = await context.queryClient
      .ensureQueryData({
        queryKey: queryKeys.products.all,
        queryFn: productsApi.list,
      })
      .catch(() => [] as Awaited<ReturnType<typeof productsApi.list>>);
    return { def, products };
  },
  head: ({ loaderData, params }) => {
    const def = loaderData?.def;
    if (!def) {
      return { meta: [{ title: "دسته‌بندی | پارس گلس" }, { name: "robots", content: "noindex" }] };
    }
    return {
      meta: [
        { title: def.title },
        { name: "description", content: def.description },
        { property: "og:title", content: def.title },
        { property: "og:description", content: def.description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: `/category/${params.cat}` },
      ],
      links: [{ rel: "canonical", href: `/category/${params.cat}` }],
    };
  },
  component: CategoryPage,
  notFoundComponent: () => (
    <div dir="rtl" className="p-8 text-center text-sm text-muted-foreground">
      دسته‌بندی پیدا نشد.
    </div>
  ),
});

function CategoryPage() {
  const { def, products: seeded } = Route.useLoaderData();
  const { data: all = seeded } = useQuery({
    queryKey: queryKeys.products.all,
    queryFn: productsApi.list,
    initialData: seeded,
  });

  const matches = useMemo(
    () => all.filter((p) => p.displayOn !== false && def.match(p)),
    [all, def],
  );

  return (
    <div className="min-h-screen">
      <Navbar />
      <main dir="rtl" className="mx-auto max-w-5xl px-4 pb-14 pt-6">
        <nav aria-label="breadcrumbs" className="mb-3 text-[11px] text-muted-foreground">
          <Link to="/" className="hover:text-foreground">خانه</Link>
          <span className="mx-1">/</span>
          <span className="text-foreground">{def.heading}</span>
        </nav>
        <header className="mb-6">
          <h1 className="text-2xl font-extrabold md:text-3xl">{def.heading}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{def.description}</p>
        </header>

        {matches.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            محصولی در این دسته‌بندی موجود نیست.
          </p>
        ) : (
          <div dir="rtl" className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
            {matches.map((p) => {
              const hue = hueFor(p.id);
              const slug = slugForProduct(p);
              return (
                <Link
                  key={p.id}
                  to="/product/$id"
                  params={{ id: slug }}
                  className="group flex flex-col overflow-hidden rounded-2xl glass transition hover:-translate-y-1"
                >
                  <div className={`relative aspect-square w-full bg-gradient-to-br ${hue}`}>
                    {p.displayImage ? (
                      <img
                        src={p.displayImage}
                        alt={`${def.heading} — ${p.name}`}
                        className="absolute inset-0 h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-[10px] text-muted-foreground">
                        بدون تصویر
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-3">
                    <h2 className="truncate text-xs font-bold group-hover:text-primary md:text-sm">
                      {p.name || "بی‌نام"}
                    </h2>
                    <div className="mt-2 flex items-baseline gap-1">
                      <span className="text-sm font-extrabold text-emerald-400 tabular-nums">
                        {(p.salePrice || 0).toLocaleString("en-US")}
                      </span>
                      <span className="text-[10px] text-muted-foreground">تومان</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        <section className="mt-10">
          <h2 className="mb-3 text-sm font-bold">سایر دسته‌بندی‌ها</h2>
          <ul className="flex flex-wrap gap-2">
            {CATEGORY_LANDINGS.filter((c) => c.slug !== def.slug).map((c) => (
              <li key={c.slug}>
                <Link
                  to="/category/$cat"
                  params={{ cat: c.slug }}
                  className="rounded-full bg-white/5 px-3 py-1 text-xs hover:bg-white/10"
                >
                  {c.heading}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <Footer />
    </div>
  );
}
