import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/misc";
import { settingsApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { formatPrice } from "@/lib/format";

/**
 * Shipping is computed here for display only. The server recalculates it from
 * the same rules at checkout, so a stale cached setting can never change what
 * the customer is actually charged.
 */
export function useOrderTotals(subtotal: number) {
  const { data: settings } = useQuery({
    queryKey: queryKeys.settings.all,
    queryFn: settingsApi.get,
    staleTime: 5 * 60 * 1000,
  });

  const flatRate = settings?.shippingFlatRate ?? 0;
  const threshold = settings?.freeShippingThreshold ?? 0;
  const qualifiesFree = threshold > 0 && subtotal >= threshold;
  const shipping = subtotal === 0 || qualifiesFree ? 0 : flatRate;

  return {
    subtotal,
    shipping,
    total: subtotal + shipping,
    threshold,
    qualifiesFree,
    remainingForFree: threshold > 0 ? Math.max(0, threshold - subtotal) : 0,
    currency: settings?.currency ?? "Toman",
  };
}

export function OrderSummary({
  subtotal,
  children,
}: {
  subtotal: number;
  children?: React.ReactNode;
}) {
  const totals = useOrderTotals(subtotal);

  return (
    <Card>
      <CardContent className="space-y-4 p-5 pt-5">
        <h2 className="text-sm font-semibold">Order summary</h2>

        <dl className="space-y-2.5 text-sm">
          <Row label="Subtotal" value={`${formatPrice(totals.subtotal)} ${totals.currency}`} />
          <Row
            label="Shipping"
            value={
              totals.shipping === 0 ? "Free" : `${formatPrice(totals.shipping)} ${totals.currency}`
            }
            valueClassName={totals.shipping === 0 ? "text-success" : undefined}
          />
        </dl>

        {!totals.qualifiesFree && totals.remainingForFree > 0 && subtotal > 0 && (
          <p className="rounded-lg bg-accent px-3 py-2 text-xs text-accent-foreground">
            Add <span className="num font-medium">{formatPrice(totals.remainingForFree)}</span> more
            for free shipping.
          </p>
        )}

        <Separator />

        <div className="flex items-baseline justify-between">
          <span className="font-medium">Total</span>
          <span className="num text-lg font-semibold">
            {formatPrice(totals.total)}{" "}
            <span className="text-xs font-normal text-muted-foreground">{totals.currency}</span>
          </span>
        </div>

        {children}
      </CardContent>
    </Card>
  );
}

function Row({
  label,
  value,
  valueClassName,
}: {
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={`num font-medium ${valueClassName ?? ""}`}>{value}</dd>
    </div>
  );
}
