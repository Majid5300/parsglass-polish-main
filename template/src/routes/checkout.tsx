import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { CreditCard, MapPin, Plus, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { EmptyState, RadioGroup, RadioGroupItem, Separator } from "@/components/ui/misc";
import { Container } from "@/components/layout/Container";
import { StorefrontLayout } from "@/components/layout/StorefrontLayout";
import { OrderSummary } from "@/components/cart/OrderSummary";
import { AddressForm } from "@/components/account/AddressForm";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { addressesApi, ordersApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { assetUrl, ApiError } from "@/lib/api/client";
import { formatPrice } from "@/lib/format";
import type { Address, AddressInput } from "@/lib/api/types";

export const Route = createFileRoute("/checkout")({
  head: () => ({ meta: [{ title: "Checkout — Storefront" }] }),
  component: CheckoutPage,
});

function CheckoutPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoading } = useAuth();
  const { lines, subtotal, isEmpty, clear } = useCart();

  const [addressId, setAddressId] = useState<string | null>(null);
  const [addingAddress, setAddingAddress] = useState(false);
  const [note, setNote] = useState("");

  const { data: addresses = [] } = useQuery({
    queryKey: queryKeys.addresses.all,
    queryFn: addressesApi.list,
    enabled: isAuthenticated,
  });

  // Pre-select the default address so the common path is one click.
  useEffect(() => {
    if (!addressId && addresses.length > 0) {
      setAddressId((addresses.find((a) => a.isDefault) ?? addresses[0]).id);
    }
  }, [addresses, addressId]);

  const createAddress = useMutation({
    mutationFn: (input: AddressInput) => addressesApi.create(input),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.addresses.all });
      setAddressId(created.id);
      setAddingAddress(false);
      toast.success("Address saved");
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "Could not save address"),
  });

  const placeOrder = useMutation({
    mutationFn: async () => {
      const address = addresses.find((a) => a.id === addressId);
      if (!address) throw new ApiError(400, "Choose a shipping address", null);
      return ordersApi.checkout({
        items: lines.map((l) => ({
          productId: l.productId,
          variantId: l.variantId,
          quantity: l.quantity,
        })),
        shippingAddress: {
          recipient: address.recipient,
          phone: address.phone,
          province: address.province,
          city: address.city,
          postalCode: address.postalCode,
          line1: address.line1,
        },
        note: note || undefined,
      });
    },
    onSuccess: ({ order, payment }) => {
      // Only clear the cart once the server confirms the order exists.
      clear();
      queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
      toast.success(`Order ${order.orderNumber} placed`);

      // This is the gateway hand-off. The stub returns an in-app URL, so the
      // router handles it; a real PSP returns its own https:// URL and needs a
      // full-page navigation. Implementing both now means swapping in a real
      // provider in server/src/lib/payment.ts requires no change here.
      if (!payment.mocked && /^https?:\/\//i.test(payment.redirectUrl)) {
        window.location.href = payment.redirectUrl;
        return;
      }
      navigate({
        to: "/account/orders/$id",
        params: { id: order.id },
        search: { payment: payment.provider },
      });
    },
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : "Could not place the order"),
  });

  if (isLoading) return null;

  if (!isAuthenticated) {
    return (
      <StorefrontLayout>
        <Container className="py-20">
          <EmptyState
            icon={ShoppingBag}
            title="Sign in to check out"
            description="You need an account so we can attach this order to your order history."
            action={
              <Button asChild>
                <Link to="/auth" search={{ redirect: "/checkout" }}>
                  Sign in or register
                </Link>
              </Button>
            }
          />
        </Container>
      </StorefrontLayout>
    );
  }

  if (isEmpty) {
    return (
      <StorefrontLayout>
        <Container className="py-20">
          <EmptyState
            icon={ShoppingBag}
            title="Nothing to check out"
            description="Your cart is empty."
            action={
              <Button asChild>
                <Link to="/products">Browse products</Link>
              </Button>
            }
          />
        </Container>
      </StorefrontLayout>
    );
  }

  return (
    <StorefrontLayout>
      <Container className="py-8 sm:py-12">
        <h1 className="mb-8 text-2xl font-semibold tracking-tight sm:text-3xl">Checkout</h1>

        <div className="grid gap-8 lg:grid-cols-[1fr_20rem] lg:items-start">
          <div className="space-y-6">
            <Card>
              <CardContent className="p-5 pt-5">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-sm font-semibold">
                    <MapPin className="size-4" /> Shipping address
                  </h2>
                  {!addingAddress && addresses.length > 0 && (
                    <Button variant="ghost" size="sm" onClick={() => setAddingAddress(true)}>
                      <Plus /> New
                    </Button>
                  )}
                </div>

                {addingAddress || addresses.length === 0 ? (
                  <AddressForm
                    submitLabel="Use this address"
                    pending={createAddress.isPending}
                    onSubmit={(value) => createAddress.mutate(value)}
                    onCancel={addresses.length > 0 ? () => setAddingAddress(false) : undefined}
                  />
                ) : (
                  <RadioGroup
                    value={addressId ?? ""}
                    onValueChange={setAddressId}
                    className="space-y-2"
                  >
                    {addresses.map((address) => (
                      <AddressOption
                        key={address.id}
                        address={address}
                        selected={address.id === addressId}
                      />
                    ))}
                  </RadioGroup>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 pt-5">
                <h2 className="mb-4 text-sm font-semibold">Items</h2>
                <ul className="divide-y divide-border">
                  {lines.map((line) => (
                    <li
                      key={`${line.productId}:${line.variantId ?? "-"}`}
                      className="flex items-center gap-3 py-3"
                    >
                      <div className="size-12 shrink-0 overflow-hidden rounded-lg border border-border bg-surface">
                        {line.imageUrl && (
                          <img
                            src={assetUrl(line.imageUrl)}
                            alt=""
                            className="size-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{line.name}</p>
                        <p className="text-xs text-muted-foreground">
                          <span className="num">
                            {line.variantName && `${line.variantName} · `}
                            {line.quantity} × {formatPrice(line.unitPrice)}
                          </span>
                        </p>
                      </div>
                      <span className="num text-sm font-semibold">
                        {formatPrice(line.unitPrice * line.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                <Separator className="my-4" />

                <Field
                  label="Order note"
                  htmlFor="order-note"
                  hint="Optional delivery instructions"
                >
                  <Textarea
                    id="order-note"
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </Field>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 pt-5">
                <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                  <CreditCard className="size-4" /> Payment
                </h2>
                <p className="rounded-lg bg-accent px-4 py-3 text-sm text-accent-foreground">
                  Payment is stubbed in this template. Placing the order creates it with an{" "}
                  <strong>unpaid</strong> status and returns a mock gateway reference. Wire a real
                  gateway in <code className="text-xs">server/src/lib/payment.ts</code>.
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="lg:sticky lg:top-24">
            <OrderSummary subtotal={subtotal}>
              <Button
                className="w-full"
                size="lg"
                loading={placeOrder.isPending}
                disabled={!addressId}
                onClick={() => placeOrder.mutate()}
              >
                Place order
              </Button>
              <Button variant="ghost" className="w-full" asChild>
                <Link to="/cart">Back to cart</Link>
              </Button>
            </OrderSummary>
          </div>
        </div>
      </Container>
    </StorefrontLayout>
  );
}

function AddressOption({ address, selected }: { address: Address; selected: boolean }) {
  return (
    <label
      className={`flex cursor-pointer gap-3 rounded-lg border p-3.5 transition-colors ${
        selected ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
      }`}
    >
      <RadioGroupItem value={address.id} className="mt-1" />
      <div className="min-w-0 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{address.recipient}</span>
          {address.label && <span className="text-xs text-muted-foreground">{address.label}</span>}
        </div>
        <p className="mt-0.5 text-muted-foreground">
          {[address.province, address.city, address.line1].filter(Boolean).join("، ")}
        </p>
        <p className="num mt-0.5 text-xs text-muted-foreground">{address.phone}</p>
      </div>
    </label>
  );
}
