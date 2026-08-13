import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Package } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/misc";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/catalog/Pagination";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/account/OrderStatusBadge";
import { ordersApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { formatDate, formatPrice } from "@/lib/format";

export const Route = createFileRoute("/account/orders/")({
  validateSearch: z.object({ page: z.coerce.number().int().min(1).optional() }),
  component: OrderHistory,
});

function OrderHistory() {
  const { page = 1 } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.orders.mine(page),
    queryFn: () => ordersApi.mine(page),
  });

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (!data || data.items.length === 0) {
    return (
      <EmptyState
        icon={Package}
        title="No orders yet"
        description="When you place an order it will appear here with its status and tracking."
        action={
          <Button asChild>
            <Link to="/products">Browse products</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div>
      <ul className="space-y-3">
        {data.items.map((order) => (
          <li key={order.id}>
            <Card className="p-5 transition-shadow hover:shadow-md">
              <Link
                to="/account/orders/$id"
                params={{ id: order.id }}
                className="flex flex-wrap items-start justify-between gap-4"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="num font-medium">{order.orderNumber}</span>
                    <OrderStatusBadge status={order.status} />
                    <PaymentStatusBadge status={order.paymentStatus} />
                  </div>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    Placed {formatDate(order.createdAt)}
                  </p>
                  {order.shippingAddress && (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Shipping to {order.shippingAddress.recipient} —{" "}
                      {[order.shippingAddress.city, order.shippingAddress.line1]
                        .filter(Boolean)
                        .join("، ")}
                    </p>
                  )}
                </div>
                <div className="text-end">
                  <div className="num text-lg font-semibold">{formatPrice(order.grandTotal)}</div>
                  <span className="text-xs text-primary">View details</span>
                </div>
              </Link>
            </Card>
          </li>
        ))}
      </ul>

      <Pagination
        page={data.page}
        totalPages={data.totalPages}
        onChange={(next) => navigate({ search: { page: next } })}
      />
    </div>
  );
}
