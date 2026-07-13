import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X, Minus, Plus } from "lucide-react";
import { productsApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import type { Product } from "@/lib/api/types";
import { GLASS_TYPES } from "@/data/glass-types";
import { AddToCartButton } from "./AddToCartButton";

const HUE_FALLBACK = "from-sky-400/30 to-indigo-400/30";
function hueFor(id: string): string {
  return GLASS_TYPES.find((t) => t.id === id)?.hue || HUE_FALLBACK;
}

type Props = {
  open: boolean;
  onClose: () => void;
  /** ID of the product the user was looking at (out-of-stock model). */
  fromProductId: string;
  /** Phone model name the user selected (used as cart line label). */
  modelName: string;
  /**
   * Optional pre-fetched product catalog. When omitted, the dialog fetches
   * the catalog itself via React Query.
   */
  products?: Product[];
  /** How many similar products to display. */
  count?: number;
};

/**
 * Picks the N products whose `salePrice` is closest to `origin`,
 * excluding `excludeId`. Prefers products in the same `group` first,
 * then falls back to the broader catalog if not enough matches.
 */
function pickSimilarProducts(
  all: Product[],
  origin: Product | undefined,
  excludeId: string,
  n: number,
): Product[] {
  if (!origin) return [];
  const eligible = all.filter(
    (p) => p.id !== excludeId && p.displayOn !== false && (p.models?.length ?? 0) > 0,
  );
  const sameGroup = eligible.filter((p) => p.group === origin.group);
  const rest = eligible.filter((p) => p.group !== origin.group);
  const byPrice = (a: Product, b: Product) =>
    Math.abs((a.salePrice || 0) - (origin.salePrice || 0)) -
    Math.abs((b.salePrice || 0) - (origin.salePrice || 0));
  const ranked = [...sameGroup.sort(byPrice), ...rest.sort(byPrice)];
  return ranked.slice(0, n);
}

export function SimilarStockDialog({
  open,
  onClose,
  fromProductId,
  modelName,
  products: productsProp,
  count = 2,
}: Props) {
  const shouldFetch = open && !productsProp;
  const { data: fetched = [] } = useQuery({
    queryKey: queryKeys.products.all,
    queryFn: productsApi.list,
    enabled: shouldFetch,
    staleTime: 60_000,
  });

  const catalog = productsProp && productsProp.length > 0 ? productsProp : fetched;
  const [qtyMap, setQtyMap] = useState<Record<string, number>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
      setSelectedId(null);
      setQtyMap({});
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const similar = useMemo(() => {
    const origin = catalog.find((p) => p.id === fromProductId);
    return pickSimilarProducts(catalog, origin, fromProductId, count);
  }, [catalog, fromProductId, count]);

  if (!open) return null;

  const selected = similar.find((t) => t.id === selectedId) ?? null;
  const q = (id: string) => qtyMap[id] ?? 10;
  const setQ = (id: string, v: number) => setQtyMap((p) => ({ ...p, [id]: Math.max(5, v) }));

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" dir="rtl">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-2xl rounded-3xl glass-strong border border-white/10 p-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h3 className="text-sm font-extrabold">گلس مشابه برای {modelName}</h3>
          <button
            aria-label="بستن"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {similar.length === 0 ? (
          <p className="py-10 text-center text-xs text-muted-foreground">
            محصول مشابهی برای پیشنهاد پیدا نشد.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3">
            {similar.map((p) => {
              const isSelected = selectedId === p.id;
              const hue = hueFor(p.id);
              return (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => setSelectedId(p.id)}
                  className={`flex flex-col gap-3 rounded-2xl border p-3 text-right transition ${
                    isSelected
                      ? "border-primary bg-primary/10 ring-2 ring-primary"
                      : "border-white/10 bg-white/5 hover:bg-white/10"
                  }`}
                >
                  <div className={`relative aspect-square w-full overflow-hidden rounded-xl bg-gradient-to-br ${hue}`}>
                    {p.displayImage ? (
                      <img
                        src={p.displayImage}
                        alt={p.name}
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    ) : (
                      <>
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_40%_30%,rgba(255,255,255,0.35),transparent_55%)]" />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="h-3/5 w-2/5 rounded-lg border border-white/40 bg-white/30 backdrop-blur" />
                        </div>
                      </>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-extrabold">{p.name || "بی‌نام"}</span>
                    <span className="shrink-0 text-sm font-extrabold text-emerald-400 tabular-nums">
                      {(p.salePrice || 0).toLocaleString("en-US")}
                    </span>
                  </div>
                  <div className="text-[10px] text-muted-foreground truncate">
                    گروه: {p.group || "—"}
                  </div>
                  <div
                    className="flex items-center justify-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
                      <button
                        type="button"
                        onClick={() => setQ(p.id, q(p.id) - 5)}
                        disabled={q(p.id) <= 5}
                        className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/10 disabled:opacity-30"
                        aria-label="کاهش"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-7 text-center text-sm font-bold tabular-nums">{q(p.id)}</span>
                      <button
                        type="button"
                        onClick={() => setQ(p.id, q(p.id) + 5)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/10"
                        aria-label="افزایش"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-4 flex justify-center">
          {selected ? (
            <AddToCartButton
              item={{
                productId: selected.id,
                productName: selected.name || "بی‌نام",
                productImage: selected.displayImage || hueFor(selected.id),
                modelName: modelName,
                unitPrice: selected.salePrice || 0,
              }}
              qty={q(selected.id)}
              onAdded={() => setTimeout(onClose, 700)}
            />
          ) : (
            <button
              type="button"
              disabled
              className="rounded-xl bg-white/5 px-6 py-2 text-sm font-extrabold text-white/40 cursor-not-allowed"
            >
              ابتدا یک گلس انتخاب کنید
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
