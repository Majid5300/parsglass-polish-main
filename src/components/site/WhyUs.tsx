import { useQuery } from "@tanstack/react-query";
import { whyUsApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";

export function WhyUs() {
  const { data: items = [] } = useQuery({ queryKey: queryKeys.whyUs.all, queryFn: whyUsApi.list });
  if (items.length === 0) return null;

  return (
    <section id="about" className="mx-auto mt-16 max-w-7xl px-4">
      <h2 className="mb-6 text-xl font-extrabold md:text-2xl">چرا پارس گلس؟</h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6">
        {items.map((it) => (
          <div key={it.id} className="flex items-start gap-4 rounded-2xl glass p-5 transition hover:-translate-y-1 hover:border-white/20">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white/5 border border-black/10">
              {it.imageUrl ? <img src={it.imageUrl} alt={it.title || "مزایای خرید از پارس گلس"} loading="lazy" className="h-full w-full object-cover" /> : <span className="text-xs text-primary">✓</span>}

            </div>
            <div>
              <h3 className="text-base font-bold md:text-lg">{it.title || "—"}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{it.text}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
