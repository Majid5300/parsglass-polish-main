import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Package, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { OrderStatusBadge } from "@/components/account/OrderStatusBadge";
import { addressesApi, ordersApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { useAuth } from "@/hooks/use-auth";
import { formatDate, formatNumber, formatPrice } from "@/lib/format";

export const Route = createFileRoute("/account/")({
  component: AccountOverview,
});

function AccountOverview() {
  const { user } = useAuth();
  const { data: orders } = useQuery({
    queryKey: queryKeys.orders.mine(1),
    queryFn: () => ordersApi.mine(1),
  });
  const { data: addresses = [] } = useQuery({
    queryKey: queryKeys.addresses.all,
    queryFn: addressesApi.list,
  });

  const recent = orders?.items.slice(0, 4) ?? [];

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-5 pt-5">
          <p className="text-sm text-muted-foreground">Signed in as</p>
          <p className="mt-1 text-lg font-semibold">{user?.name || "Customer"}</p>
          <p className="num mt-0.5 text-sm text-muted-foreground">{user?.phone}</p>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile
          icon={Package}
          label="Orders"
          value={formatNumber(orders?.total ?? 0)}
          to="/account/orders"
        />
        <StatTile
          icon={MapPin}
          label="Addresses"
          value={formatNumber(addresses.length)}
          to="/account/addresses"
        />
        <StatTile icon={User} label="Profile" value="Edit" to="/account/profile" />
      </div>

      <Card>
        <CardContent className="p-5 pt-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Recent orders</h2>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/account/orders">View all</Link>
            </Button>
          </div>

          {recent.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              You haven&apos;t placed an order yet.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {recent.map((order) => (
                <li key={order.id}>
                  <Link
                    to="/account/orders/$id"
                    params={{ id: order.id }}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 transition-colors hover:text-primary"
                  >
                    <div>
                      <span className="num text-sm font-medium">{order.orderNumber}</span>
                      <p className="text-xs text-muted-foreground">{formatDate(order.createdAt)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="num text-sm font-semibold">
                        {formatPrice(order.grandTotal)}
                      </span>
                      <OrderStatusBadge status={order.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  to,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  to: string;
}) {
  return (
    <Link
      to={to}
      className="rounded-xl border border-border bg-card p-5 transition-shadow hover:shadow-md"
    >
      <Icon className="size-5 text-muted-foreground" />
      <p className="num mt-3 text-2xl font-semibold">{value}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </Link>
  );
}
