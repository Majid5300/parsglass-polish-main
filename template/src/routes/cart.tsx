import { createFileRoute, Link } from "@tanstack/react-router";
import { ShoppingBag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/misc";
import { Container } from "@/components/layout/Container";
import { StorefrontLayout } from "@/components/layout/StorefrontLayout";
import { CartLineItem } from "@/components/cart/CartLineItem";
import { OrderSummary } from "@/components/cart/OrderSummary";
import { useCart } from "@/hooks/use-cart";

export const Route = createFileRoute("/cart")({
  head: () => ({ meta: [{ title: "Cart — Storefront" }] }),
  component: CartPage,
});

function CartPage() {
  const { lines, subtotal, itemCount, isEmpty, clear } = useCart();

  return (
    <StorefrontLayout>
      <Container className="py-8 sm:py-12">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Your cart</h1>
            {!isEmpty && (
              <p className="mt-1 text-sm text-muted-foreground">
                <span className="num">{itemCount} items</span>
              </p>
            )}
          </div>
          {!isEmpty && (
            <Button variant="ghost" size="sm" onClick={clear}>
              <Trash2 /> Empty cart
            </Button>
          )}
        </header>

        {isEmpty ? (
          <EmptyState
            icon={ShoppingBag}
            title="Your cart is empty"
            description="Once you add products they'll show up here, ready for checkout."
            action={
              <Button asChild>
                <Link to="/products">Browse products</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_20rem] lg:items-start">
            <Card className="divide-y divide-border px-5">
              {lines.map((line) => (
                <CartLineItem key={`${line.productId}:${line.variantId ?? "-"}`} line={line} />
              ))}
            </Card>

            <div className="lg:sticky lg:top-24">
              <OrderSummary subtotal={subtotal}>
                <Button className="w-full" size="lg" asChild>
                  <Link to="/checkout">Proceed to checkout</Link>
                </Button>
                <Button variant="ghost" className="w-full" asChild>
                  <Link to="/products">Continue shopping</Link>
                </Button>
              </OrderSummary>
            </div>
          </div>
        )}
      </Container>
    </StorefrontLayout>
  );
}
