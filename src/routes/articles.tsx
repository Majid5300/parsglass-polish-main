import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Navbar } from "@/components/site/Navbar";
import { Footer } from "@/components/site/Footer";
import { articlesApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";

/**
 * `/articles` — list page.
 *
 * Individual article bodies live on the crawlable path
 * `/articles/$slug` (see `articles.$slug.tsx`), so search engines see each
 * article as its own indexable URL rather than as a query-param variant.
 */
export const Route = createFileRoute("/articles")({
  loader: async ({ context }) => {
    const articles = await context.queryClient
      .ensureQueryData({
        queryKey: queryKeys.articles.all,
        queryFn: articlesApi.list,
      })
      .catch(() => [] as Awaited<ReturnType<typeof articlesApi.list>>);
    return { articles };
  },
  head: () => ({
    meta: [
      { title: "مقالات | پارس گلس" },
      {
        name: "description",
        content:
          "مقالات آموزشی پارس گلس درباره انواع گلس موبایل، محافظ صفحه، مراقبت و نگه‌داری از گوشی.",
      },
      { property: "og:title", content: "مقالات پارس گلس" },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: "/articles" }],
  }),
  component: ArticlesPage,
});

function CoverImg({ url, title, className }: { url?: string; title: string; className?: string }) {
  if (url) return <img src={url} alt={title} className={className} loading="lazy" />;
  return (
    <div
      className={`flex items-center justify-center bg-gradient-to-br from-sky-600/30 to-indigo-600/30 text-3xl font-extrabold text-sky-200/40 ${className ?? ""}`}
      aria-label={title}
    >
      پارس گلس
    </div>
  );
}

function ArticlesPage() {
  const { articles: seeded } = Route.useLoaderData();
  const { data: all = seeded } = useQuery({
    queryKey: queryKeys.articles.all,
    queryFn: articlesApi.list,
    initialData: seeded,
  });

  return (
    <div className="min-h-screen" dir="rtl">
      <Navbar cartCount={0} />
      <main className="mx-auto max-w-3xl px-4 pb-12 pt-6">
        <h1 className="mb-5 text-xl font-extrabold md:text-2xl">مقالات پارس گلس</h1>
        {all.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            مقاله‌ای منتشر نشده است.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {all.map((a) => (
              <Link
                key={a.id}
                to="/articles/$slug"
                params={{ slug: a.slug || a.id }}
                className="overflow-hidden rounded-2xl glass-strong border border-white/10 transition hover:border-primary/40"
              >
                <div className="aspect-[16/9] w-full overflow-hidden">
                  <CoverImg url={a.coverUrl} title={a.title} className="h-full w-full object-cover" />
                </div>
                <div className="space-y-2 p-4">
                  <h2 className="text-sm font-extrabold leading-snug">{a.title}</h2>
                  <p className="line-clamp-2 text-xs text-foreground/75">{a.excerpt}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
