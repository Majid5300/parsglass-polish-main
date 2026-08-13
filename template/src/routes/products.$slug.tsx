import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Check, ChevronLeft, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/misc";
import { Container, SectionHeading } from "@/components/layout/Container";
import { StorefrontLayout } from "@/components/layout/StorefrontLayout";
import { ProductGallery } from "@/components/catalog/ProductGallery";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { QuantityStepper } from "@/components/catalog/QuantityStepper";
import { cartStore } from "@/hooks/use-cart";
import { productsApi, settingsApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { discountPercent, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ProductVariant } from "@/lib/api/types";

export const Route = createFileRoute("/products/$slug")({
  loader: async ({ context, params }) => {
    await context.queryClient
      .ensureQueryData({
        queryKey: queryKeys.products.detail(params.slug),
        queryFn: () => productsApi.detail(params.slug),
      })
      .catch(() => null);
  },
  head: ({ params }) => ({ meta: [{ title: `${params.slug} — Storefront` }] }),
  component: ProductDetailPage,
});

function ProductDetailPage() {
  const { slug } = Route.useParams();
  const {
    data: product,
    isLoading,
    isError,
  } = useQuery({
    queryKey: queryKeys.products.detail(slug),
    queryFn: () => productsApi.detail(slug),
  });
  const { data: settings } = useQuery({
    queryKey: queryKeys.settings.all,
    queryFn: settingsApi.get,
  });

  const [variantId, setVariantId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);

  const variant: ProductVariant | undefined = useMemo(
    () => product?.variants.find((v) => v.id === variantId),
    [product, variantId],
  );

  // A product with variants requires an explicit choice; one without is
  // implicitly "selected" the moment the page loads.
  const needsVariant = (product?.variants.length ?? 0) > 0 && !variant;
  const unitPrice = (product?.price ?? 0) + (variant?.priceDelta ?? 0);
  const stock = variant ? variant.stock : (product?.stock ?? 0);
  const minOrder = product?.minOrder ?? 1;
  const off = discountPercent(unitPrice, product?.compareAtPrice ?? null);

  if (isLoading) return <DetailSkeleton />;
  if (isError || !product) {
    return (
      <StorefrontLayout>
        <Container className="py-20 text-center">
          <h1 className="text-xl font-semibold">Product not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This product may have been removed from the catalog.
          </p>
          <Button className="mt-6" asChild>
            <Link to="/products">Back to products</Link>
          </Button>
        </Container>
      </StorefrontLayout>
    );
  }

  function addToCart() {
    if (!product) return;
    if (needsVariant) {
      toast.error("Choose an option first");
      return;
    }
    cartStore.add(
      {
        productId: product.id,
        variantId: variant?.id ?? null,
        slug: product.slug,
        name: product.name,
        variantName: variant?.name ?? "",
        imageUrl: product.images[0] ?? null,
        unitPrice,
        minOrder,
        maxStock: stock,
      },
      Math.max(quantity, minOrder),
    );
    toast.success("Added to cart", {
      description: variant ? `${product.name} — ${variant.name}` : product.name,
    });
  }

  const specs = Object.entries(product.attributes ?? {});

  return (
    <StorefrontLayout>
      <Container className="py-8 sm:py-12">
        <nav className="mb-6 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Link to="/products" className="hover:text-foreground">
            Products
          </Link>
          <ChevronLeft className="size-3.5 rtl:rotate-0 ltr:rotate-180" />
          {product.categorySlug && (
            <>
              <Link
                to="/products"
                search={{ category: product.categorySlug, page: 1 }}
                className="hover:text-foreground"
              >
                {product.categoryName}
              </Link>
              <ChevronLeft className="size-3.5 rtl:rotate-0 ltr:rotate-180" />
            </>
          )}
          <span className="truncate text-foreground">{product.name}</span>
        </nav>

        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
          <ProductGallery images={product.images} alt={product.name} />

          <div>
            {product.brand && (
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {product.brand}
              </span>
            )}
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
              {product.name}
            </h1>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className="num text-3xl font-semibold">{formatPrice(unitPrice)}</span>
              <span className="text-sm text-muted-foreground">{settings?.currency ?? "Toman"}</span>
              {product.compareAtPrice && product.compareAtPrice > unitPrice && (
                <>
                  <span className="num text-sm text-muted-foreground line-through">
                    {formatPrice(product.compareAtPrice)}
                  </span>
                  {off !== null && <Badge variant="destructive">−{off}%</Badge>}
                </>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {stock > 0 ? (
                <Badge variant="success">
                  <Check className="size-3" /> In stock
                </Badge>
              ) : (
                <Badge variant="neutral">Out of stock</Badge>
              )}
              {product.sku && (
                <span className="num text-xs text-muted-foreground">SKU {product.sku}</span>
              )}
              {minOrder > 1 && (
                <Badge variant="outline">
                  Min. order <span className="num">{minOrder}</span>
                </Badge>
              )}
            </div>

            {product.description && (
              <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
                {product.description}
              </p>
            )}

            {product.variants.length > 0 && (
              <div className="mt-6">
                <h2 className="mb-2.5 text-sm font-medium">Options</h2>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v) => {
                    const selected = v.id === variantId;
                    const soldOut = v.stock <= 0;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        disabled={soldOut}
                        onClick={() => {
                          setVariantId(selected ? null : v.id);
                          setQuantity(minOrder);
                        }}
                        className={cn(
                          // Plain inline content, not flex: flex items order by
                          // `direction` (always RTL here), which would put the
                          // price delta before an English variant name. As
                          // inline text the button's plaintext bidi context
                          // orders them by the label's own language instead.
                          "rounded-lg border px-3.5 py-2 text-sm transition-colors",
                          selected
                            ? "border-primary bg-primary/8 font-medium text-primary"
                            : "border-input hover:border-ring hover:bg-accent",
                          soldOut && "cursor-not-allowed opacity-40 line-through",
                        )}
                      >
                        {v.name}
                        {v.priceDelta !== 0 && (
                          <>
                            {" "}
                            <span className="num text-xs opacity-70">
                              {v.priceDelta > 0 ? "+" : "−"}
                              {formatPrice(Math.abs(v.priceDelta))}
                            </span>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <Separator className="my-6" />

            <div className="flex flex-wrap items-center gap-3">
              <QuantityStepper
                value={quantity}
                onChange={setQuantity}
                min={minOrder}
                max={stock > 0 ? stock : minOrder}
              />
              <Button size="lg" className="flex-1" onClick={addToCart} disabled={stock <= 0}>
                <ShoppingBag />
                {stock <= 0 ? "Out of stock" : "Add to cart"}
              </Button>
            </div>
            {needsVariant && (
              <p className="mt-2 text-xs text-muted-foreground">Select an option to continue.</p>
            )}

            {specs.length > 0 && (
              <div className="mt-8">
                <h2 className="mb-3 text-sm font-medium">Specifications</h2>
                <dl className="divide-y divide-border rounded-xl border border-border">
                  {specs.map(([key, value]) => (
                    <div key={key} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
                      <dt className="text-muted-foreground">{key.replace(/_/g, " ")}</dt>
                      <dd className="text-end font-medium">
                        {Array.isArray(value) ? value.join("، ") : String(value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>

        {product.related.length > 0 && (
          <section className="mt-20">
            <SectionHeading title="You might also like" />
            <ProductGrid products={product.related} />
          </section>
        )}
      </Container>
    </StorefrontLayout>
  );
}

function DetailSkeleton() {
  return (
    <StorefrontLayout>
      <Container className="py-12">
        <div className="grid animate-pulse gap-8 lg:grid-cols-2 lg:gap-12">
          <div className="aspect-square rounded-xl bg-muted" />
          <div className="space-y-4">
            <div className="h-4 w-24 rounded bg-muted" />
            <div className="h-8 w-3/4 rounded bg-muted" />
            <div className="h-10 w-40 rounded bg-muted" />
            <div className="h-24 w-full rounded bg-muted" />
            <div className="h-12 w-full rounded bg-muted" />
          </div>
        </div>
      </Container>
    </StorefrontLayout>
  );
}
