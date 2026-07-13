import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { modelsApi, productsApi, glassFinderApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, ChevronDown, Package, Sparkles, ShoppingCart } from "lucide-react";
import { Navbar } from "@/components/site/Navbar";
import { Footer } from "@/components/site/Footer";
import { GLASS_TYPES } from "@/data/glass-types";
import {
  normalizeAndExpand,
  searchGroups,
  ghostCompletion,
  getAllGroups,
  productsForGroup,
  recordVisit,
  type SearchResult,
} from "@/lib/glass-finder";

const HUE_FALLBACK = "from-sky-400/30 to-indigo-400/30";
function hueFor(id: string): string {
  return GLASS_TYPES.find((t) => t.id === id)?.hue || HUE_FALLBACK;
}

export const Route = createFileRoute("/glass-finder")({
  validateSearch: (s: Record<string, unknown>) => ({
    q: typeof s.q === "string" ? s.q : undefined,
  }),
  head: () => {
    const title = "گلس فایندر | پارس گلس";
    const desc = "جست‌وجوی هوشمند مدل گوشی و یافتن گلس‌های مشابه — پارس گلس";
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
      ],
    };
  },
  component: GlassFinderPage,
  errorComponent: ({ error }) => (
    <div className="p-8 text-center text-sm text-destructive">{error.message}</div>
  ),
  notFoundComponent: () => (
    <div className="p-8 text-center text-sm text-muted-foreground">صفحه یافت نشد.</div>
  ),
});

