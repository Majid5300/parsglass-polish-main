import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/misc";
import { AddressForm } from "@/components/account/AddressForm";
import { addressesApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { ApiError } from "@/lib/api/client";
import type { Address, AddressInput } from "@/lib/api/types";

export const Route = createFileRoute("/account/addresses")({
  component: AddressBook,
});

function AddressBook() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Address | null>(null);
  const [creating, setCreating] = useState(false);

  const { data: addresses = [], isLoading } = useQuery({
    queryKey: queryKeys.addresses.all,
    queryFn: addressesApi.list,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: queryKeys.addresses.all });
  const onError = (err: unknown) =>
    toast.error(err instanceof ApiError ? err.message : "Something went wrong");

  const create = useMutation({
    mutationFn: (input: AddressInput) => addressesApi.create(input),
    onSuccess: () => {
      invalidate();
      setCreating(false);
      toast.success("Address added");
    },
    onError,
  });

  const update = useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<AddressInput> }) =>
      addressesApi.update(id, input),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast.success("Address updated");
    },
    onError,
  });

  const remove = useMutation({
    mutationFn: (id: string) => addressesApi.remove(id),
    onSuccess: () => {
      invalidate();
      toast.success("Address removed");
    },
    onError,
  });

  if (isLoading) return <div className="h-40 animate-pulse rounded-xl bg-muted" />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Saved addresses</h2>
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus /> Add address
        </Button>
      </div>

      {addresses.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="No addresses saved"
          description="Add a shipping address to speed up checkout."
          action={<Button onClick={() => setCreating(true)}>Add address</Button>}
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {addresses.map((address) => (
            <li key={address.id}>
              <Card className="h-full">
                <CardContent className="p-5 pt-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{address.recipient}</span>
                        {address.isDefault && (
                          <Badge>
                            <Star className="size-3" /> Default
                          </Badge>
                        )}
                      </div>
                      {address.label && (
                        <p className="text-xs text-muted-foreground">{address.label}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setEditing(address)}
                        aria-label="Edit address"
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => remove.mutate(address.id)}
                        aria-label="Delete address"
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {[address.province, address.city, address.line1].filter(Boolean).join("، ")}
                  </p>
                  <p className="num mt-1 text-xs text-muted-foreground">
                    {address.phone}
                    {address.postalCode && ` · ${address.postalCode}`}
                  </p>

                  {!address.isDefault && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-3 -ms-2"
                      onClick={() => update.mutate({ id: address.id, input: { isDefault: true } })}
                    >
                      Make default
                    </Button>
                  )}
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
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
            <DialogTitle>{editing ? "Edit address" : "New address"}</DialogTitle>
          </DialogHeader>
          <AddressForm
            initial={editing}
            pending={create.isPending || update.isPending}
            onSubmit={(value) =>
              editing ? update.mutate({ id: editing.id, input: value }) : create.mutate(value)
            }
            onCancel={() => {
              setCreating(false);
              setEditing(null);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
