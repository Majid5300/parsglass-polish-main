// Article types and localStorage helpers (pre-Supabase)
// TODO: replace all get/save functions with Supabase queries

const ARTICLES_KEY = "parsglass_articles_v1";

export interface ArticleBlock {
  kind: "text" | "image";
  value?: string;   // for kind === "text"
  imageId?: string; // for kind === "image"
  alt?: string;
}

export type Article = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  excerpt: string;
  body: string;
  coverUrl?: string;
  coverImageId?: string;
  blocks: ArticleBlock[];
  published?: boolean;
  publishedAt?: string;
  sortIndex?: number;
};

function ls<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function getArticles(): Article[] {
  // TODO: replace with Supabase query
  return ls<Article[]>(ARTICLES_KEY, []);
}

export function getArticle(id: string): Article | null {
  return getArticles().find((a) => a.id === id) ?? null;
}

export function saveArticles(list: Article[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(ARTICLES_KEY, JSON.stringify(list));
  window.dispatchEvent(new Event("admin-updated"));
}

/** Seed a few demo articles if none exist yet (idempotent). */
export function seedDemoArticles(): void {
  if (typeof window === "undefined") return;
  if (getArticles().length > 0) return;
  const demos: Article[] = [
    {
      id: "demo-1",
      slug: "glass-types-guide",
      title: "راهنمای انواع گلس موبایل",
      summary: "تفاوت گلس‌های مختلف را بشناسید و بهترین انتخاب را داشته باشید.",
      excerpt: "تفاوت گلس‌های مختلف را بشناسید.",
      body: "",
      coverImageId: "",
      blocks: [
        {
          kind: "text",
          value:
            "گلس‌های موبایل در انواع مختلفی از جمله گلس شیشه‌ای، گلس سرامیکی و فیلم‌های نانو تولید می‌شوند. هر کدام ویژگی‌های خاص خود را دارند.",
        },
      ],
      published: true,
      publishedAt: new Date().toISOString(),
      sortIndex: 0,
    },
    {
      id: "demo-2",
      slug: "screen-protector-care",
      title: "نگه‌داری از محافظ صفحه",
      summary: "با رعایت چند نکته ساده عمر گلس موبایل خود را افزایش دهید.",
      excerpt: "نکات مراقبت از گلس موبایل.",
      body: "",
      coverImageId: "",
      blocks: [
        {
          kind: "text",
          value:
            "برای افزایش عمر گلس موبایل از تمیز کردن آن با دستمال نرم و خشک استفاده کنید. از قرار دادن موبایل در کنار اشیاء تیز خودداری نمایید.",
        },
      ],
      published: true,
      publishedAt: new Date().toISOString(),
      sortIndex: 1,
    },
  ];
  saveArticles(demos);
}
