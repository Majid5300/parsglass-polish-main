import { Link } from "@tanstack/react-router";
import { ShoppingBag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DrawerContent, DialogTitle, DialogClose } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/misc";
import { CartLineItem } from "./CartLineItem";
import { useOrderTotals } from "./OrderSummary";
import { useCart } from "@/hooks/use-cart";
import { formatPrice } from "@/lib/format";

export function CartDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { lines, subtotal, itemCount, isEmpty } = useCart();
  const totals = useOrderTotals(subtotal);
  const close = () => onOpenChange(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DrawerContent side="end" aria-describedby={undefined}>
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <DialogTitle className="flex items-center gap-2 text-base">
            Cart
            {itemCount > 0 && (
              <span className="num rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                {itemCount}
              </span>
            )}
          </DialogTitle>
          <DialogClose asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Close cart">
              <X />
            </Button>
          </DialogClose>
        </div>

        {isEmpty ? (
          <div className="flex flex-1 items-center justify-center p-5">
            <EmptyState
              icon={ShoppingBag}
              title="Your cart is empty"
              description="Browse the catalog and add something you like."
              action={
                <Button asChild onClick={close}>
                  <Link to="/products">Browse products</Link>
                </Button>
              }
              className="border-0 bg-transparent py-0"
            />
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5">
              <ul className="divide-y divide-border">
                {lines.map((line) => (
                  <li key={`${line.productId}:${line.variantId ?? "-"}`}>
                    <CartLineItem line={line} compact onNavigate={close} />
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3 border-t border-border px-5 py-4">
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="num font-semibold">
                  {formatPrice(totals.subtotal)} {totals.currency}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">Shipping is calculated at checkout.</p>
              <div className="grid gap-2">
                <Button asChild onClick={close}>
                  <Link to="/checkout">Checkout</Link>
                </Button>
                <Button variant="outline" asChild onClick={close}>
                  <Link to="/cart">View cart</Link>
                </Button>
              </div>
            </div>
          </>
        )}
      </DrawerContent>
    </Dialog>
  );
}
