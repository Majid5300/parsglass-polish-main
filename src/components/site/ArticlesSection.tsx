import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { articlesApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";

function CoverImg({ url, title }: { url?: string; title: string }) {
  if (url) return <img src={url} alt={title} className="h-full w-full object-cover" loading="lazy" />;
  return (
    <div
      className="flex h-full w-full items-center justify-center bg-gradient-to-br from-sky-600/30 to-indigo-600/30 text-3xl font-extrabold text-sky-200/40"
      aria-label={title}
    >
      پارس گلس
    </div>
  );
}

export function ArticlesSection() {
  const { data: articles = [] } = useQuery({
    queryKey: queryKeys.articles.all,
    queryFn: articlesApi.list,
  });
  if (articles.length === 0) return null;

  return (
    <section dir="rtl" className="mx-auto mt-16 max-w-7xl px-4">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="text-base font-extrabold md:text-lg">مقالات پارس گلس</h2>
        <span className="text-[10px] text-muted-foreground tabular-nums">{articles.length} مقاله</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((a) => (
          <article
            key={a.id}
            className="overflow-hidden rounded-2xl glass-strong border border-white/10 transition hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10"
          >
            <Link
              to="/articles/$slug"
              params={{ slug: a.slug || a.id }}
              className="block aspect-[16/9] w-full overflow-hidden"
            >
              <CoverImg url={a.coverUrl} title={a.title} />
            </Link>
            <div className="space-y-2 p-4">
              <h3 className="text-sm font-extrabold leading-snug md:text-base">
                <Link
                  to="/articles/$slug"
                  params={{ slug: a.slug || a.id }}
                  className="hover:text-primary"
                >
                  {a.title}
                </Link>
              </h3>
              <p className="line-clamp-3 text-xs leading-6 text-foreground/75 md:text-sm">
                {a.excerpt}
              </p>
              <Link
                to="/articles/$slug"
                params={{ slug: a.slug || a.id }}
                className="inline-flex items-center gap-1 rounded-xl btn-primary-gradient px-4 py-2 text-xs font-bold shadow-md shadow-primary/30 hover:opacity-90"
              >
                ادامه مطلب <span aria-hidden>←</span>
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
