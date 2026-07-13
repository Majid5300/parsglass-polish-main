import { Phone } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { settingsApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";

const DEFAULT_ICONS = {
  telegram: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='white'%3E%3Ccircle cx='12' cy='12' r='12'/%3E%3C/svg%3E",
  whatsapp: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='white'%3E%3Ccircle cx='12' cy='12' r='12'/%3E%3C/svg%3E",
  instagram: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='white'%3E%3Ccircle cx='12' cy='12' r='12'/%3E%3C/svg%3E",
  rubika: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='white'%3E%3Ccircle cx='12' cy='12' r='12'/%3E%3C/svg%3E",
};

export function Footer() {
  const { data: s } = useQuery({ queryKey: queryKeys.settings.all, queryFn: settingsApi.get });
  const c = s?.contact;
  const tb = s?.trustBadge;
  const socials: { key: "telegram" | "whatsapp" | "instagram" | "rubika"; label: string }[] = [
    { key: "telegram", label: "تلگرام" }, { key: "whatsapp", label: "واتساپ" }, { key: "instagram", label: "اینستاگرام" }, { key: "rubika", label: "روبیکا" },
  ];

  return (
    <footer id="contact" className="mt-20">
      <div className="border-t border-black/10 glass-strong">
        <div className="mx-auto max-w-7xl px-4 py-10">
          <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
            <div className="col-span-2 md:col-span-1"><h3 className="mb-3 text-lg font-extrabold">پارس گلس</h3><p className="text-sm leading-relaxed text-muted-foreground">عرضه‌کننده‌ی تخصصی گلس و محافظ صفحه نمایش گوشی موبایل به صورت عمده.</p></div>
            <div><h4 className="mb-3 text-sm font-bold text-primary">دسترسی سریع</h4><ul className="space-y-2 text-sm text-muted-foreground"><li><a href="/" className="hover:text-foreground">خانه</a></li><li><a href="/#products" className="hover:text-foreground">محصولات</a></li><li><a href="/#finder" className="hover:text-foreground">گلس فایندر</a></li><li><a href="/about" className="hover:text-foreground">درباره ما</a></li></ul></div>
            <div><h4 className="mb-2 text-sm font-bold text-primary">تماس</h4><ul className="space-y-1 text-sm text-muted-foreground" dir="ltr">{(!c || c.phones.length === 0) && <li>—</li>}{c?.phones.map((p) => <li key={p}><a href={`tel:${p}`} className="hover:text-foreground">{p}</a></li>)}</ul></div>
            {tb?.enabled && <div><h4 className="mb-3 text-sm font-bold text-primary">نماد اعتماد الکترونیک</h4><a href={tb.link || "#"} target={tb.link ? "_blank" : undefined} rel="noreferrer" className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-xl glass">{tb.imageUrl ? <img src={tb.imageUrl} alt="نماد اعتماد" className="h-full w-full object-contain" /> : <span className="text-center text-[10px] text-muted-foreground">نماد اعتماد</span>}</a></div>}
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">{c?.phones?.[0] && <><Phone className="h-4 w-4" /><span dir="ltr">{c.phones[0]}</span></>}</div>
            <div className="flex items-center gap-3">{socials.map(({ key, label }) => { const link = c?.[key]?.link; if (!link) return null; const src = c?.[key]?.imageUrl || DEFAULT_ICONS[key]; return <a key={key} href={link} target="_blank" rel="noreferrer" aria-label={label} className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/80"><img src={src} alt={label} className="h-5 w-5 object-contain" /></a>; })}</div>
          </div>
        </div>
      </div>
    </footer>
  );
}
