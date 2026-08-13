import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/misc";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/account/OrderStatusBadge";
import { ordersApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { assetUrl } from "@/lib/api/client";
import { formatDateTime, formatPrice } from "@/lib/format";

export const Route = createFileRoute("/account/orders/$id")({
  // `?payment=mock` is what the stubbed gateway redirects back with.
  validateSearch: z.object({ payment: z.string().optional() }),
  component: OrderDetailPage,
});

function OrderDetailPage() {
  const { id } = Route.useParams();
  const { payment } = Route.useSearch();

  const {
    data: order,
    isLoading,
    isError,
  } = useQuery({
    queryKey: queryKeys.orders.detail(id),
    queryFn: () => ordersApi.detail(id),
  });

  if (isLoading) return <Skeleton className="h-96 w-full rounded-xl" />;

  if (isError || !order) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <p className="font-medium">Order not found</p>
          <Button className="mt-4" variant="outline" asChild>
            <Link to="/account/orders">Back to orders</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" asChild className="-ms-2">
        <Link to="/account/orders">
          <ChevronLeft className="rtl:rotate-0 ltr:rotate-180" /> All orders
        </Link>
      </Button>

      {payment === "mock" && (
        <div className="rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm">
          Payment is stubbed in this template — the order was created with an{" "}
          <strong>unpaid</strong> status. Connect a real gateway in{" "}
          <code className="text-xs">server/src/lib/payment.ts</code>.
        </div>
      )}

      <Card>
        <CardContent className="p-5 pt-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="num text-lg font-semibold">{order.orderNumber}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Placed {formatDateTime(order.createdAt)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <OrderStatusBadge status={order.status} />
              <PaymentStatusBadge status={order.paymentStatus} />
            </div>
          </div>

          {order.shippingAddress && (
            <>
              <Separator className="my-4" />
              <h3 className="mb-2 text-sm font-medium">Shipping to</h3>
              <p className="text-sm text-muted-foreground">
                {order.shippingAddress.recipient}
                <br />
                {[
                  order.shippingAddress.province,
                  order.shippingAddress.city,
                  order.shippingAddress.line1,
                ]
                  .filter(Boolean)
                  .join("، ")}
                <br />
                <span className="num">{order.shippingAddress.phone}</span>
                {order.shippingAddress.postalCode && (
                  <>
                    {" · "}
                    <span className="num">{order.shippingAddress.postalCode}</span>
                  </>
                )}
              </p>
            </>
          )}

          {order.note && (
            <>
              <Separator className="my-4" />
              <h3 className="mb-1 text-sm font-medium">Note</h3>
              <p className="text-sm text-muted-foreground">{order.note}</p>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5 pt-5">
          <h3 className="mb-4 text-sm font-semibold">Items</h3>
          <ul className="divide-y divide-border">
            {order.items.map((item) => (
              <li key={item.id} className="flex items-center gap-3 py-3">
                <div className="size-14 shrink-0 overflow-hidden rounded-lg border border-border bg-surface">
                  {item.imageUrl && (
                    <img src={assetUrl(item.imageUrl)} alt="" className="size-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{item.productName}</p>
                  <p className="text-xs text-muted-foreground">
                    <span className="num">
                      {item.variantName && `${item.variantName} · `}
                      {item.quantity} × {formatPrice(item.unitPrice)}
                      {item.sku && ` · ${item.sku}`}
                    </span>
                  </p>
                </div>
                <span className="num text-sm font-semibold">{formatPrice(item.lineTotal)}</span>
              </li>
            ))}
          </ul>

          <Separator className="my-4" />

          <dl className="space-y-2 text-sm">
            <Row label="Subtotal" value={formatPrice(order.subtotal)} />
            {order.discountTotal > 0 && (
              <Row label="Discount" value={`− ${formatPrice(order.discountTotal)}`} />
            )}
            <Row
              label="Shipping"
              value={order.shippingTotal === 0 ? "Free" : formatPrice(order.shippingTotal)}
            />
            <Separator className="my-2" />
            <div className="flex items-baseline justify-between">
              <dt className="font-medium">Total</dt>
              <dd className="num text-lg font-semibold">{formatPrice(order.grandTotal)}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="num font-medium">{value}</dd>
    </div>
  );
}
