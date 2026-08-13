import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminPageHeader } from "@/components/admin/AdminShell";
import { ProductForm, toFormValue, type ProductFormValue } from "@/components/admin/ProductForm";
import { adminApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { ApiError } from "@/lib/api/client";

export const Route = createFileRoute("/admin/products/$id")({
  component: AdminProductEditor,
});

/** `new` is the sentinel id for the create form; anything else loads a product. */
function AdminProductEditor() {
  const { id } = Route.useParams();
  const isNew = id === "new";
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: product, isLoading } = useQuery({
    queryKey: queryKeys.admin.product(id),
    queryFn: () => adminApi.product(id),
    enabled: !isNew,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
    queryClient.invalidateQueries({ queryKey: queryKeys.products.all });
  };

  const save = useMutation({
    mutationFn: (value: ProductFormValue) => {
      const payload = { ...value, slug: value.slug || undefined };
      return isNew ? adminApi.createProduct(payload) : adminApi.updateProduct(id, payload);
    },
    onSuccess: (saved) => {
      invalidate();
      toast.success(isNew ? "Product created" : "Product saved");
      if (isNew) navigate({ to: "/admin/products/$id", params: { id: saved.id } });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "Could not save"),
  });

  if (!isNew && isLoading) {
    return (
      <>
        <AdminPageHeader title="Edit product" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </>
    );
  }

  if (!isNew && !product) {
    return (
      <>
        <AdminPageHeader title="Product not found" />
        <Button variant="outline" asChild>
          <Link to="/admin/products">Back to products</Link>
        </Button>
      </>
    );
  }

  return (
    <>
      <Button variant="ghost" size="sm" asChild className="-ms-2 mb-3">
        <Link to="/admin/products">
          <ChevronLeft className="rtl:rotate-0 ltr:rotate-180" /> All products
        </Link>
      </Button>

      <AdminPageHeader
        title={isNew ? "New product" : product!.name}
        description={isNew ? "Add a product to the catalog." : `SKU ${product!.sku || "—"}`}
      />

      <ProductForm
        // Remount when switching between create and a loaded product so the
        // form's internal state starts from the right values.
        key={product?.id ?? "new"}
        initial={toFormValue(product)}
        pending={save.isPending}
        onSubmit={(value) => save.mutate(value)}
        onCancel={() => navigate({ to: "/admin/products" })}
      />
    </>
  );
}
