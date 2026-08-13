import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/misc";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Field } from "@/components/ui/label";
import { AdminPageHeader } from "@/components/admin/AdminShell";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/account/OrderStatusBadge";
import { adminApi, ordersApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { ApiError, assetUrl } from "@/lib/api/client";
import { formatDateTime, formatPrice } from "@/lib/format";
import { ORDER_STATUSES } from "@/lib/api/types";

export const Route = createFileRoute("/admin/orders/$id")({
  component: AdminOrderDetail,
});

function AdminOrderDetail() {
  const { id } = Route.useParams();
  const queryClient = useQueryClient();

  // Admins reuse the customer endpoint — the API widens it to any order when
  // the caller has the admin role.
  const { data: order, isLoading } = useQuery({
    queryKey: queryKeys.orders.detail(id),
    queryFn: () => ordersApi.detail(id),
  });
  const { data: customer } = useQuery({
    queryKey: queryKeys.admin.orderCustomer(id),
    queryFn: () => adminApi.orderCustomer(id),
  });

  const update = useMutation({
    mutationFn: (body: { status?: string; paymentStatus?: string }) =>
      adminApi.updateOrder(id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.orders.detail(id) });
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.stats });
      toast.success("Order updated");
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "Could not update"),
  });

  if (isLoading) return <Skeleton className="h-96 w-full rounded-xl" />;

  if (!order) {
    return (
      <>
        <AdminPageHeader title="Order not found" />
        <Button variant="outline" asChild>
          <Link to="/admin/orders">Back to orders</Link>
        </Button>
      </>
    );
  }

  return (
    <>
      <Button variant="ghost" size="sm" asChild className="-ms-2 mb-3">
        <Link to="/admin/orders">
          <ChevronLeft className="rtl:rotate-0 ltr:rotate-180" /> All orders
        </Link>
      </Button>

      <AdminPageHeader
        title={order.orderNumber}
        description={`Placed ${formatDateTime(order.createdAt)}`}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
        <Card>
          <CardContent className="p-5 pt-5">
            <h2 className="mb-4 text-sm font-semibold">Items</h2>
            <ul className="divide-y divide-border">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-3">
                  <div className="size-12 shrink-0 overflow-hidden rounded-lg border border-border bg-surface">
                    {item.imageUrl && (
                      <img
                        src={assetUrl(item.imageUrl)}
                        alt=""
                        className="size-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {item.productId ? (
                        item.productName
                      ) : (
                        <>
                          {item.productName}{" "}
                          <span className="text-xs font-normal text-muted-foreground">
                            (deleted product)
                          </span>
                        </>
                      )}
                    </p>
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
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="num font-medium">{formatPrice(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Shipping</dt>
                <dd className="num font-medium">
                  {order.shippingTotal === 0 ? "Free" : formatPrice(order.shippingTotal)}
                </dd>
              </div>
              <Separator className="my-2" />
              <div className="flex items-baseline justify-between">
                <dt className="font-medium">Total</dt>
                <dd className="num text-lg font-semibold">{formatPrice(order.grandTotal)}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardContent className="space-y-4 p-5 pt-5">
              <h2 className="text-sm font-semibold">Status</h2>
              <div className="flex flex-wrap gap-2">
                <OrderStatusBadge status={order.status} />
                <PaymentStatusBadge status={order.paymentStatus} />
              </div>

              <Field label="Order status" htmlFor="order-status">
                <Select value={order.status} onValueChange={(v) => update.mutate({ status: v })}>
                  <SelectTrigger id="order-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ORDER_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field label="Payment status" htmlFor="payment-status">
                <Select
                  value={order.paymentStatus}
                  onValueChange={(v) => update.mutate({ paymentStatus: v })}
                >
                  <SelectTrigger id="payment-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["unpaid", "paid", "refunded"].map((s) => (
                      <SelectItem key={s} value={s}>
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 pt-5">
              <h2 className="mb-3 text-sm font-semibold">Customer</h2>
              <p className="text-sm font-medium">{customer?.name || "—"}</p>
              <p className="num text-sm text-muted-foreground">{order.userPhone}</p>
              {customer?.email && <p className="text-sm text-muted-foreground">{customer.email}</p>}

              {order.shippingAddress && (
                <>
                  <Separator className="my-4" />
                  <h3 className="mb-2 text-sm font-medium">Shipping address</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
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
                  <h3 className="mb-1 text-sm font-medium">Customer note</h3>
                  <p className="text-sm text-muted-foreground">{order.note}</p>
                </>
              )}

              {order.paymentRef && (
                <>
                  <Separator className="my-4" />
                  <h3 className="mb-1 text-sm font-medium">Payment reference</h3>
                  <p className="num break-all text-xs text-muted-foreground">{order.paymentRef}</p>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
