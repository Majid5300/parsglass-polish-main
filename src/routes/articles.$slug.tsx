import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Navbar } from "@/components/site/Navbar";
import { Footer } from "@/components/site/Footer";
import { articlesApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import type { Article } from "@/lib/api/types";

/**
 * `/articles/$slug` — one article page.
 *
 * The path segment is the article's `slug` field. We look the article up
 * by slug first, then fall back to matching a legacy raw id so old shared
 * links (`/articles?id=<uuid>`) still resolve when the migration hasn't
 * been fully cleaned up server-side.
 */
export const Route = createFileRoute("/articles/$slug")({
  loader: async ({ params, context }) => {
    // First try the direct-slug endpoint (server supports it), then fall
    // back to scanning the full list so ids also work as slugs.
    try {
      const article = await articlesApi.get(params.slug);
      context.queryClient.setQueryData(queryKeys.articles.detail(article.slug), article);
      return { article };
    } catch {
      const all = await context.queryClient
        .ensureQueryData({
          queryKey: queryKeys.articles.all,
          queryFn: articlesApi.list,
        })
        .catch(() => [] as Awaited<ReturnType<typeof articlesApi.list>>);
      const article = all.find((a) => a.slug === params.slug || a.id === params.slug);
      if (!article) throw notFound();
      return { article };
    }
  },
  head: ({ loaderData, params }) => {
    const a = loaderData?.article as Article | undefined;
    if (!a) {
      return {
        meta: [
          { title: "مقاله | پارس گلس" },
          { name: "robots", content: "noindex" },
        ],
      };
    }
    const desc =
      (a.excerpt || a.body || "").replace(/\s+/g, " ").trim().slice(0, 155) ||
      "مقالات آموزشی پارس گلس درباره انواع گلس موبایل و محافظ صفحه.";
    return {
      meta: [
        { title: `${a.title} | مقالات پارس گلس` },
        { name: "description", content: desc },
        { property: "og:title", content: a.title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "article" },
        { property: "og:url", content: `/articles/${a.slug || params.slug}` },
        ...(a.coverUrl ? [{ property: "og:image", content: a.coverUrl }] : []),
      ],
      links: [{ rel: "canonical", href: `/articles/${a.slug || params.slug}` }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: a.title,
            description: desc,
            image: a.coverUrl || undefined,
            datePublished: a.publishedAt,
            author: { "@type": "Organization", name: "پارس گلس" },
            publisher: { "@type": "Organization", name: "پارس گلس" },
          }),
        },
      ],
    };
  },
  component: ArticleDetailPage,
  notFoundComponent: () => (
    <div dir="rtl" className="p-8 text-center text-sm text-muted-foreground">
      این مقاله پیدا نشد.
    </div>
  ),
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

function ArticleDetailPage() {
  const { article: seeded } = Route.useLoaderData();
  const { data: article = seeded } = useQuery({
    queryKey: queryKeys.articles.detail(seeded.slug),
    queryFn: () => articlesApi.get(seeded.slug),
    initialData: seeded,
  });

  return (
    <div className="min-h-screen" dir="rtl">
      <Navbar cartCount={0} />
      <main className="mx-auto max-w-3xl px-4 pb-12 pt-6">
        <article className="space-y-4">
          <Link
            to="/articles"
            className="inline-flex items-center gap-1 text-xs text-sky-300 hover:underline"
          >
            <ArrowRight className="h-4 w-4" /> بازگشت به مقالات
          </Link>
          <h1 className="text-xl font-extrabold leading-snug md:text-2xl">{article.title}</h1>
          <p className="text-sm text-foreground/80">{article.excerpt}</p>
          <div className="aspect-[16/9] w-full overflow-hidden rounded-2xl glass-strong border border-white/10">
            <CoverImg url={article.coverUrl} title={article.title} className="h-full w-full object-cover" />
          </div>
          <div className="space-y-4 rounded-2xl glass-strong border border-white/10 p-4 md:p-6">
            <p className="whitespace-pre-wrap text-sm leading-7 text-foreground/90 md:text-base">
              {article.body}
            </p>
          </div>
        </article>
      </main>
      <Footer />
    </div>
  );
}
