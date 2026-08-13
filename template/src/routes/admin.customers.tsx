import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Search, Users } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/misc";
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
import { Pagination } from "@/components/catalog/Pagination";
import { adminApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { ApiError } from "@/lib/api/client";
import { formatDate, formatNumber } from "@/lib/format";

export const Route = createFileRoute("/admin/customers")({
  validateSearch: z.object({
    page: z.coerce.number().int().min(1).optional(),
    q: z.string().optional(),
  }),
  component: AdminCustomers,
});

function AdminCustomers() {
  const { page = 1, q } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const queryClient = useQueryClient();
  const [term, setTerm] = useState(q ?? "");

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.admin.users(page, q),
    queryFn: () => adminApi.users(page, q),
  });

  const update = useMutation({
    mutationFn: ({ phone, body }: { phone: string; body: { blocked?: boolean } }) =>
      adminApi.updateUser(phone, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      toast.success("Customer updated");
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "Could not update"),
  });

  return (
    <>
      <AdminPageHeader
        title="Customers"
        description={data ? `${formatNumber(data.total)} accounts` : undefined}
      />

      <form
        className="mb-4 flex max-w-sm gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          navigate({ search: { q: term || undefined, page: 1 } });
        }}
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search by name or phone"
            className="ps-9"
          />
        </div>
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      {isLoading ? (
        <Card className="space-y-2 p-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </Card>
      ) : !data || data.items.length === 0 ? (
        <EmptyState icon={Users} title="No customers found" />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-end">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((user) => (
                <TableRow key={user.phone}>
                  <TableCell className="font-medium">{user.name || "—"}</TableCell>
                  <TableCell className="num">{user.phone}</TableCell>
                  <TableCell>
                    <Badge variant={user.role === "admin" ? "default" : "neutral"}>
                      {user.role}
                    </Badge>
                    {user.blocked && (
                      <Badge variant="destructive" className="ms-1.5">
                        Blocked
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(user.createdAt)}
                  </TableCell>
                  <TableCell className="text-end">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        update.mutate({ phone: user.phone, body: { blocked: !user.blocked } })
                      }
                    >
                      {user.blocked ? "Unblock" : "Block"}
                    </Button>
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
