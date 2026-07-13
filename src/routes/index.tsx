import { createFileRoute, Link } from "@tanstack/react-router";
import { Navbar } from "@/components/site/Navbar";
import { HeroSlider } from "@/components/site/HeroSlider";
import { Products } from "@/components/site/Products";
import { NewModels } from "@/components/site/NewModels";
import { WhyUs } from "@/components/site/WhyUs";
import { Footer } from "@/components/site/Footer";
import { NotificationBanner } from "@/components/site/NotificationBanner";
import { ArticlesSection } from "@/components/site/ArticlesSection";
import { Search, Sparkles } from "lucide-react";
import {
  bannersApi,
  newModelsRowsApi,
  productsApi,
  settingsApi,
  articlesApi,
  whyUsApi,
} from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { CATEGORY_LANDINGS } from "@/lib/slug";

export const Route = createFileRoute("/")({
  // Pre-hydrate every homepage section so the SSR/prerendered HTML that
  // Google crawls already contains real content — otherwise the initial
  // paint is an empty shell that only fills in after client hydration.
  loader: async ({ context }) => {
    const [banners, newModelsRows, settings, products, articles, whyUs] = await Promise.all([
      context.queryClient
        .ensureQueryData({
          queryKey: queryKeys.banners.all,
          queryFn: bannersApi.list,
        })
        .catch(() => [] as Awaited<ReturnType<typeof bannersApi.list>>),
      context.queryClient
        .ensureQueryData({
          queryKey: queryKeys.newModelsRows.all,
          queryFn: newModelsRowsApi.list,
        })
        .catch(() => [] as Awaited<ReturnType<typeof newModelsRowsApi.list>>),
      context.queryClient
        .ensureQueryData({
          queryKey: queryKeys.settings.all,
          queryFn: settingsApi.get,
        })
        .catch(() => undefined),
      context.queryClient
        .ensureQueryData({
          queryKey: queryKeys.products.all,
          queryFn: productsApi.list,
        })
        .catch(() => [] as Awaited<ReturnType<typeof productsApi.list>>),
      context.queryClient
        .ensureQueryData({
          queryKey: queryKeys.articles.all,
          queryFn: articlesApi.list,
        })
        .catch(() => []),
      context.queryClient
        .ensureQueryData({
          queryKey: queryKeys.whyUs.all,
          queryFn: whyUsApi.list,
        })
        .catch(() => []),
    ]);
    return { banners, newModelsRows, settings, products, articles, whyUs };
  },
  head: ({ loaderData }) => {
    const settings = loaderData?.settings;
    const products = loaderData?.products ?? [];
    const phones = settings?.contact?.phones ?? [];

    // Local wholesale storefront markup — helps Google associate the site
    // with Iranian address/phone data and show rich results for wholesale
    // queries. AggregateOffer summarizes the catalog's IRR price range.
    const priced = products
      .filter((p) => (p.salePrice ?? 0) > 0)
      .map((p) => p.salePrice ?? 0);
    const aggregate =
      priced.length > 0
        ? {
            "@type": "AggregateOffer",
            priceCurrency: "IRR",
            lowPrice: Math.min(...priced),
            highPrice: Math.max(...priced),
            offerCount: priced.length,
          }
        : undefined;

    const localBusiness = {
      "@context": "https://schema.org",
      "@type": "Store",
      name: "پارس گلس",
      description:
        "عرضه‌کننده تخصصی گلس، محافظ صفحه و لنز دوربین موبایل به صورت عمده در ایران.",
      image: settings?.logoUrl || undefined,
      telephone: phones.length > 0 ? phones : undefined,
      address: {
        "@type": "PostalAddress",
        addressCountry: "IR",
        addressLocality: "تهران",
      },
      areaServed: "IR",
      currenciesAccepted: "IRR",
      makesOffer: aggregate ? { ...aggregate } : undefined,
    };

    return {
      meta: [
        { title: "پارس گلس | فروش عمده گلس و محافظ صفحه گوشی موبایل" },
        {
          name: "description",
          content:
            "پارس گلس — عرضه‌کننده تخصصی گلس، محافظ صفحه و لنز دوربین موبایل به صورت عمده با بهترین کیفیت و قیمت همکار برای همکاران سراسر ایران.",
        },
        { property: "og:title", content: "پارس گلس | فروش عمده گلس موبایل" },
        {
          property: "og:description",
          content: "فروش عمده گلس معمولی، مات، پرایوسی، سرامیکی و محافظ لنز موبایل.",
        },
      ],
      links: [{ rel: "canonical", href: "/" }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify(localBusiness),
        },
      ],
    };
  },
  component: Home,
});

function Home() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <NotificationBanner />
      <main className="pb-6">
        <HeroSlider />
        <section className="px-4 pt-4">
          <Link
            to="/glass-finder" search={{ q: undefined } as any}
            className="mx-auto flex max-w-3xl md:max-w-2xl items-center justify-between gap-3 rounded-2xl glass-strong border border-white/10 px-4 py-3 md:py-4 shadow-lg shadow-primary/10 transition hover:bg-white/10"
          >
            <span className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary text-white">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="flex flex-col text-right">
                <span className="text-sm font-extrabold" style={{ color: "#0ea5e9" }}>
                  گلس فایندر
                </span>
                <span className="text-[10px] text-muted-foreground">
                  با یه کلیک، گلس‌های مشابه رو پیدا کن
                </span>
              </span>
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/5">
              <Search className="h-4 w-4" />
            </span>
          </Link>
        </section>
        <Products />
        <NewModels />

        {/* Crawlable links to category landing pages for SEO. */}
        <nav aria-label="دسته‌بندی محصولات" className="mx-auto mt-10 max-w-7xl px-4">
          <h2 className="mb-4 text-base font-extrabold md:text-lg">دسته‌بندی محصولات</h2>
          <ul className="flex flex-wrap gap-2">
            {CATEGORY_LANDINGS.map((c) => (
              <li key={c.slug}>
                <Link
                  to="/category/$cat"
                  params={{ cat: c.slug }}
                  className="rounded-full glass px-4 py-2 text-xs font-bold hover:bg-white/10 md:text-sm"
                >
                  {c.heading}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <ArticlesSection />
        <WhyUs />
      </main>

      <Footer />
    </div>
  );
}
