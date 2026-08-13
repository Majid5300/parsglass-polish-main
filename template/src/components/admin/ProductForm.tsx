import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Field, Label } from "@/components/ui/label";
import { Checkbox, Separator } from "@/components/ui/misc";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ImageUploader } from "./ImageUploader";
import { categoriesApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import type { AdminProductDetail, AttributeBag } from "@/lib/api/types";

export type ProductFormValue = {
  name: string;
  slug: string;
  description: string;
  categoryId: string | null;
  brand: string;
  sku: string;
  price: number;
  compareAtPrice: number | null;
  costPrice: number;
  stock: number;
  minOrder: number;
  images: string[];
  attributes: AttributeBag;
  isActive: boolean;
  isFeatured: boolean;
  variants: { id?: string; name: string; sku: string; priceDelta: number; stock: number }[];
};

const BLANK: ProductFormValue = {
  name: "",
  slug: "",
  description: "",
  categoryId: null,
  brand: "",
  sku: "",
  price: 0,
  compareAtPrice: null,
  costPrice: 0,
  stock: 0,
  minOrder: 1,
  images: [],
  attributes: {},
  isActive: true,
  isFeatured: false,
  variants: [],
};

export function toFormValue(product?: AdminProductDetail | null): ProductFormValue {
  if (!product) return BLANK;
  return {
    name: product.name,
    slug: product.slug,
    description: product.description,
    categoryId: product.categoryId,
    brand: product.brand,
    sku: product.sku,
    price: product.price,
    compareAtPrice: product.compareAtPrice,
    costPrice: product.costPrice,
    stock: product.stock,
    minOrder: product.minOrder,
    images: product.images,
    attributes: product.attributes ?? {},
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    variants: product.variants.map((v) => ({
      id: v.id,
      name: v.name,
      sku: v.sku,
      priceDelta: v.priceDelta,
      stock: v.stock,
    })),
  };
}

export function ProductForm({
  initial,
  pending,
  onSubmit,
  onCancel,
}: {
  initial: ProductFormValue;
  pending?: boolean;
  onSubmit: (value: ProductFormValue) => void;
  onCancel?: () => void;
}) {
  const [form, setForm] = useState<ProductFormValue>(initial);
  const [error, setError] = useState<string | null>(null);

  const { data: categories = [] } = useQuery({
    queryKey: queryKeys.categories.all,
    queryFn: categoriesApi.list,
  });

  const set = <K extends keyof ProductFormValue>(key: K, value: ProductFormValue[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const num = (raw: string) => Number(raw.replace(/\D/g, "")) || 0;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return setError("Product name is required");
    if (form.price <= 0) return setError("Price must be greater than zero");
    setError(null);
    onSubmit(form);
  }

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
      <div className="space-y-6">
        <Card>
          <CardContent className="space-y-4 p-5 pt-5">
            <h2 className="text-sm font-semibold">Details</h2>
            <Field label="Name" htmlFor="p-name" required>
              <Input id="p-name" value={form.name} onChange={(e) => set("name", e.target.value)} />
            </Field>
            <Field label="Slug" htmlFor="p-slug" hint="Leave empty to generate it from the name">
              <Input id="p-slug" value={form.slug} onChange={(e) => set("slug", e.target.value)} />
            </Field>
            <Field label="Description" htmlFor="p-desc">
              <Textarea
                id="p-desc"
                rows={5}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Brand" htmlFor="p-brand">
                <Input
                  id="p-brand"
                  value={form.brand}
                  onChange={(e) => set("brand", e.target.value)}
                />
              </Field>
              <Field label="SKU" htmlFor="p-sku">
                <Input
                  id="p-sku"
                  className="num"
                  value={form.sku}
                  onChange={(e) => set("sku", e.target.value)}
                />
              </Field>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-5 pt-5">
            <h2 className="text-sm font-semibold">Images</h2>
            <ImageUploader images={form.images} onChange={(next) => set("images", next)} />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-5 pt-5">
            <h2 className="text-sm font-semibold">Pricing &amp; stock</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Price" htmlFor="p-price" required>
                <Input
                  id="p-price"
                  className="num"
                  inputMode="numeric"
                  value={form.price || ""}
                  onChange={(e) => set("price", num(e.target.value))}
                />
              </Field>
              <Field label="Compare at" htmlFor="p-compare" hint="Struck-through price">
                <Input
                  id="p-compare"
                  className="num"
                  inputMode="numeric"
                  value={form.compareAtPrice ?? ""}
                  onChange={(e) =>
                    set("compareAtPrice", e.target.value ? num(e.target.value) : null)
                  }
                />
              </Field>
              <Field label="Cost" htmlFor="p-cost" hint="Never shown to customers">
                <Input
                  id="p-cost"
                  className="num"
                  inputMode="numeric"
                  value={form.costPrice || ""}
                  onChange={(e) => set("costPrice", num(e.target.value))}
                />
              </Field>
              <Field label="Stock" htmlFor="p-stock">
                <Input
                  id="p-stock"
                  className="num"
                  inputMode="numeric"
                  value={form.stock || ""}
                  onChange={(e) => set("stock", num(e.target.value))}
                />
              </Field>
              <Field label="Min. order" htmlFor="p-min" hint="Wholesale pack size">
                <Input
                  id="p-min"
                  className="num"
                  inputMode="numeric"
                  value={form.minOrder || ""}
                  onChange={(e) => set("minOrder", Math.max(1, num(e.target.value)))}
                />
              </Field>
            </div>
          </CardContent>
        </Card>

        <VariantEditor
          variants={form.variants}
          onChange={(next) => set("variants", next)}
          formatNum={num}
        />

        <AttributeEditor
          attributes={form.attributes}
          onChange={(next) => set("attributes", next)}
        />
      </div>

      <div className="space-y-6 lg:sticky lg:top-6">
        <Card>
          <CardContent className="space-y-4 p-5 pt-5">
            <h2 className="text-sm font-semibold">Organisation</h2>
            <Field label="Category" htmlFor="p-category">
              <Select
                value={form.categoryId ?? "none"}
                onValueChange={(v) => set("categoryId", v === "none" ? null : v)}
              >
                <SelectTrigger id="p-category">
                  <SelectValue placeholder="Uncategorised" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Uncategorised</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Separator />

            <div className="flex items-center gap-2">
              <Checkbox
                id="p-active"
                checked={form.isActive}
                onCheckedChange={(c) => set("isActive", c === true)}
              />
              <Label htmlFor="p-active" className="cursor-pointer font-normal">
                Visible in the storefront
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="p-featured"
                checked={form.isFeatured}
                onCheckedChange={(c) => set("isFeatured", c === true)}
              />
              <Label htmlFor="p-featured" className="cursor-pointer font-normal">
                Featured on the home page
              </Label>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-5 pt-5">
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" loading={pending}>
              Save product
            </Button>
            {onCancel && (
              <Button type="button" variant="ghost" className="w-full" onClick={onCancel}>
                Cancel
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </form>
  );
}

function VariantEditor({
  variants,
  onChange,
  formatNum,
}: {
  variants: ProductFormValue["variants"];
  onChange: (next: ProductFormValue["variants"]) => void;
  formatNum: (raw: string) => number;
}) {
  const patch = (i: number, key: string, value: string | number) =>
    onChange(variants.map((v, idx) => (idx === i ? { ...v, [key]: value } : v)));

  return (
    <Card>
      <CardContent className="space-y-4 p-5 pt-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Variants</h2>
            <p className="text-xs text-muted-foreground">
              Optional — colours, sizes, lengths. Price delta is added to the base price.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange([...variants, { name: "", sku: "", priceDelta: 0, stock: 0 }])}
          >
            <Plus /> Add
          </Button>
        </div>

        {variants.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">No variants.</p>
        ) : (
          <ul className="space-y-3">
            {variants.map((variant, i) => (
              <li
                key={variant.id ?? `new-${i}`}
                className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_1fr_auto]"
              >
                <Input
                  placeholder="Name"
                  value={variant.name}
                  onChange={(e) => patch(i, "name", e.target.value)}
                  aria-label="Variant name"
                />
                <Input
                  placeholder="SKU"
                  className="num"
                  value={variant.sku}
                  onChange={(e) => patch(i, "sku", e.target.value)}
                  aria-label="Variant SKU"
                />
                <Input
                  placeholder="Price delta"
                  className="num"
                  inputMode="numeric"
                  value={variant.priceDelta || ""}
                  onChange={(e) => patch(i, "priceDelta", formatNum(e.target.value))}
                  aria-label="Price delta"
                />
                <Input
                  placeholder="Stock"
                  className="num"
                  inputMode="numeric"
                  value={variant.stock || ""}
                  onChange={(e) => patch(i, "stock", formatNum(e.target.value))}
                  aria-label="Variant stock"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => onChange(variants.filter((_, idx) => idx !== i))}
                  aria-label="Remove variant"
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Free-form key/value editor backed by the `attributes` jsonb column. This is
 * what keeps the catalog generic — a niche-specific field is added here, not
 * with a migration.
 */
function AttributeEditor({
  attributes,
  onChange,
}: {
  attributes: AttributeBag;
  onChange: (next: AttributeBag) => void;
}) {
  const entries = Object.entries(attributes);
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");

  function add() {
    if (!newKey.trim()) return;
    onChange({ ...attributes, [newKey.trim()]: newValue });
    setNewKey("");
    setNewValue("");
  }

  return (
    <Card>
      <CardContent className="space-y-4 p-5 pt-5">
        <div>
          <h2 className="text-sm font-semibold">Specifications</h2>
          <p className="text-xs text-muted-foreground">
            Shown as a spec table on the product page. Stored as JSON, so any field works.
          </p>
        </div>

        {entries.length > 0 && (
          <ul className="space-y-2">
            {entries.map(([key, value]) => (
              <li key={key} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <Input value={key} disabled />
                <Input
                  value={Array.isArray(value) ? value.join(", ") : String(value)}
                  onChange={(e) => onChange({ ...attributes, [key]: e.target.value })}
                  aria-label={`Value for ${key}`}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    const next = { ...attributes };
                    delete next[key];
                    onChange(next);
                  }}
                  aria-label={`Remove ${key}`}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}

        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <Input
            placeholder="Key (e.g. Battery)"
            value={newKey}
            onChange={(e) => setNewKey(e.target.value)}
          />
          <Input
            placeholder="Value (e.g. 28h)"
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
          />
          <Button type="button" variant="outline" onClick={add}>
            <Plus /> Add
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
