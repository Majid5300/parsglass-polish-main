import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AdminPageHeader } from "@/components/admin/AdminShell";
import { Pagination } from "@/components/catalog/Pagination";
import { adminApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { ApiError, assetUrl } from "@/lib/api/client";
import { formatNumber, formatPrice } from "@/lib/format";
import type { AdminProduct } from "@/lib/api/types";

export const Route = createFileRoute("/admin/products/")({
  validateSearch: z.object({
    page: z.coerce.number().int().min(1).optional(),
    q: z.string().optional(),
  }),
  component: AdminProductList,
});

function AdminProductList() {
  const { page = 1, q } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const queryClient = useQueryClient();
  const [term, setTerm] = useState(q ?? "");
  const [pendingDelete, setPendingDelete] = useState<AdminProduct | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.admin.products(page, q),
    queryFn: () => adminApi.products(page, q),
  });

  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deleteProduct(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      setPendingDelete(null);
      toast.success("Product deleted");
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "Could not delete"),
  });

  const toggleActive = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      adminApi.updateProduct(id, { isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "Could not update"),
  });

  return (
    <>
      <AdminPageHeader
        title="Products"
        description={data ? `${formatNumber(data.total)} products in the catalog` : undefined}
        action={
          <Button asChild>
            <Link to="/admin/products/$id" params={{ id: "new" }}>
              <Plus /> New product
            </Link>
          </Button>
        }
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
            placeholder="Search by name"
            className="ps-9"
          />
        </div>
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      <Card>
        {isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Brand</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-end">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.items.map((product) => (
                <TableRow key={product.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="size-10 shrink-0 overflow-hidden rounded-lg border border-border bg-surface">
                        {product.images[0] && (
                          <img
                            src={assetUrl(product.images[0])}
                            alt=""
                            className="size-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <Link
                          to="/admin/products/$id"
                          params={{ id: product.id }}
                          className="block max-w-56 truncate font-medium hover:text-primary"
                        >
                          {product.name}
                        </Link>
                        <span className="num text-xs text-muted-foreground">{product.sku}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{product.brand || "—"}</TableCell>
                  <TableCell className="num font-medium">{formatPrice(product.price)}</TableCell>
                  <TableCell>
                    <span className={`num ${product.stock <= 5 ? "font-medium text-warning" : ""}`}>
                      {formatNumber(product.stock)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() =>
                        toggleActive.mutate({ id: product.id, isActive: !product.isActive })
                      }
                    >
                      <Badge variant={product.isActive ? "success" : "neutral"}>
                        {product.isActive ? "Active" : "Hidden"}
                      </Badge>
                    </button>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon-sm" asChild aria-label="Edit">
                        <Link to="/admin/products/$id" params={{ id: product.id }}>
                          <Pencil />
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setPendingDelete(product)}
                        aria-label="Delete"
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Pagination
        page={data?.page ?? 1}
        totalPages={data?.totalPages ?? 1}
        onChange={(next) => navigate({ search: (prev) => ({ ...prev, page: next }) })}
      />

      <Dialog open={pendingDelete !== null} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete product?</DialogTitle>
            <DialogDescription>
              “{pendingDelete?.name}” will be removed from the catalog. Past orders keep their
              snapshotted item details, so order history is unaffected.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={remove.isPending}
              onClick={() => pendingDelete && remove.mutate(pendingDelete.id)}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
