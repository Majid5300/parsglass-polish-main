import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, PackageCheck, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container, SectionHeading } from "@/components/layout/Container";
import { StorefrontLayout } from "@/components/layout/StorefrontLayout";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { assetUrl } from "@/lib/api/client";
import { categoriesApi, productsApi, settingsApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";

const FEATURED_FILTERS = { featured: true, perPage: 8 } as const;
const NEWEST_FILTERS = { sort: "newest", perPage: 8 } as const;

export const Route = createFileRoute("/")({
  /**
   * Prefetch on the server so the prerendered HTML ships with real products
   * rather than an empty shell — the difference between a page a crawler can
   * read and one it can't.
   */
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient
        .ensureQueryData({ queryKey: queryKeys.categories.all, queryFn: categoriesApi.list })
        .catch(() => []),
      context.queryClient
        .ensureQueryData({
          queryKey: queryKeys.products.list(FEATURED_FILTERS),
          queryFn: () => productsApi.list(FEATURED_FILTERS),
        })
        .catch(() => null),
      context.queryClient
        .ensureQueryData({ queryKey: queryKeys.settings.all, queryFn: settingsApi.get })
        .catch(() => null),
    ]);
  },
  component: HomePage,
});

function HomePage() {
  const { data: settings } = useQuery({
    queryKey: queryKeys.settings.all,
    queryFn: settingsApi.get,
  });
  const { data: categories = [] } = useQuery({
    queryKey: queryKeys.categories.all,
    queryFn: categoriesApi.list,
  });
  const { data: featured, isLoading: featuredLoading } = useQuery({
    queryKey: queryKeys.products.list(FEATURED_FILTERS),
    queryFn: () => productsApi.list(FEATURED_FILTERS),
  });
  const { data: newest, isLoading: newestLoading } = useQuery({
    queryKey: queryKeys.products.list(NEWEST_FILTERS),
    queryFn: () => productsApi.list(NEWEST_FILTERS),
  });

  return (
    <StorefrontLayout>
      <Hero storeName={settings?.storeName} tagline={settings?.tagline} />

      {categories.length > 0 && (
        <Container className="mt-14">
          <SectionHeading
            title="Shop by category"
            description="Browse the catalog by the aisle you need."
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map((c) => (
              <Link
                key={c.id}
                to="/products"
                search={{ category: c.slug, page: 1 }}
                className="group overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:shadow-md"
              >
                <div className="aspect-[16/10] overflow-hidden bg-surface">
                  {c.imageUrl && (
                    <img
                      src={assetUrl(c.imageUrl)}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  )}
                </div>
                <div className="p-3">
                  <div className="text-sm font-medium group-hover:text-primary">{c.name}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    <span className="num">{c.productCount ?? 0} products</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </Container>
      )}

      <Container className="mt-16">
        <SectionHeading
          title="Featured"
          description="Hand-picked products from across the catalog."
          action={
            <Button variant="ghost" size="sm" asChild>
              <Link to="/products" search={{ featured: true, page: 1 }}>
                View all <ArrowLeft className="rtl:rotate-0 ltr:rotate-180" />
              </Link>
            </Button>
          }
        />
        <ProductGrid products={featured?.items ?? []} loading={featuredLoading} />
      </Container>

      <TrustRow />

      <Container className="mt-16">
        <SectionHeading
          title="New arrivals"
          action={
            <Button variant="ghost" size="sm" asChild>
              <Link to="/products" search={{ sort: "newest", page: 1 }}>
                View all <ArrowLeft className="rtl:rotate-0 ltr:rotate-180" />
              </Link>
            </Button>
          }
        />
        <ProductGrid products={newest?.items ?? []} loading={newestLoading} />
      </Container>
    </StorefrontLayout>
  );
}

function Hero({ storeName, tagline }: { storeName?: string; tagline?: string }) {
  return (
    <section className="border-b border-border bg-surface">
      <Container className="py-16 sm:py-24">
        <div className="max-w-2xl">
          <span className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            Wholesale &amp; retail
          </span>
          <h1 className="mt-5 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
            {storeName ?? "Storefront"}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
            {tagline ?? "A minimal commerce template — clean, fast, and ready to adapt."}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" asChild>
              <Link to="/products">Browse products</Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/products" search={{ featured: true, page: 1 }}>
                See featured
              </Link>
            </Button>
          </div>
        </div>
      </Container>
    </section>
  );
}

const TRUST_ITEMS = [
  {
    icon: Truck,
    title: "Fast dispatch",
    body: "Orders leave the warehouse within one working day.",
  },
  {
    icon: ShieldCheck,
    title: "Genuine stock",
    body: "Every item is sourced from an authorised supplier.",
  },
  {
    icon: RotateCcw,
    title: "7-day returns",
    body: "Send anything back within a week, no questions.",
  },
  {
    icon: PackageCheck,
    title: "Wholesale pricing",
    body: "Tiered pack sizes for resellers and retailers.",
  },
];

function TrustRow() {
  return (
    <section className="mt-16 border-y border-border bg-surface">
      <Container className="grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
        {TRUST_ITEMS.map(({ icon: Icon, title, body }) => (
          <div key={title} className="flex gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-card text-primary">
              <Icon className="size-5" />
            </div>
            <div>
              <h3 className="text-sm font-medium">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </div>
          </div>
        ))}
      </Container>
    </section>
  );
}
