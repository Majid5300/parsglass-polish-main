import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = "default",
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "warning" | "success";
}) {
  return (
    <Card>
      <CardContent className="p-5 pt-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="num mt-2 text-2xl font-semibold tracking-tight">{value}</p>
            {hint && (
              <p className="mt-1 text-xs text-muted-foreground">
                <span>{hint}</span>
              </p>
            )}
          </div>
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-lg",
              tone === "warning" && "bg-warning/12 text-warning",
              tone === "success" && "bg-success/12 text-success",
              tone === "default" && "bg-primary/10 text-primary",
            )}
          >
            <Icon className="size-4" />
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Minimal bar chart for the 14-day revenue series.
 *
 * Hand-rolled rather than pulling in a charting library: it's a dozen bars,
 * and the template's dependency list stays short (which also keeps the offline
 * npm cache small).
 */
export function MiniBarChart({ data }: { data: { day: string; total: number }[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
        No revenue in the last 14 days
      </div>
    );
  }
  const max = Math.max(...data.map((d) => d.total), 1);

  return (
    // `dir="ltr"` so the series always reads oldest → newest left to right,
    // which is the convention for a time axis even in an RTL layout.
    <div className="flex h-32 gap-1.5" dir="ltr">
      {data.map((d) => (
        <div key={d.day} className="group flex h-full flex-1 flex-col items-center gap-1.5">
          {/* The track owns the definite height that the bar's percentage
              resolves against — without it the bars collapse to nothing. */}
          <div className="flex w-full flex-1 items-end">
            <div
              className="w-full rounded-t bg-primary/70 transition-colors group-hover:bg-primary"
              style={{ height: `${Math.max((d.total / max) * 100, 2)}%` }}
              title={`${d.day}: ${d.total.toLocaleString("en-US")}`}
            />
          </div>
          <span className="text-[9px] text-muted-foreground">{d.day.slice(5)}</span>
        </div>
      ))}
    </div>
  );
}
