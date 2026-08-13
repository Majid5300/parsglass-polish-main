import { PackageSearch } from "lucide-react";
import { ProductCard } from "./ProductCard";
import { EmptyState } from "@/components/ui/misc";
import { ProductGridSkeleton } from "@/components/ui/skeleton";
import type { Product } from "@/lib/api/types";
import { cn } from "@/lib/utils";

export function ProductGrid({
  products,
  loading,
  className,
  emptyTitle = "No products found",
  emptyDescription = "Try removing a filter or searching for something else.",
  emptyAction,
}: {
  products: Product[];
  loading?: boolean;
  className?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
}) {
  if (loading) return <ProductGridSkeleton />;

  if (products.length === 0) {
    return (
      <EmptyState
        icon={PackageSearch}
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <div className={cn("grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4", className)}>
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}
