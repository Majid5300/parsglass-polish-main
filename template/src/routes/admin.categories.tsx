import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { FolderTree, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { EmptyState } from "@/components/ui/misc";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AdminPageHeader } from "@/components/admin/AdminShell";
import { categoriesApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { ApiError, assetUrl } from "@/lib/api/client";
import { formatNumber } from "@/lib/format";
import type { Category } from "@/lib/api/types";

export const Route = createFileRoute("/admin/categories")({
  component: AdminCategories,
});

function AdminCategories() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Category | null>(null);
  const [creating, setCreating] = useState(false);

  const { data: categories = [], isLoading } = useQuery({
    queryKey: queryKeys.categories.all,
    queryFn: categoriesApi.list,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: queryKeys.categories.all });
  const onError = (err: unknown) =>
    toast.error(err instanceof ApiError ? err.message : "Something went wrong");

  const save = useMutation({
    mutationFn: (value: Partial<Category>) =>
      editing ? categoriesApi.update(editing.id, value) : categoriesApi.create(value),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      setCreating(false);
      toast.success("Category saved");
    },
    onError,
  });

  const remove = useMutation({
    mutationFn: (id: string) => categoriesApi.remove(id),
    onSuccess: () => {
      invalidate();
      toast.success("Category deleted — its products are now uncategorised");
    },
    onError,
  });

  return (
    <>
      <AdminPageHeader
        title="Categories"
        description="Group products into the aisles shown on the storefront."
        action={
          <Button onClick={() => setCreating(true)}>
            <Plus /> New category
          </Button>
        }
      />

      {isLoading ? (
        <Card className="h-64 animate-pulse" />
      ) : categories.length === 0 ? (
        <EmptyState
          icon={FolderTree}
          title="No categories yet"
          description="Create your first category to organise the catalog."
          action={<Button onClick={() => setCreating(true)}>New category</Button>}
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Category</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>Products</TableHead>
                <TableHead className="text-end">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.map((category) => (
                <TableRow key={category.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="size-10 shrink-0 overflow-hidden rounded-lg border border-border bg-surface">
                        {category.imageUrl && (
                          <img
                            src={assetUrl(category.imageUrl)}
                            alt=""
                            className="size-full object-cover"
                          />
                        )}
                      </div>
                      <div>
                        <p className="font-medium">{category.name}</p>
                        {category.description && (
                          <p className="max-w-72 truncate text-xs text-muted-foreground">
                            {category.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="num text-muted-foreground">{category.slug}</TableCell>
                  <TableCell className="num">{formatNumber(category.productCount ?? 0)}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setEditing(category)}
                        aria-label="Edit category"
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => remove.mutate(category.id)}
                        aria-label="Delete category"
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <Dialog
        open={creating || editing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCreating(false);
            setEditing(null);
          }
        }}
      >
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit category" : "New category"}</DialogTitle>
          </DialogHeader>
          <CategoryForm
            key={editing?.id ?? "new"}
            initial={editing}
            pending={save.isPending}
            onSubmit={(value) => save.mutate(value)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

function CategoryForm({
  initial,
  pending,
  onSubmit,
}: {
  initial?: Category | null;
  pending?: boolean;
  onSubmit: (value: Partial<Category>) => void;
}) {
  const [form, setForm] = useState({
    name: initial?.name ?? "",
    slug: initial?.slug ?? "",
    description: initial?.description ?? "",
    imageUrl: initial?.imageUrl ?? "",
    sortIndex: initial?.sortIndex ?? 0,
  });
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!form.name.trim()) return setError("Name is required");
        setError(null);
        onSubmit({ ...form, imageUrl: form.imageUrl || null });
      }}
    >
      <Field label="Name" htmlFor="cat-name" error={error} required>
        <Input
          id="cat-name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
      </Field>
      <Field label="Slug" htmlFor="cat-slug" hint="Leave empty to generate from the name">
        <Input
          id="cat-slug"
          className="num"
          value={form.slug}
          onChange={(e) => setForm({ ...form, slug: e.target.value })}
        />
      </Field>
      <Field label="Description" htmlFor="cat-desc">
        <Textarea
          id="cat-desc"
          rows={2}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </Field>
      <Field label="Image URL" htmlFor="cat-image" hint="Path from an upload, e.g. /uploads/x.webp">
        <Input
          id="cat-image"
          value={form.imageUrl}
          onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
        />
      </Field>
      <Field label="Sort order" htmlFor="cat-sort">
        <Input
          id="cat-sort"
          className="num"
          inputMode="numeric"
          value={form.sortIndex}
          onChange={(e) =>
            setForm({ ...form, sortIndex: Number(e.target.value.replace(/\D/g, "")) || 0 })
          }
        />
      </Field>
      <Button type="submit" loading={pending} className="w-full">
        Save category
      </Button>
    </form>
  );
}
