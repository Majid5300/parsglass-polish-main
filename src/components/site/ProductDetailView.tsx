import { useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import type { Product as AdminProduct, Model as ModelEntry } from "@/lib/api/types";
import { GLASS_TYPES } from "@/data/glass-types";
import { AddToCartButton } from "@/components/site/AddToCartButton";
import { SimilarStockDialog } from "@/components/site/SimilarStockDialog";

const HUE_FALLBACK = "from-sky-400/30 to-indigo-400/30";
function hueFor(id: string): string {
  return GLASS_TYPES.find((t) => t.id === id)?.hue || HUE_FALLBACK;
}

function truncate(s: string, n = 22) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

function sortProducts(list: AdminProduct[]): AdminProduct[] {
  return list.slice().sort((a, b) => (a.sortIndex ?? 9999) - (b.sortIndex ?? 9999));
}

export function ProductCard({
  p,
  selected,
  onSelect,
}: {
  p: AdminProduct;
  selected: boolean;
  onSelect: () => void;
}) {
  const hue = hueFor(p.id);
  return (
    <button
      onClick={onSelect}
      className={`snap-start shrink-0 w-32 overflow-hidden rounded-2xl glass text-right transition hover:-translate-y-0.5 ${
        selected ? "ring-2 ring-primary" : ""
      }`}
    >
      <div className={`relative aspect-square w-full bg-gradient-to-br ${hue}`}>
        {p.displayImage ? (
          <img src={p.displayImage} alt={`${p.name || "گلس موبایل"} — ${p.group || "پارس گلس"}`} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />

        ) : (
          <>
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_40%_30%,rgba(255,255,255,0.35),transparent_55%)]" />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="h-3/5 w-2/5 rounded-lg border border-white/40 bg-white/30 backdrop-blur" />
            </div>
          </>
        )}
      </div>
      <div className="p-2">
        <div className="text-xs font-extrabold truncate">{p.name || "بی‌نام"}</div>
        <div className="mt-1 text-[11px] font-bold text-emerald-400 tabular-nums">
          {(p.salePrice || 0).toLocaleString("en-US")}
        </div>
        <div className="mt-1 text-[9px] text-muted-foreground truncate">گروه: {p.group || "—"}</div>
        <div className="mt-1 flex justify-center">
          <span
            className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 ${
              selected ? "border-primary" : "border-foreground/40"
            }`}
          >
            {selected && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
          </span>
        </div>
      </div>
    </button>
  );
}

export function Gallery({ p, priority = false }: { p: AdminProduct; priority?: boolean }) {
  const hue = hueFor(p.id);
  const gallery = useMemo(() => {
    const imgs = (p.images && p.images.length > 0 ? p.images : [p.displayImage].filter(Boolean)) as string[];
    if (imgs.length > 0) return imgs.map((src) => ({ src }));
    return [
      { hue, pos: "40%_30%" },
      { hue, pos: "70%_40%" },
      { hue, pos: "30%_70%" },
      { hue, pos: "60%_60%" },
    ];
  }, [p, hue]);
  const [idx, setIdx] = useState(0);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setIdx(0);
    scrollerRef.current?.scrollTo({ left: 0 });
  }, [p.id]);

  const onScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const w = el.clientWidth;
    setIdx(Math.round(el.scrollLeft / w));
  };

  return (
    <div className="relative overflow-hidden rounded-2xl glass">
      <div
        ref={scrollerRef}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory overflow-x-auto no-scrollbar"
      >
        {gallery.map((s: any, i) => {
          // The first image of the primary product view is the LCP element —
          // load it eagerly with high priority so the largest contentful
          // paint isn't blocked behind React hydration.
          const isLcp = priority && i === 0;
          return (
            <div
              key={i}
              className={`relative aspect-[16/9] w-full shrink-0 snap-start bg-gradient-to-br ${s.hue || hue}`}
            >
              {s.src ? (
                <img
                  src={s.src}
                  alt={`${p.name || "محصول پارس گلس"} — تصویر ${i + 1}`}
                  className="absolute inset-0 h-full w-full object-contain"
                  loading={isLcp ? "eager" : "lazy"}
                  // @ts-expect-error React types lag behind the DOM attribute
                  fetchpriority={isLcp ? "high" : undefined}
                  decoding={isLcp ? "sync" : "async"}
                />
              ) : (
                <>
                  <div
                    className="absolute inset-0"
                    style={{
                      background: `radial-gradient(circle at ${(s.pos || "40%_30%").replace("_", " ")}, rgba(255,255,255,0.4), transparent 55%)`,
                    }}
                  />
                  <div className="absolute inset-0 flex items-center justify-center text-[10px] text-muted-foreground">بدون تصویر</div>
                </>
              )}
            </div>
          );
        })}
      </div>
      {/* Overlayed pagination dots — matches HeroSlider styling */}
      <div className="pointer-events-none absolute bottom-3 left-0 right-0 flex justify-center gap-1.5">
        {gallery.map((_, i) => (
          <span
            key={i}
            className={`h-1.5 rounded-full transition-all ${
              i === idx ? "w-4 bg-white" : "w-1.5 bg-white/50"
            }`}
          />
        ))}
      </div>
    </div>
  );
}


export function ProductDetailView({
  activeId,
  products,
  allProducts,
  models,
  onSelectProduct,
  filterModelId,
  isPrimaryHeading = false,
}: {
  activeId: string;
  /** Products shown in the horizontal switcher strip. */
  products: AdminProduct[];
  /** Full product catalog, used by "similar glass" recommendations. */
  allProducts: AdminProduct[];
  models: ModelEntry[];
  onSelectProduct: (id: string) => void;
  filterModelId?: string;
  /**
   * When true, the product name is rendered as the page's `<h1>` (this
   * component is the primary heading — used on `/product/$id`). When false,
   * the page owns a separate `<h1>` and the product name uses `<h2>`.
   */
  isPrimaryHeading?: boolean;
}) {
  const active =
    products.find((p) => p.id === activeId) ||
    allProducts.find((p) => p.id === activeId) ||
    products[0] ||
    null;

  const [brand, setBrand] = useState<"apple" | "android" | null>(null);
  const [qtyMap, setQtyMap] = useState<Record<string, number>>({});
  const [similarFor, setSimilarFor] = useState<string | null>(null);

  useEffect(() => {
    setBrand(null);
    setQtyMap({});
  }, [active?.id]);

  const productModels = useMemo(() => {
    if (!active) return [] as { name: string; brandId: "apple" | "android"; inStock: boolean; modelId: string }[];
    return active.models
      .map((m) => {
        const meta = models.find((x) => x.id === m.modelId);
        if (!meta) return null;
        const brandId: "apple" | "android" = meta.category === "iphone" ? "apple" : "android";
        return { name: meta.name, brandId, inStock: m.inventory > 0, modelId: m.modelId };
      })
      .filter(Boolean) as { name: string; brandId: "apple" | "android"; inStock: boolean; modelId: string }[];
  }, [active, models]);

  const visibleModels = useMemo(() => {
    let list = brand ? productModels.filter((m) => m.brandId === brand) : productModels;
    if (filterModelId) list = list.filter((m) => m.modelId === filterModelId);
    return list;
  }, [productModels, brand, filterModelId]);

  const getQty = (m: string) => qtyMap[m] ?? 10;
  const setQty = (m: string, v: number) =>
    setQtyMap((p) => ({ ...p, [m]: Math.max(5, v) }));

  if (!active) {
    return <p className="mt-6 text-center text-sm text-muted-foreground">محصولی برای نمایش ثبت نشده.</p>;
  }

  const minOrder = active.minOrder && active.minOrder > 0 ? active.minOrder : 5;
  const strip = sortProducts(products.length > 0 ? products : allProducts);
  const TitleTag = isPrimaryHeading ? "h1" : "h2";

  return (
    <>
      <div className="rounded-2xl glass-strong p-2">
        <div dir="rtl" className="flex gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory">
          {strip.map((p) => (
            <ProductCard
              key={p.id}
              p={p}
              selected={p.id === active.id}
              onSelect={() => onSelectProduct(p.id)}
            />
          ))}
          {strip.length === 0 && (
            <p className="px-2 py-6 text-xs text-muted-foreground">محصولی برای نمایش نیست</p>
          )}
        </div>
      </div>

      <div className="mt-5">
        <Gallery p={active} priority />
      </div>

      <div className="mt-4 flex items-baseline justify-between">
        <TitleTag className="text-lg font-extrabold">{active.name || "بی‌نام"}</TitleTag>
        <div className="text-left">
          <span className="text-base font-extrabold text-emerald-400 tabular-nums">
            {(active.salePrice || 0).toLocaleString("en-US")}
          </span>
          <span className="mr-1 text-[11px] text-muted-foreground">تومان</span>
        </div>
      </div>
      {active.description && (
        <p className="mt-2 text-xs leading-6 text-muted-foreground line-clamp-2">{active.description}</p>
      )}


      <div className="mt-4 flex gap-2">
        {(["apple", "android"] as const).map((b) => {
          const isOn = brand === b;
          const label = b === "apple" ? "اپل" : "سامسونگ / شیائومی";
          return (
            <button
              key={b}
              onClick={() => setBrand(isOn ? null : b)}
              className={`rounded-2xl border px-4 py-2 text-sm font-bold transition ${
                isOn
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-white/10 glass text-foreground/70 hover:bg-white/5"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl glass-strong">
        <div className="divide-y divide-black/5">
          {visibleModels.length === 0 && (
            <p className="py-8 text-center text-xs text-muted-foreground">مدلی برای این محصول ثبت نشده</p>
          )}
          {visibleModels.map((m) => {
            const q = getQty(m.name);
            const adj = (active.priceAdjustments || []).find(
              (a) => a.modelId === m.modelId || a.modelId.startsWith(m.modelId + "::"),
            );
            const unitPrice = (active.salePrice || 0) + (adj?.amount || 0);
            return (
              <div key={m.brandId + m.name} className="p-3">
                <div className="flex flex-row-reverse items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p
                      className="text-[11px] font-bold md:text-xs"
                      title={m.name}
                      dir="ltr"
                      style={{ textAlign: "left" }}
                    >
                      {truncate(m.name, 28)}
                    </p>
                    {!m.inStock && (
                      <span className="mt-1 inline-block rounded-md bg-destructive/15 px-2 py-0.5 text-[10px] font-bold text-destructive">
                        ناموجود
                      </span>
                    )}
                  </div>

                  {m.inStock && (
                    <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
                      <button
                        aria-label="کاهش"
                        onClick={() => setQty(m.name, q - 5)}
                        disabled={q <= minOrder}
                        className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/10 disabled:opacity-30"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-7 text-center text-sm font-bold tabular-nums">{q}</span>
                      <button
                        aria-label="افزایش"
                        onClick={() => setQty(m.name, q + 5)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/10"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {m.inStock ? (
                    <AddToCartButton
                      item={{
                        productId: active.id,
                        productName: active.name || "بی‌نام",
                        productImage: active.displayImage || hueFor(active.id),
                        modelName: m.name,
                        unitPrice,
                      }}
                      qty={q}
                    />
                  ) : (
                    <button
                      onClick={() => setSimilarFor(m.name)}
                      className="rounded-xl bg-orange-500 px-3 py-2 text-[11px] font-bold text-white shadow-md shadow-orange-500/30 hover:bg-orange-600"
                    >
                      جنس مشابه
                    </button>
                  )}
                </div>
                {adj && adj.amount > 0 && (
                  <p
                    className="mt-1.5 text-left text-[10px] tabular-nums"
                    style={{ color: "#94a3b8" }}
                    dir="ltr"
                  >
                    +{adj.amount.toLocaleString("fa-IR")} تومان برای این مدل
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <SimilarStockDialog
        open={!!similarFor}
        onClose={() => setSimilarFor(null)}
        fromProductId={active.id}
        modelName={similarFor ?? ""}
        products={allProducts}
      />
    </>
  );
}