function GlassFinderPage() {
  const { data: models = [] } = useQuery({
    queryKey: queryKeys.models.all,
    queryFn: () => modelsApi.list(),
  });
  const { data: productsList = [] } = useQuery({
    queryKey: queryKeys.products.all,
    queryFn: productsApi.list,
  });
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [query, setQuery] = useState(search.q ?? "");
  const [submitted, setSubmitted] = useState<string>(search.q ?? "");
  const [groupsVersion, setGroupsVersion] = useState(0);
  const [mode, setMode] = useState<"glass" | "lens">("glass");
  const inputRef = useRef<HTMLInputElement>(null);

  // Track visit (once per tab per day) and refresh on admin updates
  useEffect(() => {
    recordVisit();
    glassFinderApi.recordVisit().catch(() => {});
    const r = () => setGroupsVersion((v) => v + 1);
    window.addEventListener("admin-updated", r);
    window.addEventListener("storage", r);
    return () => {
      window.removeEventListener("admin-updated", r);
      window.removeEventListener("storage", r);
    };
  }, []);

  const groups = useMemo(() => getAllGroups(mode, models), [models, mode]);
  const ghost = useMemo(() => ghostCompletion(query, groups) ?? "", [query, groups]);
  const results: SearchResult[] = useMemo(
    () => (submitted ? searchGroups(submitted, groups) : []),
    [submitted, groups],
  );

  // Reset search when switching mode so users see fresh results
  useEffect(() => {
    setSubmitted("");
  }, [mode]);

  function handleSearch(q?: string) {
    const v = (q ?? query).trim();
    setSubmitted(v);
    // sync to URL for SEO and shareability
    navigate({
      to: "/glass-finder",
      search: v ? { q: v } : {},
      replace: true,
    } as any);
  }

  function acceptGhost() {
    if (ghost) {
      setQuery(ghost);
      inputRef.current?.focus();
    }
  }

  // Ghost overlay text is "ghost minus the typed prefix" — so the visible
  // typed text in the real input lines up with the ghost behind it.
  const ghostSuffix = useMemo(() => {
    if (!ghost) return "";
    const nq = normalizeAndExpand(query);
    const ng = normalizeAndExpand(ghost);
    if (!ng.startsWith(nq)) return "";
    // Strip exactly the same number of characters as the user's normalized prefix
    // from the original (unchanged-case) ghost. Approximate by query.length.
    return ghost.slice(query.length);
  }, [ghost, query]);

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <header className="mb-6 text-center">
          <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-secondary text-white shadow-lg shadow-primary/30">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-extrabold" style={{ color: "#0ea5e9" }}>
            گلس فایندر
          </h1>
          <p className="mt-2 text-xs text-muted-foreground">
            با یه کلیک، گلس‌های مشابه رو پیدا کن
          </p>
        </header>

        {/* Glass / Lens toggle */}
        <div className="mb-3 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setMode("glass")}
            className={
              mode === "glass"
                ? "rounded-full bg-gradient-to-br from-primary to-secondary px-4 py-1.5 text-[11px] font-extrabold text-white shadow-md shadow-primary/30"
                : "rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-[11px] font-bold text-muted-foreground hover:bg-white/10"
            }
          >
            {mode === "glass" ? "● " : "○ "}مشابه گلس صفحه
          </button>
          <button
            type="button"
            onClick={() => setMode("lens")}
            className={
              mode === "lens"
                ? "rounded-full bg-gradient-to-br from-primary to-secondary px-4 py-1.5 text-[11px] font-extrabold text-white shadow-md shadow-primary/30"
                : "rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-[11px] font-bold text-muted-foreground hover:bg-white/10"
            }
          >
            {mode === "lens" ? "● " : "○ "}مشابه محافظ لنز
          </button>
        </div>


        {/* Search box */}
        <div className="rounded-3xl glass-strong border border-white/10 p-3 shadow-xl shadow-primary/10">
          <div className="flex items-stretch gap-2">
            <div className="relative flex-1">
              {/* Ghost overlay */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 flex items-center px-4 text-sm tracking-normal"
                dir="ltr"
              >
                <span className="invisible whitespace-pre">{query}</span>
                <span className="whitespace-pre text-muted-foreground/50">{ghostSuffix}</span>
              </div>
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSearch();
                  } else if (
                    (e.key === "Tab" || e.key === "ArrowRight") &&
                    ghostSuffix
                  ) {
                    e.preventDefault();
                    acceptGhost();
                  }
                }}
                placeholder="مثلاً iPhone 15 Pro یا redmi note 13"
                dir="ltr"
                className="relative w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm outline-none placeholder:text-muted-foreground/60 focus:border-primary/40 focus:bg-white/10"
              />
            </div>
            <button
              onClick={() => handleSearch()}
              className="flex items-center gap-1 rounded-2xl btn-primary-gradient px-4 py-3 text-xs font-extrabold shadow-md shadow-primary/30"
            >
              <Search className="h-4 w-4" />
              جست‌وجو
            </button>
          </div>
          {ghostSuffix && (
            <p className="mt-2 px-2 text-[10px] text-muted-foreground">
              برای پذیرفتن پیشنهاد، Tab یا → را بزنید.
            </p>
          )}
        </div>


        {/* Results */}
        <div className="mt-6 space-y-4">
          {submitted && results.length === 0 && (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center text-xs text-muted-foreground">
              برای «{submitted}» مدلی پیدا نشد.
            </div>
          )}

          {results.map((r, i) => (
            <ResultCard key={r.group.entry.id + i} result={r} originalQuery={submitted} productsList={productsList} />
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}

function ResultCard({ result, originalQuery, productsList }: { result: SearchResult; originalQuery: string; productsList: any[] }) {
  const { group, matchedToken } = result;
  const main = matchedToken;
  const similar = group.all.filter((t) => t !== main);
  const [showProducts, setShowProducts] = useState(false);

  const products = useMemo(() => productsForGroup(group, productsList), [group, productsList, showProducts]);
  const modelId = group.entry.id;

  return (
    <article>
      <div className="rounded-3xl rounded-br-none border border-white/10 glass-strong p-4 shadow-lg shadow-primary/5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-extrabold text-primary">
            مدل اصلی
          </span>
          <span className="text-[10px] text-muted-foreground">
            جست‌وجو: «{originalQuery}»
          </span>
        </div>
        <h2 className="text-base font-extrabold" dir="ltr" style={{ textAlign: "left" }}>
          {main}
        </h2>

        {similar.length > 0 && (
          <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-3">
            <p className="mb-2 text-[11px] font-bold text-sky-300">مدل‌های مشابه</p>
            <ul className="flex flex-wrap gap-1.5" dir="ltr">
              {similar.map((s) => (
                <li
                  key={s}
                  className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px]"
                >
                  {s}
                </li>
              ))}
            </ul>
          </div>
        )}

      </div>

      <div className="flex justify-start mt-3">
        <button
          onClick={() => setShowProducts((v) => !v)}
          className="flex items-center gap-1.5 rounded-t-2xl border border-b-0 border-white/10 bg-gradient-to-br from-primary/25 to-secondary/25 px-4 py-2 text-[11px] font-extrabold text-foreground shadow-md hover:from-primary/35 hover:to-secondary/35"
        >
          <Package className="h-3.5 w-3.5" />
          محصولات موجود از این مدل
          <ChevronDown
            className={`h-3.5 w-3.5 transition ${showProducts ? "rotate-180" : ""}`}
          />
        </button>
      </div>

      {showProducts && (
        <div className="rounded-b-2xl rounded-t-none border border-t-0 border-white/10 bg-white/5 p-3">
          {products.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              فعلاً محصولی از این مدل ثبت نشده.
            </p>
          ) : (
            <div dir="rtl" className="grid grid-cols-3 gap-3">
              {products.map((p) => {
                const inStock = (p.models ?? []).some(
                  (m) => m.modelId === modelId && m.inventory > 0,
                );
                const hue = hueFor(p.id);
                const img = p.displayImage || p.images?.[0];
                return (
                  <article
                    key={p.id}
                    className="group flex flex-col overflow-hidden rounded-2xl glass transition hover:-translate-y-1 hover:border-black/20"
                  >
                    <Link
                      to="/products"
                      search={{ type: p.id, model: modelId } as any}
                      className={`relative block aspect-square w-full bg-gradient-to-br ${hue}`}
                    >
                      {img ? (
                        <img
                          src={img}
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
                    </Link>
                    <div className="flex flex-1 flex-col p-3">
                      <Link to="/products" search={{ type: p.id, model: modelId } as any}>
                        <h3 className="truncate text-xs font-bold hover:text-primary">
                          {p.name || "بی‌نام"}
                        </h3>
                      </Link>
                      <div className="mt-2 flex items-baseline gap-1">
                        <span className="text-sm font-extrabold text-price tabular-nums">
                          {(p.salePrice || 0).toLocaleString("en-US")}
                        </span>
                        <span className="text-[10px] text-muted-foreground">تومان</span>
                      </div>
                      {inStock ? (
                        <Link
                          to="/products"
                          search={{ type: p.id, model: modelId } as any}
                          className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl btn-primary-gradient px-2 py-2 text-[11px] font-bold shadow-lg shadow-primary/20 hover:opacity-90"
                        >
                          <ShoppingCart className="h-3.5 w-3.5" />
                          <span>افزودن به سبد خرید</span>
                        </Link>
                      ) : (
                        <div className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-muted/40 px-2 py-2 text-[11px] font-bold text-muted-foreground">
                          ناموجود
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

