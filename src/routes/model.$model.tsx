import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { modelsApi, productsApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import type { Model } from "@/lib/api/types";
import { Navbar } from "@/components/site/Navbar";
import { Footer } from "@/components/site/Footer";
import { GLASS_TYPES } from "@/data/glass-types";
import { slugForProduct } from "@/lib/slug";


const HUE_FALLBACK = "from-sky-400/30 to-indigo-400/30";
function hueFor(id: string): string {
  return GLASS_TYPES.find((t) => t.id === id)?.hue || HUE_FALLBACK;
}

export const Route = createFileRoute("/model/$model")({
  loader: async ({ params }) => {
    try {
      const all = await modelsApi.list();
      const model = all.find((m) => m.id === params.model) ?? null;
      return { model };
    } catch {
      return { model: null as Model | null };
    }
  },
  head: ({ loaderData, params }) => {
    const m = loaderData?.model;
    const title = m
      ? `گلس و محافظ صفحه مناسب ${m.name} | پارس گلس`
      : "گلس فایندر | پارس گلس";
    const desc = m
      ? `گلس، محافظ صفحه و لنز دوربین مناسب گوشی ${m.name} (${m.brand}) — لیست کامل محصولات سازگار و مدل‌های مشابه در پارس گلس.`
      : "جست‌وجوی گلس مناسب گوشی شما در پارس گلس.";
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "website" },
        { property: "og:url", content: `/model/${params.model}` },
      ],
      links: [{ rel: "canonical", href: `/model/${params.model}` }],
    };
  },
  component: GlassFinderModelPage,
  notFoundComponent: () => (
    <div dir="rtl" className="p-8 text-center text-sm text-muted-foreground">
      این مدل پیدا نشد.
    </div>
  ),
});

function GlassFinderModelPage() {
  const { model } = Route.useLoaderData();

  const { data: products = [] } = useQuery({
    queryKey: queryKeys.products.all,
    queryFn: productsApi.list,
  });

  const compatible = useMemo(() => {
    if (!model) return [];
    return products.filter((p) => p.models.some((pm) => pm.modelId === model.id));
  }, [products, model]);

  if (!model) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <main dir="rtl" className="mx-auto max-w-3xl px-4 py-16 text-center">
          <h1 className="text-2xl font-extrabold">مدل پیدا نشد</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            شاید حذف شده باشد یا آدرس اشتباه باشد.
          </p>
          <Link
            to="/glass-finder"
            className="mt-6 inline-flex rounded-xl btn-primary-gradient px-5 py-2.5 text-sm font-bold"
          >
            بازگشت به گلس فایندر
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Navbar />
      <main dir="rtl" className="mx-auto max-w-5xl px-4 pt-6 pb-14">
        <nav aria-label="breadcrumbs" className="text-[11px] text-muted-foreground mb-3">
          <Link to="/" className="hover:text-foreground">خانه</Link>
          <span className="mx-1">/</span>
          <Link to="/glass-finder" className="hover:text-foreground">گلس فایندر</Link>
          <span className="mx-1">/</span>
          <span className="text-foreground">{model.name}</span>
        </nav>

        <header className="mb-8">
          <h1 className="text-2xl font-extrabold md:text-3xl">
            گلس و محافظ صفحه مناسب {model.name}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            برند: {model.brand} — نوع: {model.kind === "lens" ? "لنز دوربین" : "گلس / محافظ صفحه"}
          </p>
        </header>

        <section>
          <h2 className="mb-4 text-lg font-bold">محصولات سازگار</h2>
          {compatible.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              فعلاً محصول ثبت‌شده‌ای برای این مدل نیست. به‌زودی اضافه می‌کنیم.
            </p>
          ) : (
            <div dir="rtl" className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
              {compatible.map((p) => {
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
                          alt={`گلس مناسب ${model.name} — ${p.name}`}
                          loading="lazy"
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center text-[10px] text-muted-foreground">
                          بدون تصویر
                        </div>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-3">
                      <h3 className="text-xs font-bold md:text-sm truncate group-hover:text-primary">
                        {p.name || "بی‌نام"}
                      </h3>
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
        </section>

        {model.similar && model.similar.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-3 text-sm font-bold">مدل‌های مشابه</h2>
            <div className="flex flex-wrap gap-2">
              {model.similar.map((s: string) => (
                <span key={s} className="rounded-full bg-white/5 px-3 py-1 text-xs">
                  {s}
                </span>
              ))}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
