import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ShoppingCart } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/misc";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AdminPageHeader } from "@/components/admin/AdminShell";
import { Pagination } from "@/components/catalog/Pagination";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/account/OrderStatusBadge";
import { adminApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { formatDate, formatNumber, formatPrice } from "@/lib/format";
import { ORDER_STATUSES } from "@/lib/api/types";

export const Route = createFileRoute("/admin/orders/")({
  validateSearch: z.object({
    page: z.coerce.number().int().min(1).optional(),
    status: z.enum(ORDER_STATUSES).optional(),
  }),
  component: AdminOrderList,
});

function AdminOrderList() {
  const { page = 1, status } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.admin.orders(page, status),
    queryFn: () => adminApi.orders(page, status),
  });

  return (
    <>
      <AdminPageHeader
        title="Orders"
        description={data ? `${formatNumber(data.total)} orders` : undefined}
        action={
          <Select
            value={status ?? "all"}
            onValueChange={(v) =>
              navigate({
                search: { status: v === "all" ? undefined : (v as typeof status), page: 1 },
              })
            }
          >
            <SelectTrigger className="w-44">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {ORDER_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      {isLoading ? (
        <Card className="space-y-2 p-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </Card>
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="No orders"
          description={
            status ? `No orders with status "${status}".` : "Orders will appear here once placed."
          }
          action={
            status ? (
              <Button variant="outline" onClick={() => navigate({ search: { page: 1 } })}>
                Clear filter
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead className="text-end">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((order) => (
                <TableRow key={order.id}>
                  <TableCell>
                    <Link
                      to="/admin/orders/$id"
                      params={{ id: order.id }}
                      className="num font-medium hover:text-primary"
                    >
                      {order.orderNumber}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm">{order.shippingAddress?.recipient ?? "—"}</span>
                    <br />
                    <span className="num text-xs text-muted-foreground">{order.userPhone}</span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(order.createdAt)}
                  </TableCell>
                  <TableCell>
                    <OrderStatusBadge status={order.status} />
                  </TableCell>
                  <TableCell>
                    <PaymentStatusBadge status={order.paymentStatus} />
                  </TableCell>
                  <TableCell className="num text-end font-medium">
                    {formatPrice(order.grandTotal)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <Pagination
        page={data?.page ?? 1}
        totalPages={data?.totalPages ?? 1}
        onChange={(next) => navigate({ search: (prev) => ({ ...prev, page: next }) })}
      />
    </>
  );
}
