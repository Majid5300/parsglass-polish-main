import { Link } from "@tanstack/react-router";
import { ShoppingBag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { assetUrl } from "@/lib/api/client";
import { discountPercent, formatNumber, formatPrice } from "@/lib/format";
import { cartStore } from "@/hooks/use-cart";
import type { Product } from "@/lib/api/types";
import { toast } from "sonner";

export function ProductCard({ product }: { product: Product }) {
  const off = discountPercent(product.price, product.compareAtPrice);
  const outOfStock = product.stock <= 0;

  function quickAdd(e: React.MouseEvent) {
    // The whole card is a link — don't navigate when the add button is hit.
    e.preventDefault();
    e.stopPropagation();
    cartStore.add(
      {
        productId: product.id,
        variantId: null,
        slug: product.slug,
        name: product.name,
        variantName: "",
        imageUrl: product.images[0] ?? null,
        unitPrice: product.price,
        minOrder: product.minOrder,
        maxStock: product.stock,
      },
      product.minOrder,
    );
    toast.success("Added to cart", { description: product.name });
  }

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:shadow-md">
      <Link
        to="/products/$slug"
        params={{ slug: product.slug }}
        className="relative block aspect-square overflow-hidden bg-surface"
      >
        {product.images[0] ? (
          <img
            src={assetUrl(product.images[0])}
            alt={product.name}
            loading="lazy"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-xs text-muted-foreground">
            No image
          </div>
        )}

        <div className="absolute start-2 top-2 flex flex-col gap-1.5">
          {off !== null && <Badge variant="destructive">−{off}%</Badge>}
          {product.isFeatured && off === null && <Badge>Featured</Badge>}
        </div>
        {outOfStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/70">
            <Badge variant="neutral">Out of stock</Badge>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-3.5">
        {product.brand && (
          <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {product.brand}
          </span>
        )}
        <Link to="/products/$slug" params={{ slug: product.slug }} className="mt-0.5">
          <h3 className="line-clamp-2 text-sm font-medium leading-snug transition-colors group-hover:text-primary">
            {product.name}
          </h3>
        </Link>

        <div className="mt-auto pt-3">
          <div className="flex items-baseline gap-2">
            <span className="num text-base font-semibold">{formatPrice(product.price)}</span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="num text-xs text-muted-foreground line-through">
                {formatPrice(product.compareAtPrice)}
              </span>
            )}
          </div>
          {product.minOrder > 1 && (
            <p className="mt-1 text-[11px] text-muted-foreground">
              <span>Min. order {formatNumber(product.minOrder)}</span>
            </p>
          )}

          <Button
            size="sm"
            variant="outline"
            className="mt-3 w-full"
            onClick={quickAdd}
            disabled={outOfStock}
          >
            <ShoppingBag />
            Add to cart
          </Button>
        </div>
      </div>
    </article>
  );
}
