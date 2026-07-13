import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { bannersApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";

/**
 * Homepage hero banner slider.
 *
 * Data is fetched via React Query but the root loader (`src/routes/index.tsx`)
 * pre-populates the cache, so the SSR/prerendered HTML already includes the
 * banner markup — crawlers don't see an empty loading shell.
 *
 * Layout: `aspect-[16/9]` + `object-contain` so the full uploaded banner is
 * always visible on any screen size, matching the product-page gallery.
 */
export function HeroSlider() {
  const [i, setI] = useState(0);
  const { data: banners = [] } = useQuery({
    queryKey: queryKeys.banners.all,
    queryFn: bannersApi.list,
  });
  const slides = banners
    .filter((b) => b.imageUrl)
    .slice()
    .sort((a, b) => (a.sortIndex ?? 0) - (b.sortIndex ?? 0));
  const count = Math.max(1, slides.length);

  useEffect(() => {
    setI((p) => Math.min(p, count - 1));
    const t = setInterval(() => setI((p) => (p + 1) % count), 4500);
    return () => clearInterval(t);
  }, [count]);

  const touchStartX = useRef<number | null>(null);
  const goNext = () => setI((p) => (p + 1) % count);
  const goPrev = () => setI((p) => (p - 1 + count) % count);
  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    if (deltaX > 50) goNext();
    else if (deltaX < -50) goPrev();
    touchStartX.current = null;
  };

  if (slides.length === 0) return null;

  return (
    <section id="home" className="mx-auto mt-4 max-w-7xl px-4">
      <div className="relative overflow-hidden rounded-3xl glass-strong">
        <div
          dir="ltr"
          className="flex transition-transform duration-700 ease-out"
          style={{ transform: `translateX(${-i * 100}%)` }}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          {slides.map((b, idx) => (
            <a
              key={b.id}
              href={b.link || "#products"}
              target={/^https?:/i.test(b.link) ? "_blank" : undefined}
              rel={/^https?:/i.test(b.link) ? "noreferrer" : undefined}
              className="relative block aspect-[16/9] w-full shrink-0"
            >
              <img
                src={b.imageUrl}
                alt={`بنر تبلیغاتی پارس گلس — ${idx + 1}`}
                className="absolute inset-0 h-full w-full object-contain"
                loading={idx === 0 ? "eager" : "lazy"}
                // First banner is the LCP element on the homepage.
                // @ts-expect-error React types lag behind the DOM attribute
                fetchpriority={idx === 0 ? "high" : undefined}
                decoding={idx === 0 ? "sync" : "async"}
              />
            </a>
          ))}
        </div>
        <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-2">
          {slides.map((_, idx) => (
            <button
              key={idx}
              aria-label={`اسلاید ${idx + 1}`}
              onClick={() => setI(idx)}
              className={`h-2 rounded-full transition-all ${
                i === idx ? "w-8 bg-white" : "w-2 bg-white/50"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
