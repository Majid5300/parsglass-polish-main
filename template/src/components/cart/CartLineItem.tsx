import { Link } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { QuantityStepper } from "@/components/catalog/QuantityStepper";
import { assetUrl } from "@/lib/api/client";
import { formatPrice } from "@/lib/format";
import { cartStore, type CartLine as CartLineType } from "@/hooks/use-cart";
import { cn } from "@/lib/utils";

export function CartLineItem({
  line,
  compact = false,
  onNavigate,
}: {
  line: CartLineType;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex gap-3 py-4">
      <Link
        to="/products/$slug"
        params={{ slug: line.slug }}
        onClick={onNavigate}
        className={cn(
          "shrink-0 overflow-hidden rounded-lg border border-border bg-surface",
          compact ? "size-16" : "size-20 sm:size-24",
        )}
      >
        {line.imageUrl ? (
          <img
            src={assetUrl(line.imageUrl)}
            alt={line.name}
            className="size-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-[10px] text-muted-foreground">
            No image
          </div>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link to="/products/$slug" params={{ slug: line.slug }} onClick={onNavigate}>
              <h3 className="line-clamp-2 text-sm font-medium leading-snug hover:text-primary">
                {line.name}
              </h3>
            </Link>
            {line.variantName && (
              <p className="mt-0.5 text-xs text-muted-foreground">{line.variantName}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => cartStore.remove(line.productId, line.variantId)}
            className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            aria-label={`Remove ${line.name}`}
          >
            <Trash2 className="size-4" />
          </button>
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
          <QuantityStepper
            size="sm"
            value={line.quantity}
            min={line.minOrder}
            max={line.maxStock}
            onChange={(q) => cartStore.setQuantity(line.productId, line.variantId, q)}
          />
          <div className="text-end">
            <div className="num text-sm font-semibold">
              {formatPrice(line.unitPrice * line.quantity)}
            </div>
            {line.quantity > 1 && (
              <div className="text-[11px] text-muted-foreground">
                <span className="num">{formatPrice(line.unitPrice)} each</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
