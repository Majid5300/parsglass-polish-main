import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { newModelsRowsApi, settingsApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";

export function NewModels() {
  const { data: settings } = useQuery({ queryKey: queryKeys.settings.all, queryFn: settingsApi.get });
  const { data: rowsData = [] } = useQuery({ queryKey: queryKeys.newModelsRows.all, queryFn: newModelsRowsApi.list });

  const rows = rowsData
    .filter((r) => (r.groups?.length || 0) > 0 && (r.models?.length || 0) > 0)
    .map((r) => ({
      types: r.groups.map((g) => `گلس ${g}`),
      models: r.models.filter((m) => m.trim()),
    }));

  if (rows.length === 0) return null;

  return (
    <section id="finder" className="mx-auto mt-16 max-w-7xl px-4">
      <div className="rounded-3xl glass-strong border border-primary/30 p-5 md:p-8 shadow-xl shadow-primary/10">
        <div className="mb-4 space-y-1" dir="rtl">
          <h2 className="text-sm font-extrabold leading-snug md:text-base">
            {settings?.newModelsHeading || "مشابه و به‌روزترین مدل‌های گلس را از ما بخواهید"}
          </h2>
          {settings?.newModelsUpdatedAt && (
            <div className="text-left text-[10px] text-muted-foreground tabular-nums">
              <span dir="ltr">{settings.newModelsUpdatedAt}</span>
            </div>
          )}
        </div>
        <ul className="space-y-6">
          {rows.map((r, idx) => (
            <li key={idx}>
              <div className="flex flex-wrap items-center justify-start gap-2" dir="rtl">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-primary shadow-[0_0_10px_rgba(14,165,233,0.8)]" />
                {r.types.map((t, i) => (
                  <span key={t} className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-primary md:text-base">{t}</h3>
                    {i < r.types.length - 1 && <span className="text-foreground/40">|</span>}
                  </span>
                ))}
              </div>
              <ul className="mt-2 ml-2 space-y-1.5" dir="ltr">
                {r.models.map((m) => (
                  <li key={m} className="flex items-center gap-2 text-xs text-foreground/85 md:text-sm">
                    <span className="inline-block h-1.5 w-1.5 rounded-sm bg-foreground/40" />
                    {m}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>

        <div className="mt-7 flex justify-center md:mt-8">
          <Link to="/glass-finder" search={{ q: undefined } as any} className="rounded-xl btn-primary-gradient px-10 py-3 text-sm font-bold shadow-lg shadow-primary/40 hover:opacity-90 md:text-base">
            گلس مشابه/فایندر گلس
          </Link>
        </div>
      </div>
    </section>
  );
}
