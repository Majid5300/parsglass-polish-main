import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminPageHeader } from "@/components/admin/AdminShell";
import { settingsApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { ApiError } from "@/lib/api/client";
import type { StoreSettings } from "@/lib/api/types";

export const Route = createFileRoute("/admin/settings")({
  component: AdminSettings,
});

function AdminSettings() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: queryKeys.settings.all,
    queryFn: settingsApi.get,
  });

  const [form, setForm] = useState<StoreSettings | null>(null);
  useEffect(() => {
    if (data && !form) setForm(data);
  }, [data, form]);

  const save = useMutation({
    mutationFn: (value: StoreSettings) => settingsApi.update(value),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.settings.all, updated);
      toast.success("Settings saved");
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "Could not save"),
  });

  if (isLoading || !form) {
    return (
      <>
        <AdminPageHeader title="Settings" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </>
    );
  }

  const set = <K extends keyof StoreSettings>(key: K, value: StoreSettings[K]) =>
    setForm({ ...form, [key]: value });

  const num = (raw: string) => Number(raw.replace(/\D/g, "")) || 0;

  return (
    <>
      <AdminPageHeader
        title="Settings"
        description="Store identity, contact details and shipping rules."
      />

      <form
        className="max-w-2xl space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(form);
        }}
      >
        <Card>
          <CardContent className="space-y-4 p-5 pt-5">
            <h2 className="text-sm font-semibold">Store identity</h2>
            <Field label="Store name" htmlFor="s-name" required>
              <Input
                id="s-name"
                value={form.storeName}
                onChange={(e) => set("storeName", e.target.value)}
              />
            </Field>
            <Field label="Tagline" htmlFor="s-tagline">
              <Input
                id="s-tagline"
                value={form.tagline}
                onChange={(e) => set("tagline", e.target.value)}
              />
            </Field>
            <Field
              label="Announcement bar"
              htmlFor="s-announce"
              hint="Shown above the header. Leave empty to hide it."
            >
              <Input
                id="s-announce"
                value={form.announcement}
                onChange={(e) => set("announcement", e.target.value)}
              />
            </Field>
            <Field label="Currency label" htmlFor="s-currency">
              <Input
                id="s-currency"
                value={form.currency}
                onChange={(e) => set("currency", e.target.value)}
              />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-5 pt-5">
            <h2 className="text-sm font-semibold">Shipping</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Flat rate" htmlFor="s-flat" hint="Applied to every order">
                <Input
                  id="s-flat"
                  className="num"
                  inputMode="numeric"
                  value={form.shippingFlatRate || ""}
                  onChange={(e) => set("shippingFlatRate", num(e.target.value))}
                />
              </Field>
              <Field
                label="Free shipping threshold"
                htmlFor="s-free"
                hint="0 disables free shipping"
              >
                <Input
                  id="s-free"
                  className="num"
                  inputMode="numeric"
                  value={form.freeShippingThreshold || ""}
                  onChange={(e) => set("freeShippingThreshold", num(e.target.value))}
                />
              </Field>
            </div>
            <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
              These values are also the defaults the API uses to price an order, so changing them
              here changes what customers are actually charged.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-5 pt-5">
            <h2 className="text-sm font-semibold">Contact</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Support phone" htmlFor="s-phone">
                <Input
                  id="s-phone"
                  className="num"
                  value={form.supportPhone}
                  onChange={(e) => set("supportPhone", e.target.value)}
                />
              </Field>
              <Field label="Support email" htmlFor="s-email">
                <Input
                  id="s-email"
                  type="email"
                  value={form.supportEmail}
                  onChange={(e) => set("supportEmail", e.target.value)}
                />
              </Field>
            </div>
            <Field label="Address" htmlFor="s-address">
              <Textarea
                id="s-address"
                rows={2}
                value={form.address}
                onChange={(e) => set("address", e.target.value)}
              />
            </Field>
          </CardContent>
        </Card>

        <Button type="submit" loading={save.isPending}>
          Save settings
        </Button>
      </form>
    </>
  );
}
