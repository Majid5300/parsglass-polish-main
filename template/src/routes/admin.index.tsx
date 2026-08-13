import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Package, ShoppingCart, TrendingUp, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AdminPageHeader } from "@/components/admin/AdminShell";
import { MiniBarChart, StatCard } from "@/components/admin/StatCard";
import { OrderStatusBadge } from "@/components/account/OrderStatusBadge";
import { adminApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { formatDate, formatNumber, formatPrice } from "@/lib/format";

export const Route = createFileRoute("/admin/")({
  component: AdminDashboard,
});

function AdminDashboard() {
  const { data: stats, isLoading } = useQuery({
    queryKey: queryKeys.admin.stats,
    queryFn: adminApi.stats,
  });

  if (isLoading || !stats) {
    return (
      <>
        <AdminPageHeader title="Dashboard" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      <AdminPageHeader
        title="Dashboard"
        description="A snapshot of the store right now."
        action={
          <Button variant="outline" size="sm" asChild>
            <Link to="/">View storefront</Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={TrendingUp}
          label="Revenue"
          value={formatPrice(stats.revenue)}
          hint="Excludes cancelled orders"
          tone="success"
        />
        <StatCard
          icon={ShoppingCart}
          label="Orders"
          value={formatNumber(stats.orderCount)}
          hint={`${formatNumber(stats.pendingCount)} pending`}
        />
        <StatCard icon={Package} label="Active products" value={formatNumber(stats.productCount)} />
        <StatCard
          icon={stats.lowStockCount > 0 ? AlertTriangle : Users}
          label={stats.lowStockCount > 0 ? "Low stock" : "Customers"}
          value={formatNumber(stats.lowStockCount > 0 ? stats.lowStockCount : stats.customerCount)}
          hint={stats.lowStockCount > 0 ? "5 units or fewer" : undefined}
          tone={stats.lowStockCount > 0 ? "warning" : "default"}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardContent className="p-5 pt-5">
            <h2 className="mb-4 text-sm font-semibold">Revenue, last 14 days</h2>
            <MiniBarChart data={stats.revenueByDay} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardContent className="p-5 pt-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Recent orders</h2>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/admin/orders">View all</Link>
              </Button>
            </div>

            {stats.recentOrders.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No orders yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-end">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats.recentOrders.map((order) => (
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
                      <TableCell className="text-muted-foreground">
                        {formatDate(order.createdAt)}
                      </TableCell>
                      <TableCell>
                        <OrderStatusBadge status={order.status} />
                      </TableCell>
                      <TableCell className="num text-end font-medium">
                        {formatPrice(order.grandTotal)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
