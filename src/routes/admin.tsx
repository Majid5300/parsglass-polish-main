import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useRef } from "react";
import { toast } from "sonner";
import {
  ArrowRight,
  LayoutDashboard,
  ListChecks,
  ClipboardList,
  Boxes,
  Database,
  Users,
  Settings,
  Tag,
  Check,
  X,
  Copy,
  Trash2,
  ChevronDown,
  Plus,
  Search,
  Upload,
  GripVertical,
  AlertTriangle,
  TrendingUp,
  ShoppingBag,
  Wallet,
  UserPlus,
  Mail,
  Bell,
  Send,
  FileText,
  Image as ImageIcon,
  Eye,
  EyeOff,
  BarChart3,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import {
  getPendingInvoices,
  removePendingInvoice,
  STATUS_LABEL,
  STATUS_COLOR,
  persianDateTime,
  type PendingInvoice,
} from "@/lib/orders";
import {
  MODEL_CATEGORIES,
  applyProductOrder,
  splitModelTokens,
  type PriceAdjustment,
} from "@/lib/admin-store";
import {
  getApiSettings,
  saveApiSettings,
  testOtpConnection,
  testZarinpalConnection,
  type ApiSettingsView as ApiSettings,
} from "@/lib/api-settings";
import { useCurrentUser } from "@/lib/api/hooks/use-current-user";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  modelsApi, productsApi, usersApi, ordersApi, discountsApi,
  notificationsApi, glassFinderApi, settingsApi, bannersApi,
  newModelsRowsApi, whyUsApi, faqApi, articlesApi, uploadsApi,
} from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";
import { GLASS_TYPES } from "@/data/glass-types";
import { CropperModal, readFileAsDataUrl, type AspectKey } from "@/components/admin/CropperModal";
import type {
  Model as ModelEntry,
  Product as AdminProduct,
  SiteSettings,
  Banner,
  NewModelsRow,
  WhyUsItem,
  FaqItem,
  DiscountCode,
  DiscountRedemption,
  Order,
  Notification,
  Article,
  UploadedFile,
  ContactSettings,
  ContactChannel,
} from "@/lib/api/types";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "پنل مدیریت | پارس گلس" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AdminPage,
});

type SectionId =
  | "dashboard"
  | "orders"
  | "manage-orders"
  | "groups"
  | "products"
  | "display-order"
  | "models"
  | "partners"
  | "settings"
  | "articles"
  | "discounts"
  | "special-messages"
  | "notifications-admin"
  | "glass-finder-stats";

const SECTIONS: { id: SectionId; label: string; icon: any }[] = [
  { id: "dashboard", label: "داشبورد", icon: LayoutDashboard },
  { id: "orders", label: "پیگیری سفارشات", icon: ListChecks },
  { id: "manage-orders", label: "مدیریت سفارشات", icon: ClipboardList },
  { id: "models", label: "دیتابیس سایت", icon: Database },
  { id: "glass-finder-stats", label: "آمار گلس فایندر", icon: BarChart3 },
  { id: "partners", label: "مدیریت همکاران", icon: Users },
  { id: "articles", label: "مدیریت مقالات", icon: FileText },
  { id: "settings", label: "تنظیمات سایت", icon: Settings },
];

const PRODUCTS_SECTIONS: { id: SectionId; label: string; icon: any }[] = [
  { id: "groups", label: "مدیریت گروه‌ها", icon: Tag },
  { id: "products", label: "مدیریت محصولات", icon: Boxes },
  { id: "display-order", label: "ترتیب نمایش", icon: GripVertical },
];

const COLLAB_SECTIONS: { id: SectionId; label: string; icon: any }[] = [
  { id: "special-messages", label: "پیام‌های خاص", icon: Mail },
  { id: "discounts", label: "کدهای تخفیف", icon: Tag },
  { id: "notifications-admin", label: "مدیریت اعلان‌ها", icon: Bell },
];

function fmt(n: number) {
  return n.toLocaleString("en-US");
}

function todayFa(): string {
  return new Intl.DateTimeFormat("fa-IR-u-nu-latn", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/* ─────────────────────────── AdminPage ─────────────────────────── */

function AdminPage() {
  const navigate = useNavigate();
  const [section, setSection] = useState<SectionId>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collabOpen, setCollabOpen] = useState(false);
  const [productsOpen, setProductsOpen] = useState(true);
  const [bellOpen, setBellOpen] = useState(false);

  const { user: meUser, isLoading: meLoading, isFetching: meFetching } = useCurrentUser();
  useEffect(() => {
    // Wait until any in-flight /auth/me request settles before deciding.
    // isLoading alone is false during a background refetch (e.g. right after
    // login when the query was previously in an error state), which used to
    // cause the admin page to flash and bounce back to the login screen.
    if (meLoading || meFetching) return;
    if (!meUser || meUser.role !== "admin") {
      navigate({ to: "/auth", search: {} } as any);
    }
  }, [meLoading, meFetching, meUser, navigate]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as SectionId | undefined;
      if (detail) setSection(detail);
    };
    window.addEventListener("admin-goto", handler);
    return () => window.removeEventListener("admin-goto", handler);
  }, []);

  return (
    <div dir="rtl" className="min-h-screen pb-24">
      <header className="sticky top-0 z-40 w-full">
        <div className="glass-strong border-b border-white/10">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
            <Link
              to="/"
              className="flex h-9 w-9 items-center justify-center rounded-xl glass hover:bg-white/10"
            >
              <ArrowRight className="h-5 w-5 rotate-180" />
            </Link>
            <h1 className="text-base font-extrabold" style={{ color: "#0ea5e9" }}>
              پنل مدیریت
            </h1>
            <div className="flex items-center gap-2">
              <AdminBell open={bellOpen} setOpen={setBellOpen} />
              <button
                onClick={() => setSidebarOpen(true)}
                className="rounded-xl glass px-3 py-1.5 text-xs font-bold hover:bg-white/10 lg:hidden"
              >
                منو
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl gap-4 px-3 py-4 lg:px-4">
        <aside className="hidden w-60 shrink-0 lg:block">
          <nav className="sticky top-20 rounded-2xl border border-white/10 bg-slate-950/90 p-2 backdrop-blur">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                onClick={() => setSection(s.id)}
                className={`mb-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-right text-xs font-bold transition ${
                  section === s.id
                    ? "bg-sky-500/20 text-sky-300"
                    : "text-foreground/80 hover:bg-white/5"
                }`}
              >
                <s.icon className="h-4 w-4" />
                {s.label}
              </button>
            ))}
            <ProductsGroup
              section={section}
              setSection={setSection}
              open={productsOpen}
              setOpen={setProductsOpen}
            />
            <CollabGroup
              section={section}
              setSection={setSection}
              open={collabOpen}
              setOpen={setCollabOpen}
            />
          </nav>
        </aside>

        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-black/60" onClick={() => setSidebarOpen(false)} />
            <aside className="absolute right-0 top-0 h-full w-72 border-l border-white/10 bg-slate-950/95 p-3 backdrop-blur">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-extrabold">پنل مدیریت</span>
                <button onClick={() => setSidebarOpen(false)} className="rounded-lg p-1 hover:bg-white/10">
                  <X className="h-5 w-5" />
                </button>
              </div>
              {SECTIONS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => { setSection(s.id); setSidebarOpen(false); }}
                  className={`mb-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-right text-xs font-bold transition ${
                    section === s.id
                      ? "bg-sky-500/20 text-sky-300"
                      : "text-foreground/80 hover:bg-white/5"
                  }`}
                >
                  <s.icon className="h-4 w-4" />
                  {s.label}
                </button>
              ))}
              <ProductsGroup
                section={section}
                setSection={(id) => { setSection(id); setSidebarOpen(false); }}
                open={productsOpen}
                setOpen={setProductsOpen}
              />
              <CollabGroup
                section={section}
                setSection={(id) => { setSection(id); setSidebarOpen(false); }}
                open={collabOpen}
                setOpen={setCollabOpen}
              />
            </aside>
          </div>
        )}

        <main className="min-w-0 flex-1">
          {section === "dashboard" && <DashboardSection />}
          {section === "orders" && <OrdersTrackingSection />}
          {section === "manage-orders" && <ManageOrdersSection />}
          {section === "groups" && <GroupsSection />}
          {section === "products" && <ProductsSection />}
          {section === "display-order" && <DisplayOrderSection />}
          {section === "models" && <ModelsSection />}
          {section === "partners" && <PartnersSection />}
          {section === "articles" && <ArticlesAdminSection />}
          {section === "settings" && <SettingsSection />}
          {section === "discounts" && <DiscountsSection />}
          {section === "special-messages" && <SpecialMessagesSection />}
          {section === "notifications-admin" && <NotificationsAdminSection />}
          {section === "glass-finder-stats" && <GlassFinderStatsSection />}
        </main>
      </div>
    </div>
  );
}

/* ── Navigation groups ── */

function AdminBell({ open, setOpen }: { open: boolean; setOpen: (v: boolean) => void }) {
  const { data: notifs = [] } = useQuery({
    queryKey: queryKeys.notifications.all,
    queryFn: () => notificationsApi.list(),
    refetchInterval: 30000,
  });
  const qc = useQueryClient();
  const markRead = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.notifications.all }),
  });
  const unread = notifs.filter((n) => !n.read).length;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="relative rounded-xl glass p-2 hover:bg-white/10"
        aria-label="اعلان‌ها"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -top-1 -left-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white tabular-nums">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div
          className="absolute left-0 top-12 z-50 w-80 rounded-2xl border border-white/15 bg-slate-950/95 text-foreground p-2 shadow-2xl backdrop-blur"
          onMouseLeave={() => setOpen(false)}
        >
          <div className="mb-2 flex items-center justify-between px-2 pt-1">
            <span className="text-xs font-extrabold">اعلان‌ها</span>
          </div>
          <ul className="max-h-80 space-y-1 overflow-y-auto">
            {notifs.length === 0 && (
              <li className="py-6 text-center text-[11px] text-muted-foreground">اعلانی نیست</li>
            )}
            {notifs.slice(0, 30).map((n) => (
              <li
                key={n.id}
                onClick={() => markRead.mutate(n.id)}
                className={`cursor-pointer rounded-lg p-2 text-[11px] ${n.read ? "bg-white/5" : "bg-sky-500/20"}`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-foreground">{n.title}</span>
                  <span className="text-[9px] text-foreground/70">{persianDateTime(n.createdAt)}</span>
                </div>
                <p className="mt-1 text-foreground/80">{n.body}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function CollabGroup({
  section,
  setSection,
  open,
  setOpen,
}: {
  section: SectionId;
  setSection: (id: SectionId) => void;
  open: boolean;
  setOpen: (v: boolean) => void;
}) {
  const childActive = COLLAB_SECTIONS.some((s) => s.id === section);
  return (
    <div>
      <button
        onClick={() => setOpen(!open)}
        className={`mb-1 flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-right text-xs font-bold transition ${
          childActive ? "bg-sky-500/10 text-sky-300" : "text-foreground/80 hover:bg-white/5"
        }`}
      >
        <span className="flex items-center gap-2">
          <Send className="h-4 w-4" />
          ارتباط با همکاران
        </span>
        <ChevronDown className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="mb-1 mr-2 space-y-1 border-r border-white/10 pr-2">
          {COLLAB_SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => setSection(s.id)}
              className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-right text-xs font-bold transition ${
                section === s.id
                  ? "bg-sky-500/20 text-sky-300"
                  : "text-foreground/80 hover:bg-white/5"
              }`}
            >
              <s.icon className="h-4 w-4" />
              {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ProductsGroup({
  section,
  setSection,
  open,
  setOpen,
}: {
  section: SectionId;
  setSection: (id: SectionId) => void;
  open: boolean;
  setOpen: (v: boolean) => void;
}) {
  const childActive = PRODUCTS_SECTIONS.some((s) => s.id === section);
  return (
    <div>
      <button
        onClick={() => setOpen(!open)}
        className={`mb-1 flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-right text-xs font-bold transition ${
          childActive ? "bg-sky-500/10 text-sky-300" : "text-foreground/80 hover:bg-white/5"
        }`}
      >
        <span className="flex items-center gap-2">
          <Boxes className="h-4 w-4" />
          محصولات
        </span>
        <ChevronDown className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="mb-1 mr-2 space-y-1 border-r border-white/10 pr-2">
          {PRODUCTS_SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => setSection(s.id)}
              className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-right text-xs font-bold transition ${
                section === s.id
                  ? "bg-sky-500/20 text-sky-300"
                  : "text-foreground/80 hover:bg-white/5"
              }`}
            >
              <s.icon className="h-4 w-4" />
              {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────── Groups Section ─────────────────────────── */

function GroupsSection() {
  const qc = useQueryClient();
  const { data: settings } = useQuery({ queryKey: queryKeys.settings.all, queryFn: settingsApi.get });
  const [draft, setDraft] = useState("");
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [editVal, setEditVal] = useState("");

  const updateSettings = useMutation({
    mutationFn: (input: Partial<SiteSettings>) => settingsApi.update(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.settings.all }),
    onError: () => toast.error("خطا در ذخیره"),
  });

  const groups = settings?.groups ?? [];

  function add() {
    const v = draft.trim();
    if (!v) return;
    if (groups.includes(v)) { toast.error("این گروه قبلاً اضافه شده"); return; }
    updateSettings.mutate({ groups: [...groups, v] });
    setDraft("");
  }
  function del(name: string) {
    updateSettings.mutate({ groups: groups.filter((g) => g !== name) });
  }
  function saveEdit() {
    if (editIdx === null) return;
    const v = editVal.trim();
    if (!v) return;
    const arr = [...groups];
    arr[editIdx] = v;
    updateSettings.mutate({ groups: arr });
    setEditIdx(null);
  }

  return (
    <div className="space-y-4 text-xs">
      <h2 className="text-lg font-extrabold">مدیریت گروه‌ها</h2>
      <p className="text-muted-foreground">
        گروه‌ها قبل از محصولات تعریف می‌شوند. هر محصول هنگام تعریف به یک گروه اختصاص می‌یابد.
      </p>
      <div className="flex gap-2 rounded-2xl glass-strong p-3">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="نام گروه (مثلاً: شفاف)"
          className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2"
        />
        <button onClick={add} className="flex items-center gap-1 rounded-lg btn-primary-gradient px-3 py-2 font-extrabold">
          <Plus className="h-3.5 w-3.5" /> افزودن
        </button>
      </div>
      <ul className="space-y-2">
        {groups.length === 0 && (
          <li className="py-8 text-center text-muted-foreground">گروهی ثبت نشده</li>
        )}
        {groups.map((g, i) => (
          <li key={g + i} className="flex items-center gap-2 rounded-2xl glass-strong p-3">
            {editIdx === i ? (
              <>
                <input
                  value={editVal}
                  onChange={(e) => setEditVal(e.target.value)}
                  className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5"
                />
                <button onClick={saveEdit} className="rounded-lg btn-primary-gradient px-3 py-1.5 font-extrabold">
                  ذخیره
                </button>
                <button onClick={() => setEditIdx(null)} className="rounded-lg bg-white/5 px-3 py-1.5 hover:bg-white/10">
                  انصراف
                </button>
              </>
            ) : (
              <>
                <span className="flex-1 font-bold">گلس {g}</span>
                <button
                  onClick={() => { setEditIdx(i); setEditVal(g); }}
                  className="rounded-lg bg-white/5 px-3 py-1.5 hover:bg-white/10"
                >
                  ویرایش
                </button>
                <button onClick={() => del(g)} className="rounded-lg bg-red-500/20 p-2 text-red-300 hover:bg-red-500/30">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ─────────────────────────── Dashboard Section ─────────────────────────── */

type Range = "day" | "week" | "month" | "year";

function DashboardSection() {
  const { data: orders = [] } = useQuery({
    queryKey: queryKeys.orders.all,
    queryFn: () => ordersApi.list(),
  });
  const { data: users = [] } = useQuery({ queryKey: queryKeys.users.all, queryFn: usersApi.list });
  const { data: products = [] } = useQuery({ queryKey: queryKeys.products.all, queryFn: productsApi.list });
  const { data: allModels = [] } = useQuery({ queryKey: queryKeys.models.all, queryFn: () => modelsApi.list() });
  const { data: settings } = useQuery({ queryKey: queryKeys.settings.all, queryFn: settingsApi.get });

  const [range, setRange] = useState<Range>("month");
  const [profitRange, setProfitRange] = useState<Range>("month");
  const [showUnits, setShowUnits] = useState(false);
  const [drilldownType, setDrilldownType] = useState<string | null>(null);
  const [bucketOpen, setBucketOpen] = useState<number | null>(null);

  const confirmed = orders.filter((o) => o.status !== "pending" && o.status !== "cancelled");

  const { buckets, totalUnits, totalSales, unitsByType, modelsByType, bucketOrders } = useMemo(() => {
    const now = new Date();
    const buckets: { label: string; sales: number }[] = [];
    const bucketOrders: Order[][] = [];
    const fmtNum = (n: number) => String(n).padStart(2, "0");
    if (range === "day") {
      for (let h = 0; h < 24; h += 2) { buckets.push({ label: fmtNum(h), sales: 0 }); bucketOrders.push([]); }
    } else if (range === "week") {
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now); d.setDate(d.getDate() - i);
        buckets.push({ label: fmtNum(d.getDate()), sales: 0 }); bucketOrders.push([]);
      }
    } else if (range === "month") {
      for (let i = 0; i < 4; i++) { buckets.push({ label: `هفته ${i + 1}`, sales: 0 }); bucketOrders.push([]); }
    } else {
      const months = ["فر", "ار", "خر", "تی", "مر", "شه", "مه", "آب", "آذ", "دی", "به", "اس"];
      for (const m of months) { buckets.push({ label: m, sales: 0 }); bucketOrders.push([]); }
    }

    let totalUnits = 0;
    const unitsByType: Record<string, number> = {};
    const modelsByType: Record<string, Record<string, number>> = {};

    for (const o of confirmed) {
      const d = new Date(o.createdAt);
      let idx = -1;
      if (range === "day") {
        if (d.toDateString() === now.toDateString()) idx = Math.floor(d.getHours() / 2);
      } else if (range === "week") {
        const diff = Math.floor((now.getTime() - d.getTime()) / 86400000);
        if (diff >= 0 && diff < 7) idx = 6 - diff;
      } else if (range === "month") {
        if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear())
          idx = Math.min(3, Math.floor((d.getDate() - 1) / 7));
      } else {
        if (d.getFullYear() === now.getFullYear()) idx = d.getMonth();
      }
      if (idx >= 0 && idx < buckets.length) {
        buckets[idx].sales += o.total;
        bucketOrders[idx].push(o);
        const units = o.items.reduce((s, it) => s + it.quantity, 0);
        totalUnits += units;
        for (const it of o.items) {
          unitsByType[it.productId] = (unitsByType[it.productId] || 0) + it.quantity;
          modelsByType[it.productId] = modelsByType[it.productId] || {};
          modelsByType[it.productId][it.modelId] = (modelsByType[it.productId][it.modelId] || 0) + it.quantity;
        }
      }
    }
    const totalSales = buckets.reduce((s, b) => s + b.sales, 0);
    return { buckets, totalUnits, totalSales, unitsByType, modelsByType, bucketOrders };
  }, [confirmed, range]);

  const netProfit = useMemo(() => {
    const now = new Date();
    const productMap = new Map(products.map((p) => [p.id, p]));
    let profit = 0;
    for (const o of confirmed) {
      const d = new Date(o.createdAt);
      let inRange = false;
      if (profitRange === "day") inRange = d.toDateString() === now.toDateString();
      else if (profitRange === "week") {
        const diff = Math.floor((now.getTime() - d.getTime()) / 86400000);
        inRange = diff >= 0 && diff < 7;
      } else if (profitRange === "month") {
        inRange = d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      } else {
        inRange = d.getFullYear() === now.getFullYear();
      }
      if (!inRange) continue;
      for (const it of o.items) {
        const p: any = productMap.get(it.productId);
        if (!p) continue;
        profit += ((p.salePrice ?? 0) - (p.purchasePrice ?? 0)) * it.quantity;
      }
    }
    return profit;
  }, [confirmed, products, profitRange]);

  // KPI Cards
  const now = new Date();
  const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const newThisMonth = users.filter((u) => new Date(u.joinedAt) >= startMonth).length;
  const isToday = (iso: string) => new Date(iso).toDateString() === now.toDateString();
  const todaysOrders = confirmed.filter((o) => isToday(o.createdAt));
  const todaySales = todaysOrders.reduce((s, o) => s + o.total, 0);

  const kpiCards = [
    { label: "مجموع کاربران", value: fmt(users.length), icon: Users, color: "text-sky-300 bg-sky-500/15" },
    { label: "کاربر جدید این ماه", value: fmt(newThisMonth), icon: UserPlus, color: "text-emerald-300 bg-emerald-500/15" },
    { label: "سفارش‌های امروز", value: fmt(todaysOrders.length), icon: ShoppingBag, color: "text-orange-300 bg-orange-500/15" },
    { label: "فروش امروز (ت)", value: fmt(todaySales), icon: Wallet, color: "text-violet-300 bg-violet-500/15" },
  ];

  // Low stock
  const threshold = settings?.lowStockThreshold ?? 5;
  const qc = useQueryClient();
  const updateThreshold = useMutation({
    mutationFn: (v: number) => settingsApi.update({ lowStockThreshold: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.settings.all }),
  });
  const lowStockRows = useMemo(() => {
    const out: { productName: string; modelName: string; inv: number }[] = [];
    for (const p of products) {
      for (const m of p.models || []) {
        if (m.inventory < threshold) {
          const mod = allModels.find((x) => x.id === m.modelId);
          out.push({ productName: p.name || "بی‌نام", modelName: mod?.name || m.modelId, inv: m.inventory });
        }
      }
    }
    return out.sort((a, b) => a.inv - b.inv).slice(0, 8);
  }, [products, allModels, threshold]);

  const [thresholdInput, setThresholdInput] = useState<string>(String(threshold));
  useEffect(() => { setThresholdInput(String(threshold)); }, [threshold]);

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-extrabold">داشبورد</h2>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {kpiCards.map((c) => (
          <div key={c.label} className="rounded-2xl glass-strong p-3">
            <div className="flex items-center justify-between gap-2">
              <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${c.color}`}>
                <c.icon className="h-4 w-4" />
              </span>
              <div className="text-right">
                <div className="text-[10px] text-muted-foreground">{c.label}</div>
                <div className="text-base font-extrabold tabular-nums">{c.value}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Low Stock */}
      <div className="rounded-2xl glass-strong p-3">
        <div className="mb-2 flex items-center gap-2 text-xs">
          <AlertTriangle className="h-4 w-4 text-yellow-300" />
          <span className="font-extrabold">کم‌موجودی (کمتر از {threshold})</span>
          <span className="rounded-full bg-yellow-500/15 px-2 py-0.5 text-[10px] text-yellow-300 tabular-nums">
            {lowStockRows.length}
          </span>
          <div className="ms-auto flex items-center gap-1">
            <span className="text-[10px] text-muted-foreground">آستانه:</span>
            <input
              type="number"
              min={1}
              value={thresholdInput}
              onChange={(e) => setThresholdInput(e.target.value)}
              onBlur={() => {
                const v = Math.max(1, parseInt(thresholdInput || "5", 10) || 5);
                setThresholdInput(String(v));
                updateThreshold.mutate(v);
              }}
              className="w-14 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-center text-[11px] tabular-nums"
            />
          </div>
        </div>
        {lowStockRows.length === 0 ? (
          <p className="py-3 text-center text-[11px] text-muted-foreground">موردی نیست</p>
        ) : (
          <ul className="divide-y divide-white/5">
            {lowStockRows.map((r, i) => (
              <li key={i}>
                <a
                  href="#"
                  onClick={(e) => { e.preventDefault(); window.dispatchEvent(new CustomEvent("admin-goto", { detail: "products" })); }}
                  className="flex items-center justify-between gap-2 py-2 text-[11px] hover:bg-white/5"
                >
                  <span className="rounded-md bg-red-500/15 px-2 py-0.5 text-red-300 tabular-nums">
                    موجودی: {r.inv}
                  </span>
                  <span className="flex-1 truncate text-left" dir="ltr">{r.modelName}</span>
                  <span className="font-bold">{r.productName}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Recent orders */}
      <div className="rounded-2xl glass-strong p-3">
        <div className="mb-2 text-xs font-extrabold">آخرین سفارش‌ها</div>
        {orders.length === 0 ? (
          <p className="py-3 text-center text-[11px] text-muted-foreground">سفارشی ثبت نشده</p>
        ) : (
          <ul className="divide-y divide-white/5">
            {orders.slice(0, 5).map((o) => (
              <li key={o.id} className="grid grid-cols-4 items-center gap-2 py-2 text-[11px]">
                <span className="font-extrabold text-sky-300">{o.id.slice(0, 8)}</span>
                <span className="tabular-nums">{fmt(o.total)} ت</span>
                <span className="text-muted-foreground">{persianDateTime(o.createdAt).split(" - ")[0]}</span>
                <span className={`justify-self-end rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                  o.status === "cancelled"
                    ? "bg-red-500/15 text-red-300 border-red-400/30"
                    : STATUS_COLOR[o.status as keyof typeof STATUS_COLOR] ?? "bg-white/5 text-white/50"
                }`}>
                  {o.status === "cancelled" ? "رد شده" : STATUS_LABEL[o.status as keyof typeof STATUS_LABEL] ?? o.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Sales chart */}
      <div className="border-t border-white/10 pt-3">
        <h3 className="mb-2 text-sm font-extrabold">نمودار فروش</h3>
      </div>
      <div className="flex flex-wrap gap-2">
        {(["day", "week", "month", "year"] as Range[]).map((r) => (
          <button
            key={r}
            onClick={() => setRange(r)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              range === r ? "bg-sky-500/20 text-sky-300" : "glass text-foreground/70 hover:bg-white/10"
            }`}
          >
            {r === "day" ? "روزانه" : r === "week" ? "هفتگی" : r === "month" ? "ماهانه" : "سالانه"}
          </button>
        ))}
      </div>
      <div className="rounded-2xl glass-strong p-4">
        <div className="mb-2 flex items-baseline justify-between">
          <span className="text-xs text-muted-foreground">مجموع فروش</span>
          <span className="text-lg font-extrabold text-price tabular-nums">
            {fmt(totalSales)} <span className="text-[10px] text-muted-foreground">تومان</span>
          </span>
        </div>
        <div className="mt-4 h-56 w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={buckets.map((b, i) => ({ label: b.label, sales: b.sales, idx: i }))} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
              <XAxis dataKey="label" tick={{ fill: "rgba(255,255,255,0.55)", fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 9 }} axisLine={false} tickLine={false} width={48} tickFormatter={(v) => fmt(v)} />
              <Tooltip
                cursor={{ fill: "rgba(56,189,248,0.12)" }}
                contentStyle={{
                  background: "linear-gradient(135deg, rgba(15,23,42,0.98), rgba(30,41,59,0.98))",
                  border: "1px solid rgba(56,189,248,0.35)",
                  borderRadius: 14,
                  fontSize: 12,
                  color: "#e2e8f0",
                  padding: "10px 14px",
                  boxShadow: "0 10px 30px -10px rgba(14,165,233,0.45)",
                  fontFamily: "inherit",
                }}
                itemStyle={{ color: "#e0f2fe", fontWeight: 700 }}
                formatter={(v: any) => [`${fmt(Number(v) || 0)} تومان`, "فروش"]}
                labelStyle={{ color: "#7dd3fc", fontWeight: 800, marginBottom: 4 }}
              />
              <Bar dataKey="sales" radius={[8, 8, 0, 0]} cursor="pointer" onClick={(d: any) => {
                const i = d?.payload?.idx;
                if (typeof i === "number" && bucketOrders[i]?.length > 0) setBucketOpen(i);
              }}>
                {buckets.map((_, i) => (
                  <Cell key={i} fill={bucketOrders[i]?.length > 0 ? "url(#gBar)" : "rgba(148,163,184,0.25)"} />
                ))}
              </Bar>
              <defs>
                <linearGradient id="gBar" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#818cf8" />
                  <stop offset="100%" stopColor="#0ea5e9" />
                </linearGradient>
              </defs>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {bucketOpen !== null && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black p-4" onClick={() => setBucketOpen(null)}>
          <div dir="rtl" onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-2xl modal-opaque p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-extrabold">سفارش‌های بازه «{buckets[bucketOpen].label}»</h3>
              <button onClick={() => setBucketOpen(null)} className="rounded-lg p-1 hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="max-h-80 space-y-2 overflow-y-auto">
              {bucketOrders[bucketOpen].map((o) => (
                <li key={o.id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-2 text-[11px]">
                  <span className="font-extrabold text-sky-300">{o.id.slice(0, 8)}</span>
                  <span className="tabular-nums">{fmt(o.total)} ت</span>
                  <span className="ms-auto text-muted-foreground">{persianDateTime(o.createdAt)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Net Profit summary */}
      <div className="rounded-2xl glass-strong p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-muted-foreground">سود خالص</span>
          <div className="flex flex-wrap gap-1.5">
            {(["day", "week", "month", "year"] as Range[]).map((r) => (
              <button
                key={r}
                onClick={() => setProfitRange(r)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  profitRange === r ? "bg-emerald-500/20 text-emerald-300" : "bg-white/5 text-foreground/60 hover:bg-white/10"
                }`}
              >
                {r === "day" ? "روزانه" : r === "week" ? "هفتگی" : r === "month" ? "ماهانه" : "سالانه"}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] text-muted-foreground">(قیمت فروش − قیمت خرید) × تعداد</span>
          <span className={`text-lg font-extrabold tabular-nums ${netProfit >= 0 ? "text-emerald-400" : "text-red-400"}`}>
            {fmt(netProfit)} <span className="text-[10px] text-muted-foreground">تومان</span>
          </span>
        </div>
      </div>

      <button
        onClick={() => setShowUnits((v) => !v)}
        className="flex w-full items-center justify-between rounded-2xl glass-strong p-4 text-right hover:bg-white/5"
      >
        <span className="text-xs text-muted-foreground">مجموع گلس‌های فروخته شده</span>
        <span className="flex items-center gap-2 text-lg font-extrabold tabular-nums">
          {fmt(totalUnits)}
          <ChevronDown className={`h-4 w-4 transition ${showUnits ? "rotate-180" : ""}`} />
        </span>
      </button>
      {showUnits && (
        <div className="space-y-2 rounded-2xl glass p-3">
          {Object.keys(unitsByType).length === 0 && (
            <p className="py-4 text-center text-xs text-muted-foreground">داده‌ای موجود نیست</p>
          )}
          {Object.entries(unitsByType).map(([pid, count]) => {
            const prod = products.find((p) => p.id === pid);
            return (
              <div key={pid} className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => setDrilldownType(drilldownType === pid ? null : pid)}
                    className="rounded-lg bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-300 hover:bg-sky-500/25"
                  >
                    ریز جزئیات
                  </button>
                  <div className="text-right">
                    <div className="text-sm font-extrabold">{prod?.name ?? pid}</div>
                    <div className="text-[11px] text-muted-foreground tabular-nums">{fmt(count)} عدد</div>
                  </div>
                </div>
                {drilldownType === pid && (
                  <div className="mt-3 space-y-1 border-t border-white/10 pt-3">
                    {Object.entries(modelsByType[pid] || {}).map(([mid, c]) => {
                      const mod = allModels.find((m) => m.id === mid);
                      return (
                        <div key={mid} className="flex items-center justify-between text-xs">
                          <span className="tabular-nums text-muted-foreground">×{c}</span>
                          <span dir="ltr">{mod?.name ?? mid}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────── Orders Tracking Section ─────────────────────────── */

function InvoiceBreakdown({ order }: { order: Order }) {
  return (
    <div className="space-y-3">
      {(order.items ?? []).map((it, idx) => (
        <div key={idx} className="rounded-xl border border-white/10 bg-white/5 p-3">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="tabular-nums text-price font-extrabold">{fmt(it.quantity * it.unitPrice)} ت</span>
            <span className="font-extrabold">
              محصول <span className="text-muted-foreground">({it.quantity})</span>
            </span>
          </div>
          <div dir="ltr" className="flex items-center justify-between gap-2 text-[11px]">
            <span className="flex-1 truncate text-left">{it.modelId}</span>
            <span className="tabular-nums text-muted-foreground">×{it.quantity}</span>
            <span className="tabular-nums text-price">{fmt(it.quantity * it.unitPrice)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function OrdersTrackingSection() {
  const qc = useQueryClient();
  const { data: orders = [] } = useQuery({
    queryKey: queryKeys.orders.all,
    queryFn: () => ordersApi.list(),
    refetchInterval: 30000,
  });
  const [pendings, setPendings] = useState<PendingInvoice[]>([]);
  type TabId = "pending" | "paid" | "shipped" | "delivered" | "rejected" | "awaiting";
  const [tab, setTab] = useState<TabId>("pending");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [trackingInput, setTrackingInput] = useState("");
  const [trackingEditId, setTrackingEditId] = useState<string | null>(null);

  useEffect(() => {
    const r = () => setPendings(getPendingInvoices());
    r();
    window.addEventListener("orders-updated", r);
    return () => window.removeEventListener("orders-updated", r);
  }, []);

  const updateStatus = useMutation({
    mutationFn: ({ id, status, trackingCode }: { id: string; status: Order["status"]; trackingCode?: string }) =>
      ordersApi.updateStatus(id, status, trackingCode),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.orders.all });
      toast.success("✓ ذخیره شد");
      setTrackingEditId(null);
    },
    onError: () => toast.error("خطا در ذخیره"),
  });

  const pending = orders.filter((o) => o.status === "pending");
  const rejected = orders.filter((o) => o.status === "cancelled");
  const statusFiltered = (s: Order["status"]) => orders.filter((o) => o.status === s);

  type TopTab = "pending" | "processing" | "awaiting" | "rejected";
  const topTab: TopTab =
    tab === "pending" ? "pending"
    : tab === "awaiting" ? "awaiting"
    : tab === "rejected" ? "rejected"
    : "processing";

  const TOP_TABS: { id: TopTab; label: string; target: TabId }[] = [
    { id: "pending", label: "در انتظار تایید", target: "pending" },
    { id: "processing", label: "درحال انجام", target: "paid" },
    { id: "awaiting", label: "پرداخت نشده", target: "awaiting" },
    { id: "rejected", label: "رد شده", target: "rejected" },
  ];

  const SUB_TABS: { id: Order["status"]; label: string }[] = [
    { id: "paid", label: "تایید شده" },
    { id: "shipped", label: "در حال ارسال" },
    { id: "delivered", label: "تحویل داده شده" },
  ];

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-extrabold">پیگیری سفارشات</h2>
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-white/5 p-1 md:grid-cols-4">
        {TOP_TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.target)}
            className={`rounded-lg py-2 text-[11px] font-extrabold transition ${
              topTab === t.id ? "bg-sky-500/20 text-sky-300" : "text-muted-foreground hover:bg-white/5"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {topTab === "processing" && (
        <div dir="rtl" className="grid grid-cols-3 gap-1 rounded-xl border border-sky-400/20 bg-sky-500/5 p-1">
          {SUB_TABS.map((s) => (
            <button
              key={s.id}
              onClick={() => setTab(s.id as TabId)}
              className={`rounded-lg py-1.5 text-[10px] font-bold transition ${
                tab === s.id ? "bg-sky-500/30 text-sky-200" : "text-muted-foreground hover:bg-white/5"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {tab === "pending" && (
        <ul className="space-y-2">
          {pending.length === 0 && <li className="py-8 text-center text-xs text-muted-foreground">موردی نیست</li>}
          {pending.map((o) => (
            <li key={o.id} className="rounded-2xl glass-strong">
              <button
                onClick={() => setExpanded(expanded === o.id ? null : o.id)}
                className="w-full px-3 py-3 text-right text-[11px]"
              >
                <div className="grid grid-cols-3 items-center gap-2">
                  <span className="font-extrabold tabular-nums text-sky-300">{o.id.slice(0, 8)}</span>
                  <span className="tabular-nums">{fmt(o.total)} ت</span>
                  <span className="text-muted-foreground">{persianDateTime(o.createdAt)}</span>
                </div>
                <div className="mt-1.5 text-[10px] text-muted-foreground" dir="ltr">{o.userPhone}</div>
              </button>
              {expanded === o.id && (
                <div className="space-y-3 border-t border-white/10 p-3">
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => updateStatus.mutate({ id: o.id, status: "paid" as any })}
                      className="rounded-lg bg-emerald-500/20 px-3 py-1.5 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/30"
                    >
                      تایید
                    </button>
                    <button
                      onClick={() => updateStatus.mutate({ id: o.id, status: "cancelled" })}
                      className="rounded-lg bg-red-500/20 px-3 py-1.5 text-[11px] font-bold text-red-300 hover:bg-red-500/30"
                    >
                      رد کردن
                    </button>
                  </div>
                  {o.receiptUrl && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-muted-foreground">رسید پرداخت</div>
                      <a href={o.receiptUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border border-white/10 bg-black/20">
                        <img src={o.receiptUrl} alt="رسید پرداخت" className="max-h-72 w-full object-contain" />
                      </a>
                    </div>
                  )}
                  <InvoiceBreakdown order={o} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {(["paid", "shipped", "delivered"] as Order["status"][]).includes(tab as Order["status"]) && (
        <ul className="space-y-2">
          {statusFiltered(tab as Order["status"]).length === 0 && <li className="py-8 text-center text-xs text-muted-foreground">موردی نیست</li>}
          {statusFiltered(tab as Order["status"]).map((o) => (
            <li key={o.id} className="rounded-2xl glass-strong">
              <button
                onClick={() => setExpanded(expanded === o.id ? null : o.id)}
                className="w-full px-3 py-3 text-right text-[11px]"
              >
                <div className="grid grid-cols-3 items-center gap-2">
                  <span className="font-extrabold tabular-nums text-sky-300">{o.id.slice(0, 8)}</span>
                  <span className="tabular-nums">{fmt(o.total)} ت</span>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${STATUS_COLOR[o.status as keyof typeof STATUS_COLOR] ?? ""}`}>
                    {STATUS_LABEL[o.status as keyof typeof STATUS_LABEL] ?? o.status}
                  </span>
                </div>
                <div className="mt-1.5 text-[10px] text-muted-foreground">{persianDateTime(o.createdAt)}</div>
              </button>
              {expanded === o.id && (
                <div className="space-y-3 border-t border-white/10 p-3">
                  {o.trackingCode && (
                    <div className="rounded-lg bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-300">
                      کد رهگیری: <span dir="ltr" className="font-mono">{o.trackingCode}</span>
                    </div>
                  )}
                  {trackingEditId === o.id ? (
                    <div className="flex gap-2">
                      <input
                        value={trackingInput}
                        onChange={(e) => setTrackingInput(e.target.value)}
                        placeholder="کد رهگیری پستی"
                        dir="ltr"
                        className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs focus:outline-none"
                      />
                      <button
                        onClick={() => {
                          if (!trackingInput.trim()) { toast.error("کد رهگیری را وارد کنید"); return; }
                          updateStatus.mutate({ id: o.id, status: "shipped", trackingCode: trackingInput.trim() });
                        }}
                        className="rounded-lg bg-orange-500/20 px-3 py-2 text-[11px] font-bold text-orange-300"
                      >
                        ذخیره و ارسال
                      </button>
                    </div>
                  ) : (
                    o.status !== "delivered" && (
                      <button
                        onClick={() => {
                          if (o.status === "paid") { setTrackingEditId(o.id); setTrackingInput(o.trackingCode || ""); }
                          else updateStatus.mutate({ id: o.id, status: "delivered" });
                        }}
                        className="w-full rounded-lg btn-primary-gradient py-2 text-[11px] font-extrabold"
                      >
                        {o.status === "paid" ? "→ در حال ارسال" : "→ تحویل داده شده"}
                      </button>
                    )
                  )}
                  <InvoiceBreakdown order={o} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {tab === "rejected" && (
        <ul className="space-y-2">
          {rejected.length === 0 && <li className="py-8 text-center text-xs text-muted-foreground">موردی نیست</li>}
          {rejected.map((o) => (
            <li key={o.id} className="rounded-2xl glass-strong px-3 py-3">
              <div className="flex items-center justify-between">
                <div className="text-[11px] text-muted-foreground">{persianDateTime(o.createdAt)}</div>
                <div className="flex items-center gap-3 text-[11px]">
                  <span className="tabular-nums">{fmt(o.total)} ت</span>
                  <span className="font-extrabold text-sky-300">{o.id.slice(0, 8)}</span>
                </div>
              </div>
              <div className="mt-1.5 text-[10px] text-muted-foreground" dir="ltr">{o.userPhone}</div>
            </li>
          ))}
        </ul>
      )}

      {tab === "awaiting" && (
        <ul className="space-y-2">
          {pendings.length === 0 && <li className="py-8 text-center text-xs text-muted-foreground">موردی نیست</li>}
          {pendings.map((p) => (
            <li key={p.id} className="rounded-2xl glass-strong">
              <button
                onClick={() => setExpanded(expanded === p.id ? null : p.id)}
                className="w-full px-3 py-3 text-right text-[11px]"
              >
                <div className="grid grid-cols-3 items-center gap-2">
                  <span className="font-extrabold tabular-nums text-sky-300">{p.invoice}</span>
                  <span className="tabular-nums">{fmt(p.totalPrice)} ت</span>
                  <span className="text-muted-foreground">{persianDateTime(p.date)}</span>
                </div>
                {p.userPhone && <div className="mt-1.5 text-[10px] text-muted-foreground" dir="ltr">{p.userPhone}</div>}
              </button>
              {expanded === p.id && (
                <div className="space-y-3 border-t border-white/10 p-3">
                  <div className="flex justify-end">
                    <button
                      onClick={() => { removePendingInvoice(p.invoice); setPendings(getPendingInvoices()); toast.success("حذف شد"); }}
                      className="flex items-center gap-1 rounded-lg bg-red-500/20 px-3 py-1.5 text-[11px] font-bold text-red-300 hover:bg-red-500/30"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> حذف
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ─────────────────────────── Manage Orders ─────────────────────────── */

function ManageOrdersSection() {
  const qc = useQueryClient();
  const { data: orders = [] } = useQuery({ queryKey: queryKeys.orders.all, queryFn: () => ordersApi.list() });
  const [mode, setMode] = useState<"phone" | "id">("phone");
  const [q, setQ] = useState("");
  const [trackingEditId, setTrackingEditId] = useState<string | null>(null);
  const [trackingInput, setTrackingInput] = useState("");

  const updateStatus = useMutation({
    mutationFn: ({ id, status, trackingCode }: { id: string; status: Order["status"]; trackingCode?: string }) =>
      ordersApi.updateStatus(id, status, trackingCode),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.orders.all }); toast.success("✓ ذخیره شد"); setTrackingEditId(null); },
    onError: () => toast.error("خطا در ذخیره"),
  });

  const results = q
    ? mode === "phone"
      ? orders.filter((o) => o.userPhone?.includes(q))
      : orders.filter((o) => o.id.includes(q))
    : [];

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-extrabold">مدیریت سفارشات</h2>
      <div className="rounded-2xl glass-strong p-3">
        <div className="mb-2 flex gap-2">
          {([["phone", "شماره خریدار"], ["id", "شناسه سفارش"]] as const).map(([id, label]) => (
            <button key={id} onClick={() => setMode(id)}
              className={`rounded-lg px-3 py-1.5 text-[11px] font-bold ${mode === id ? "bg-sky-500/20 text-sky-300" : "glass text-muted-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={mode === "phone" ? "09xxxxxxxxx" : "شناسه سفارش"}
            className="w-full bg-transparent py-2.5 text-sm focus:outline-none"
            dir="ltr"
          />
        </div>
      </div>
      <ul className="space-y-2">
        {q && results.length === 0 && <li className="py-8 text-center text-xs text-muted-foreground">نتیجه‌ای یافت نشد</li>}
        {results.map((o) => (
          <li key={o.id} className="rounded-2xl glass-strong p-3 text-[11px]">
            <div className="mb-2 flex items-center justify-between">
              <span className={`rounded-full border px-2 py-0.5 ${STATUS_COLOR[o.status as keyof typeof STATUS_COLOR] ?? "border-white/20"}`}>
                {STATUS_LABEL[o.status as keyof typeof STATUS_LABEL] ?? o.status}
              </span>
              <span className="font-extrabold text-sky-300">{o.id.slice(0, 8)}</span>
            </div>
            <div className="mb-2 grid grid-cols-2 gap-2 text-muted-foreground">
              <span dir="ltr">{o.userPhone}</span>
              <span>{persianDateTime(o.createdAt)}</span>
            </div>
            <details className="mb-2">
              <summary className="cursor-pointer rounded-lg bg-white/5 px-3 py-1.5 text-[11px] font-bold text-sky-300">
                ریز جزئیات
              </summary>
              <div className="mt-2"><InvoiceBreakdown order={o} /></div>
            </details>
            {o.trackingCode && (
              <div className="mb-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-300">
                کد رهگیری: <span dir="ltr" className="font-mono">{o.trackingCode}</span>
              </div>
            )}
            {trackingEditId === o.id ? (
              <div className="flex gap-2">
                <input
                  value={trackingInput}
                  onChange={(e) => setTrackingInput(e.target.value)}
                  placeholder="کد رهگیری"
                  dir="ltr"
                  className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs focus:outline-none"
                />
                <button
                  onClick={() => updateStatus.mutate({ id: o.id, status: "shipped", trackingCode: trackingInput })}
                  className="rounded-lg bg-orange-500/20 px-3 py-2 text-[11px] font-bold text-orange-300"
                >
                  ذخیره و ارسال
                </button>
              </div>
            ) : (
              o.status !== "delivered" && o.status !== "cancelled" && (
                <button
                  onClick={() => {
                    if (o.status === "paid") { setTrackingEditId(o.id); setTrackingInput(o.trackingCode || ""); }
                    else if (o.status === "shipped") updateStatus.mutate({ id: o.id, status: "delivered" });
                  }}
                  className="w-full rounded-lg btn-primary-gradient py-2 text-[11px] font-extrabold"
                >
                  {o.status === "paid" ? "→ در حال ارسال" : "→ تحویل داده شده"}
                </button>
              )
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ─────────────────────────── Products Section ─────────────────────────── */

function CroppedImageUploader({
  aspectKey,
  label,
  uploadFolder,
  onUploaded,
}: {
  aspectKey: AspectKey;
  label: string;
  uploadFolder: "products" | "banners" | "logos" | "why-us" | "contact" | "trust" | "articles" | "misc";
  onUploaded: (url: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  return (
    <>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setSrc(await readFileAsDataUrl(f));
          if (fileRef.current) fileRef.current.value = "";
        }}
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={uploading}
        className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-white/15 py-3 text-xs text-muted-foreground hover:bg-white/5 disabled:opacity-50"
      >
        <Upload className="h-4 w-4" /> {label} ({aspectKey})
      </button>
      {src && (
        <CropperModal
          src={src}
          aspectKey={aspectKey}
          onCancel={() => setSrc(null)}
          onSave={(url) => {
            onUploaded(url);
            setSrc(null);
          }}
        />
      )}
    </>
  );
}

function ImageUrlPreview({ url, className = "h-10 w-10" }: { url?: string | null; className?: string }) {
  if (!url) return <div className={`${className} rounded bg-white/5`} />;
  return <img src={url} alt="" className={`${className} rounded object-cover`} />;
}

function ProductsSection() {
  const qc = useQueryClient();
  const { data: settings } = useQuery({ queryKey: queryKeys.settings.all, queryFn: settingsApi.get });
  const { data: list = [] } = useQuery({ queryKey: queryKeys.products.all, queryFn: productsApi.list });
  const { data: models = [] } = useQuery({ queryKey: queryKeys.models.all, queryFn: () => modelsApi.list() });
  const [editing, setEditing] = useState<AdminProduct | null>(null);

  const toggleDisplay = useMutation({
    mutationFn: ({ id, displayOn }: { id: string; displayOn: boolean }) =>
      productsApi.update(id, { displayOn }),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.products.all }),
    onError: () => toast.error("خطا"),
  });
  const delProduct = useMutation({
    mutationFn: (id: string) => productsApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.products.all }),
    onError: () => toast.error("خطا در حذف"),
  });

  const groups = settings?.groups ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-extrabold">مدیریت محصولات</h2>
        <button
          onClick={() => {
            if (groups.length === 0) { toast.error("ابتدا یک گروه در «مدیریت گروه‌ها» تعریف کنید"); return; }
            setEditing({
              id: "", group: groups[0], name: "", purchasePrice: 0, salePrice: 0,
              displayImage: "", images: [], description: "", models: [],
              createdAt: "", updatedAt: "",
            } as any);
          }}
          className="flex items-center gap-1 rounded-xl btn-primary-gradient px-3 py-1.5 text-xs font-extrabold"
        >
          <Plus className="h-3.5 w-3.5" /> افزودن محصول
        </button>
      </div>
      <ul className="space-y-2">
        {list.length === 0 && <li className="py-8 text-center text-xs text-muted-foreground">محصولی ثبت نشده</li>}
        {list.map((p) => {
          const thumb = p.displayImage || p.images?.[0];
          const totalInv = (p.models || []).reduce((s, m) => s + (m.inventory || 0), 0);
          const threshold = settings?.lowStockThreshold ?? 5;
          const lowStock = (p.models || []).some((m) => m.inventory < threshold);
          const on = p.displayOn !== false;
          return (
            <li key={p.id} className="flex items-center gap-3 rounded-2xl glass-strong p-3">
              {thumb ? (
                <img src={thumb} alt="" className="h-14 w-14 rounded-lg object-cover" />
              ) : (
                <div className="h-14 w-14 rounded-lg bg-white/5" />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-extrabold">{p.name || "بی‌نام"}</span>
                  {lowStock && (
                    <span className="shrink-0 rounded-md bg-yellow-500/20 px-1.5 py-0.5 text-[9px] font-bold text-yellow-300">
                      کم‌موجودی
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {p.group} · موجودی <span className="tabular-nums text-foreground/80">{fmt(totalInv)}</span> · {fmt(p.salePrice)} ت
                </div>
              </div>
              <button
                onClick={() => toggleDisplay.mutate({ id: p.id, displayOn: !on })}
                className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold transition ${
                  on ? "bg-emerald-500/20 text-emerald-300" : "bg-white/5 text-muted-foreground"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${on ? "bg-emerald-400" : "bg-white/30"}`} />
                {on ? "ON" : "OFF"}
              </button>
              <button onClick={() => setEditing(p)} className="rounded-lg bg-white/5 px-3 py-1.5 text-[11px] font-bold hover:bg-white/10">
                ویرایش
              </button>
              <button onClick={() => { if (window.confirm("حذف شود؟")) delProduct.mutate(p.id); }}
                className="rounded-lg bg-red-500/20 p-2 text-red-300 hover:bg-red-500/30">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          );
        })}
      </ul>
      {editing && (
        <ProductEditor
          product={editing}
          models={models}
          groups={groups}
          onClose={() => setEditing(null)}
          onSave={async (p) => {
            if (p.id) {
              await productsApi.update(p.id, p as any);
            } else {
              await productsApi.create(p as any);
            }
            qc.invalidateQueries({ queryKey: queryKeys.products.all });
            setEditing(null);
            toast.success("✓ ذخیره شد");
          }}
        />
      )}
    </div>
  );
}

function PriceAdjustmentsEditor({
  p,
  setP,
  models,
}: {
  p: AdminProduct;
  setP: (n: AdminProduct) => void;
  models: ModelEntry[];
}) {
  const adjustments = p.priceAdjustments || [];
  const tokenOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const pm of p.models) {
      const meta = models.find((m) => m.id === pm.modelId);
      if (!meta) continue;
      const tokens = splitModelTokens(meta.name);
      if (tokens.length === 0) { seen.set(pm.modelId, meta.name); }
      else { tokens.forEach((t, i) => { const id = tokens.length === 1 ? pm.modelId : `${pm.modelId}::${i}`; if (!seen.has(id)) seen.set(id, t); }); }
    }
    return Array.from(seen.entries()).map(([id, label]) => ({ id, label }));
  }, [p.models, models]);

  function addAdj() {
    const first = tokenOptions.find((o) => !adjustments.some((a) => a.modelId === o.id));
    if (!first) return;
    setP({ ...p, priceAdjustments: [...adjustments, { modelId: first.id, amount: 0 }] });
  }

  return (
    <div className="rounded-lg border border-sky-400/20 bg-sky-500/5 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-extrabold text-sky-300">اضافه قیمت مدل‌های خاص</span>
        <button type="button" onClick={addAdj} disabled={tokenOptions.length === 0}
          className="flex items-center gap-1 rounded bg-sky-500/20 px-2 py-1 text-[11px] font-bold text-sky-300 disabled:opacity-40"
        >
          <Plus className="h-3 w-3" /> افزودن
        </button>
      </div>
      {tokenOptions.length === 0 && <p className="text-[11px] text-muted-foreground">ابتدا حداقل یک مدل برای محصول انتخاب کنید.</p>}
      {adjustments.length > 0 && (
        <div className="space-y-1.5">
          {adjustments.map((a, i) => (
            <div key={i} className="flex items-center gap-2">
              <select
                value={a.modelId}
                onChange={(e) => setP({ ...p, priceAdjustments: adjustments.map((x, j) => j === i ? { ...x, modelId: e.target.value } : x) })}
                className="flex-1 rounded border border-white/10 bg-white/5 px-2 py-1.5 text-[11px]"
              >
                {tokenOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
              <input
                type="number"
                value={a.amount}
                onChange={(e) => setP({ ...p, priceAdjustments: adjustments.map((x, j) => j === i ? { ...x, amount: Number(e.target.value) || 0 } : x) })}
                placeholder="تومان"
                className="w-28 rounded border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] text-center tabular-nums"
              />
              <button onClick={() => setP({ ...p, priceAdjustments: adjustments.filter((_, j) => j !== i) })}
                className="rounded bg-red-500/20 p-1.5 text-red-300 hover:bg-red-500/30">
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ProductEditor({
  product,
  models,
  groups,
  onClose,
  onSave,
}: {
  product: AdminProduct;
  models: ModelEntry[];
  groups: string[];
  onClose: () => void;
  onSave: (p: AdminProduct) => Promise<void>;
}) {
  const [p, setP] = useState<AdminProduct>(product);
  const [tab, setTab] = useState<ModelEntry["category"]>("iphone");
  const [pickKind, setPickKind] = useState<"glass" | "lens">("glass");
  const [saving, setSaving] = useState(false);

  function toggleModel(modelId: string) {
    const exists = p.models.find((m) => m.modelId === modelId);
    if (exists) setP({ ...p, models: p.models.filter((m) => m.modelId !== modelId) });
    else setP({ ...p, models: [...p.models, { modelId, inventory: 0 }] });
  }
  function setInv(modelId: string, inv: number) {
    setP({ ...p, models: p.models.map((m) => (m.modelId === modelId ? { ...m, inventory: inv } : m)) });
  }
  const inCat = models.filter((m) => m.category === tab && (m.kind === "lens" ? "lens" : "glass") === pickKind);

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 p-3" onClick={onClose}>
      <div dir="rtl" onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-slate-950/95 p-4 shadow-2xl shadow-black/60 backdrop-blur">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="font-extrabold">ویرایش محصول</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={async () => { setSaving(true); try { await onSave(p); } finally { setSaving(false); } }}
              disabled={saving}
              className="rounded-lg btn-primary-gradient px-4 py-1.5 text-xs font-extrabold disabled:opacity-50"
            >
              {saving ? "در حال ذخیره..." : "ذخیره"}
            </button>
            <button onClick={onClose} className="rounded-lg bg-white/5 px-3 py-1.5 text-xs hover:bg-white/10">انصراف</button>
            <button onClick={onClose} className="rounded-lg p-1 hover:bg-white/10"><X className="h-5 w-5" /></button>
          </div>
        </div>
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block text-muted-foreground">گروه</label>
            <select value={p.group} onChange={(e) => setP({ ...p, group: e.target.value })}
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2">
              {groups.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-muted-foreground">نام</label>
            <input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })}
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-muted-foreground">قیمت خرید</label>
              <input type="number" value={p.purchasePrice} onChange={(e) => setP({ ...p, purchasePrice: Number(e.target.value) })}
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block text-muted-foreground">قیمت فروش</label>
              <input type="number" value={p.salePrice} onChange={(e) => setP({ ...p, salePrice: Number(e.target.value) })}
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-muted-foreground">حداقل سفارش</label>
              <input type="number" value={p.minOrder ?? 5} onChange={(e) => setP({ ...p, minOrder: Math.max(1, Number(e.target.value) || 1) })}
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block text-muted-foreground">نمایش در سایت</label>
              <button type="button" onClick={() => setP({ ...p, displayOn: p.displayOn === false })}
                className={`flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 font-extrabold ${p.displayOn !== false ? "bg-emerald-500/20 text-emerald-300" : "bg-white/5 text-muted-foreground"}`}>
                <span className={`h-2 w-2 rounded-full ${p.displayOn !== false ? "bg-emerald-400" : "bg-white/30"}`} />
                {p.displayOn !== false ? "روشن" : "خاموش"}
              </button>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-muted-foreground">توضیحات</label>
            <textarea value={p.description} rows={2} onChange={(e) => setP({ ...p, description: e.target.value })}
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-muted-foreground">تصویر نمایش محصول (۱:۱)</label>
            {p.displayImage ? (
              <div className="relative inline-block">
                <img src={p.displayImage} alt="" className="h-24 w-24 rounded-lg object-cover" />
                <button onClick={() => setP({ ...p, displayImage: "" })}
                  className="absolute -top-1 -right-1 rounded-full bg-red-500 p-0.5 text-white">
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <CroppedImageUploader
                aspectKey="1:1"
                label="آپلود تصویر نمایش"
                uploadFolder="products"
                onUploaded={(url) => setP({ ...p, displayImage: url })}
              />
            )}
          </div>
          <div>
            <label className="mb-1 block text-muted-foreground">تصاویر اسلایدشو</label>
            <div className="grid grid-cols-2 gap-2">
              <CroppedImageUploader
                aspectKey="3:4"
                label="افزودن تصویر عمودی"
                uploadFolder="products"
                onUploaded={(url) => setP({ ...p, images: [...(p.images || []), url] })}
              />
              <CroppedImageUploader
                aspectKey="16:9"
                label="افزودن تصویر افقی"
                uploadFolder="products"
                onUploaded={(url) => setP({ ...p, images: [...(p.images || []), url] })}
              />
            </div>
            {(p.images || []).length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {(p.images || []).map((src, i) => (
                  <div key={i} className="relative">
                    <img src={src} alt="" className="h-20 w-16 rounded-lg object-cover" />
                    <button onClick={() => setP({ ...p, images: (p.images || []).filter((_, j) => j !== i) })}
                      className="absolute -top-1 -right-1 rounded-full bg-red-500 p-0.5 text-white">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div>
            <label className="mb-2 block text-muted-foreground">انتخاب مدل‌ها از دیتابیس</label>
            {models.length === 0 ? (
              <p className="text-center text-muted-foreground py-3">ابتدا مدل‌ها را در دیتابیس مدل‌ها اضافه کنید</p>
            ) : (
              <>
                <div className="mb-2 grid grid-cols-2 gap-1 rounded-xl border border-sky-400/20 bg-sky-500/5 p-1">
                  {(["glass", "lens"] as const).map((k) => (
                    <button key={k} type="button" onClick={() => setPickKind(k)}
                      className={`rounded-lg py-1.5 text-[11px] font-extrabold transition ${pickKind === k ? "bg-sky-500/25 text-sky-200" : "text-muted-foreground hover:bg-white/5"}`}>
                      {k === "glass" ? "دیتابیس گلس" : "دیتابیس محافظ لنز"}
                    </button>
                  ))}
                </div>
                <div className="mb-2 grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
                  {MODEL_CATEGORIES.map((cat) => (
                    <button key={cat.id} onClick={() => setTab(cat.id)}
                      className={`rounded-lg py-2 text-[11px] font-extrabold ${tab === cat.id ? "bg-sky-500/20 text-sky-300" : "text-muted-foreground hover:bg-white/5"}`}>
                      {cat.label}
                    </button>
                  ))}
                </div>
                {inCat.length === 0 ? <p className="text-center text-muted-foreground py-3">مدلی در این دسته نیست</p> : (
                  <div className="space-y-1">
                    {inCat.map((m) => {
                      const sel = p.models.find((x) => x.modelId === m.id);
                      return (
                        <div key={m.id} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                          <button onClick={() => toggleModel(m.id)}
                            className={`h-4 w-4 rounded-full border-2 ${sel ? "border-sky-400 bg-sky-400" : "border-white/30"}`} />
                          <span className="flex-1" dir="ltr">{m.name}</span>
                          {sel && (
                            <>
                              {sel.inventory < 5 && (
                                <span className="rounded bg-yellow-500/20 px-1.5 py-0.5 text-[9px] font-bold text-yellow-300">کم</span>
                              )}
                              <input type="number" value={sel.inventory} onChange={(e) => setInv(m.id, Number(e.target.value))}
                                placeholder="موجودی"
                                className="w-20 rounded border border-white/10 bg-white/5 px-2 py-1 text-center" />
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
          <PriceAdjustmentsEditor p={p} setP={setP} models={models} />
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── Display Order Section ─────────────────────────── */

function DisplayOrderSection() {
  const qc = useQueryClient();
  const { data: products = [] } = useQuery({ queryKey: queryKeys.products.all, queryFn: productsApi.list });
  const updateProduct = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<AdminProduct> }) => productsApi.update(id, patch as any),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.products.all }),
    onError: () => toast.error("خطا در ذخیره"),
  });

  const ordered = useMemo(
    () => [...products].sort((a, b) => (a.sortIndex ?? 9999) - (b.sortIndex ?? 9999)),
    [products],
  );

  function move(from: number, to: number) {
    if (to < 0 || to >= ordered.length || from === to) return;
    const arr = [...ordered];
    const [it] = arr.splice(from, 1);
    arr.splice(to, 0, it);
    arr.forEach((p, i) => {
      if ((p.sortIndex ?? 9999) !== i) updateProduct.mutate({ id: p.id, patch: { sortIndex: i } });
    });
  }
  function toggle(p: AdminProduct) {
    updateProduct.mutate({ id: p.id, patch: { displayOn: p.displayOn === false ? true : false } });
  }

  const [drag, setDrag] = useState<number | null>(null);

  return (
    <div className="space-y-4 text-xs">
      <h2 className="text-lg font-extrabold">ترتیب نمایش محصولات</h2>
      <p className="text-muted-foreground">
        با کشیدن و رها کردن، ترتیب نمایش را تغییر دهید. در صفحه اصلی از چپ به راست، و در صفحه محصولات از راست به چپ نمایش داده می‌شوند. مورد ۱ همیشه اول است.
      </p>
      {ordered.length === 0 && <p className="rounded-2xl border border-white/10 bg-white/5 py-8 text-center text-xs text-muted-foreground">محصولی ثبت نشده است</p>}
      <ul className="space-y-2">
        {ordered.map((p, i) => {
          const on = p.displayOn !== false;
          return (
            <li
              key={p.id}
              draggable
              onDragStart={() => setDrag(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => { if (drag !== null) move(drag, i); setDrag(null); }}
              className={`flex items-center gap-3 rounded-2xl glass-strong p-3 ${drag === i ? "opacity-50" : ""}`}
            >
              <span className="flex h-7 w-7 cursor-grab items-center justify-center rounded-lg bg-white/5 text-muted-foreground active:cursor-grabbing">
                <GripVertical className="h-4 w-4" />
              </span>
              <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-300 tabular-nums">#{i + 1}</span>
              {p.displayImage ? (
                <img src={p.displayImage} alt={p.name} className="h-10 w-10 rounded-lg object-cover" />
              ) : (
                <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-sky-500/40 to-indigo-500/40" />
              )}
              <span className="flex-1 truncate font-bold">{p.name || "بی‌نام"}</span>
              <div className="flex items-center gap-1">
                <button onClick={() => move(i, i - 1)} disabled={i === 0}
                  className="rounded bg-white/5 px-2 py-1 text-[10px] hover:bg-white/10 disabled:opacity-30">بالا</button>
                <button onClick={() => move(i, i + 1)} disabled={i === ordered.length - 1}
                  className="rounded bg-white/5 px-2 py-1 text-[10px] hover:bg-white/10 disabled:opacity-30">پایین</button>
              </div>
              <button
                onClick={() => toggle(p)}
                className={`flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-extrabold transition ${on ? "bg-emerald-500/20 text-emerald-300" : "bg-white/5 text-muted-foreground"}`}
              >
                <span className={`h-2 w-2 rounded-full ${on ? "bg-emerald-400" : "bg-white/30"}`} />
                {on ? "ON" : "OFF"}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ModelsSection() {
  const qc = useQueryClient();
  const [kind, setKind] = useState<"glass" | "lens">("glass");
  const [openCat, setOpenCat] = useState<ModelEntry["category"] | null>("iphone");
  const [editing, setEditing] = useState<ModelEntry | null>(null);
  const [addInCat, setAddInCat] = useState<ModelEntry["category"] | null>(null);
  const [addName, setAddName] = useState("");

  const { data: list = [] } = useQuery({
    queryKey: queryKeys.models.all,
    queryFn: () => modelsApi.list(),
  });

  const saveOne = useMutation({
    mutationFn: (m: ModelEntry) =>
      m.id.startsWith("new_")
        ? modelsApi.create({ name: m.name, brand: m.brand, category: m.category, similar: m.similar, kind: m.kind as any })
        : modelsApi.update(m.id, { name: m.name, brand: m.brand, category: m.category, similar: m.similar, kind: m.kind as any }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.models.all }); setEditing(null); toast.success("✓ ذخیره شد"); },
    onError: () => toast.error("خطا در ذخیره"),
  });

  const delModel = useMutation({
    mutationFn: (id: string) => modelsApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.models.all }),
    onError: () => toast.error("خطا در حذف"),
  });

  const reorderModels = useMutation({
    mutationFn: (orderedIds: string[]) => modelsApi.reorder(orderedIds),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.models.all }),
  });

  function del(id: string) { if (window.confirm("حذف شود؟")) delModel.mutate(id); }

  function move(id: string, dir: -1 | 1) {
    const target = list.find((m) => m.id === id);
    if (!target) return;
    const targetKind = target.kind === "lens" ? "lens" : "glass";
    const siblings = list.filter(
      (m) => (m.kind === "lens" ? "lens" : "glass") === targetKind && m.category === target.category,
    );
    const sIdx = siblings.findIndex((m) => m.id === id);
    const swapWith = siblings[sIdx + dir];
    if (!swapWith) return;
    const newOrder = [...list];
    const aIdx = newOrder.findIndex((m) => m.id === target.id);
    const bIdx = newOrder.findIndex((m) => m.id === swapWith.id);
    [newOrder[aIdx], newOrder[bIdx]] = [newOrder[bIdx], newOrder[aIdx]];
    reorderModels.mutate(newOrder.map((m) => m.id));
  }

  function addModel(cat: ModelEntry["category"]) {
    const v = addName.trim();
    if (!v) return;
    saveOne.mutate({ id: "new_" + Date.now(), name: v, brand: "", category: cat, similar: [], kind, sortIndex: 0, createdAt: "", updatedAt: "" } as any);
    setAddName("");
    setAddInCat(null);
  }

  // Only models matching the selected kind
  const kindList = list.filter((m) => (m.kind === "lens" ? "lens" : "glass") === kind);

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-extrabold">دیتابیس سایت</h2>

      {/* Kind switch: glass DB vs lens DB */}
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
        <button
          onClick={() => setKind("glass")}
          className={`rounded-lg py-2 text-[11px] font-extrabold transition ${
            kind === "glass" ? "bg-sky-500/20 text-sky-300" : "text-muted-foreground hover:bg-white/5"
          }`}
        >
          دیتابیس گلس
        </button>
        <button
          onClick={() => setKind("lens")}
          className={`rounded-lg py-2 text-[11px] font-extrabold transition ${
            kind === "lens" ? "bg-sky-500/20 text-sky-300" : "text-muted-foreground hover:bg-white/5"
          }`}
        >
          دیتابیس محافظ لنز
        </button>
      </div>

      <div className="space-y-2">
        {MODEL_CATEGORIES.map((cat) => {
          const inCat = kindList.filter((m) => m.category === cat.id);
          const open = openCat === cat.id;
          return (
            <section key={cat.id} className="rounded-2xl glass-strong">
              <button
                onClick={() => setOpenCat(open ? null : cat.id)}
                className="flex w-full items-center justify-between gap-2 p-3 text-right"
              >
                <ChevronDown className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} />
                <span className="flex-1 text-sm font-extrabold text-sky-300">{cat.label}</span>
                <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] tabular-nums text-muted-foreground">
                  {inCat.length}
                </span>
              </button>
              {open && (
                <div className="border-t border-white/10 p-3 space-y-2">
                  {addInCat === cat.id ? (
                    <div className="flex gap-2">
                      <input
                        autoFocus
                        value={addName}
                        onChange={(e) => setAddName(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && addModel(cat.id)}
                        placeholder="نام مدل"
                        className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs"
                        dir="ltr"
                      />
                      <button
                        onClick={() => addModel(cat.id)}
                        className="rounded-lg btn-primary-gradient px-3 py-2 text-xs font-extrabold"
                      >
                        ذخیره
                      </button>
                      <button
                        onClick={() => {
                          setAddInCat(null);
                          setAddName("");
                        }}
                        className="rounded-lg bg-white/5 px-3 py-2 text-xs hover:bg-white/10"
                      >
                        انصراف
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setAddInCat(cat.id)}
                      className="flex w-full items-center justify-center gap-1 rounded-lg border-2 border-dashed border-white/15 py-2 text-xs text-muted-foreground hover:bg-white/5"
                    >
                      <Plus className="h-3.5 w-3.5" /> افزودن مدل
                    </button>
                  )}
                  {inCat.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">مدلی ثبت نشده</p>
                  ) : (
                    <ul className="space-y-1">
                      {inCat.map((m, idx) => (
                        <li key={m.id} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs">
                          <span className="flex-1" dir="ltr">{m.name}</span>
                          <div className="flex flex-col gap-0.5">
                            <button
                              onClick={() => move(m.id, -1)}
                              disabled={idx === 0}
                              title="انتقال به بالا"
                              className="rounded bg-white/5 p-0.5 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              onClick={() => move(m.id, 1)}
                              disabled={idx === inCat.length - 1}
                              title="انتقال به پایین"
                              className="rounded bg-white/5 p-0.5 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                          </div>
                          <button onClick={() => setEditing(m)} className="rounded bg-white/5 px-2 py-1 text-[10px] hover:bg-white/10">
                            ویرایش
                          </button>
                          <button onClick={() => del(m.id)} className="rounded bg-red-500/20 p-1 text-red-300 hover:bg-red-500/30">
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {editing && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 p-3" onClick={() => setEditing(null)}>
          <div
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-950/95 p-4 text-xs shadow-2xl shadow-black/60 backdrop-blur"
          >
            <h3 className="mb-3 font-extrabold">ویرایش مدل</h3>
            <label className="mb-1 block text-muted-foreground">سرگروه مدل (نام اصلی)</label>
            <input
              placeholder="مثلاً iPhone 15 Pro Max"
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              className="mb-2 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2"
              dir="ltr"
            />
            <label className="mb-1 block text-muted-foreground">مدل‌ها (با «،» یا «.» جدا کنید)</label>
            <textarea
              placeholder="iPhone 15 Pro، iPhone 15 Plus . iPhone 14 Pro Max"
              value={(editing.similar || []).join("، ")}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  similar: e.target.value
                    .split(/[،.]+/)
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              rows={4}
              className="mb-2 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2"
              dir="ltr"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button onClick={() => setEditing(null)} className="rounded-lg bg-white/5 px-4 py-2">انصراف</button>
              <button onClick={() => editing && saveOne.mutate(editing as any)} className="rounded-lg btn-primary-gradient px-4 py-2 font-extrabold">ذخیره</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── Section 6: Partners ───────────────────────── */

function PartnersSection() {
  const qc = useQueryClient();
  const { data: users = [] } = useQuery({ queryKey: queryKeys.users.all, queryFn: usersApi.list });
  const { data: orders = [] } = useQuery({ queryKey: queryKeys.orders.all, queryFn: () => ordersApi.list() });
  const [filter, setFilter] = useState<"all" | "oldest" | "newest" | "top" | "blocked">("all");
  const [expanded, setExpanded] = useState<string | null>(null);

  const blockUser = useMutation({
    mutationFn: ({ phone, blocked }: { phone: string; blocked: boolean }) => usersApi.setBlocked(phone, blocked),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.users.all }); toast.success("✓ انجام شد"); },
    onError: () => toast.error("خطا"),
  });

  const enriched = useMemo(() => {
    return users.map((u) => {
      const userOrders = orders.filter((o) => o.userPhone === u.phone && o.status !== "pending" && o.status !== "cancelled");
      const confirmedCount = userOrders.length;
      const totalSpent = userOrders.reduce((s, o) => s + o.total, 0);
      const allOrders = orders.filter((o) => o.userPhone === u.phone);
      return { u, confirmedCount, totalSpent, allOrders };
    });
  }, [users, orders]);

  const sorted = useMemo(() => {
    let arr = [...enriched];
    if (filter === "blocked") arr = arr.filter((x) => x.u.blocked);
    if (filter === "oldest") arr.sort((a, b) => +new Date(a.u.joinedAt) - +new Date(b.u.joinedAt));
    else if (filter === "newest") arr.sort((a, b) => +new Date(b.u.joinedAt) - +new Date(a.u.joinedAt));
    else if (filter === "top") arr.sort((a, b) => b.totalSpent - a.totalSpent);
    return arr;
  }, [enriched, filter]);

  function copy(t: string) {
    navigator.clipboard.writeText(t).then(() => toast.success("کپی شد"));
  }
  function toggleBlock(phone: string, blocked: boolean) {
    blockUser.mutate({ phone, blocked: !blocked });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-extrabold">مدیریت همکاران</h2>
        <div className="flex flex-wrap gap-1">
          {(
            [
              ["all", "همه همکاران"],
              ["oldest", "قدیمی‌ترین"],
              ["newest", "جدیدترین"],
              ["top", "بیشترین خرید"],
              ["blocked", "بلاک شده‌ها"],
            ] as const
          ).map(([id, l]) => (
            <button
              key={id}
              onClick={() => setFilter(id as any)}
              className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                filter === id ? "bg-sky-500/20 text-sky-300" : "glass text-muted-foreground"
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <ul className="space-y-2">
        {sorted.length === 0 && (
          <li className="py-8 text-center text-xs text-muted-foreground">همکاری ثبت نشده</li>
        )}
        {sorted.map(({ u, confirmedCount, totalSpent, allOrders }) => (
          <li key={u.phone} className="rounded-2xl glass-strong">
            <div className="grid grid-cols-2 gap-2 p-3 text-[11px] md:grid-cols-5">
              <span className="font-extrabold">{u.name} {u.family}</span>
              <span className="tabular-nums">{confirmedCount} فاکتور</span>
              <span className="tabular-nums text-price">{fmt(totalSpent)} ت</span>
              <span className="text-muted-foreground">{persianDateTime(u.joinedAt).split(" - ")[0]}</span>
              <button
                onClick={() => setExpanded(expanded === u.phone ? null : u.phone)}
                className="rounded-lg bg-sky-500/15 px-2 py-1 text-sky-300"
              >
                جزئیات بیشتر
              </button>
            </div>
            {expanded === u.phone && (
              <div className="space-y-3 border-t border-white/10 p-3 text-[11px]">
                <div className="flex items-center gap-2">
                  <button onClick={() => copy(u.phone)} className="rounded bg-white/5 p-1 hover:bg-white/10">
                    <Copy className="h-3 w-3" />
                  </button>
                  <span dir="ltr">{u.phone}</span>
                </div>
                {u.address && (
                  <div className="flex items-start gap-2">
                    <button onClick={() => copy(u.address!)} className="mt-0.5 rounded bg-white/5 p-1 hover:bg-white/10">
                      <Copy className="h-3 w-3" />
                    </button>
                    <span className="flex-1">{u.address}</span>
                  </div>
                )}
                <button
                  onClick={() => toggleBlock(u.phone, !!u.blocked)}
                  className={`rounded-lg px-3 py-1.5 font-bold ${
                    u.blocked ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"
                  }`}
                >
                  {u.blocked ? "رفع بلاک" : "بلاک کردن"}
                </button>
                <div className="rounded-xl border border-white/10 bg-white/5">
                  <div className="grid grid-cols-4 gap-1 border-b border-white/10 px-2 py-1.5 text-[10px] text-muted-foreground">
                    <span>شناسه</span><span>مبلغ</span><span>تاریخ</span><span>وضعیت</span>
                  </div>
                  {allOrders.map((o) => (
                    <div key={o.id} className="border-b border-white/5 last:border-0 grid grid-cols-4 gap-1 px-2 py-1.5 text-[10px]">
                      <span className="text-sky-300 truncate">{o.id.slice(0, 8)}</span>
                      <span className="tabular-nums">{fmt(o.total)}</span>
                      <span>{persianDateTime(o.createdAt).split(" - ")[0]}</span>
                      <span>{o.status === "cancelled" ? "رد شده" : STATUS_LABEL[o.status as keyof typeof STATUS_LABEL] ?? o.status}</span>
                    </div>
                  ))}
                  {allOrders.length === 0 && (
                    <div className="py-3 text-center text-muted-foreground">فاکتوری ندارد</div>
                  )}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}


/* ─────────────────────────── Settings Section ─────────────────────────── */

type SettingsTab = "library" | "banners" | "bank" | "contact" | "about" | "newmodels" | "api";

const SETTINGS_TABS: { id: SettingsTab; label: string }[] = [
  { id: "library", label: "کتابخانه تصاویر" },
  { id: "banners", label: "بنرهای صفحه اصلی" },
  { id: "newmodels", label: "مدل‌های به‌روز" },
  { id: "bank", label: "شماره کارت و شبا" },
  { id: "contact", label: "اطلاعات تماس" },
  { id: "about", label: "درباره ما" },
  { id: "api", label: "تنظیمات API" },
];

function SettingsSection() {
  const [tab, setTab] = useState<SettingsTab>("library");
  return (
    <div className="space-y-4 text-xs">
      <h2 className="text-lg font-extrabold">تنظیمات سایت</h2>
      <div className="flex flex-col gap-3 md:flex-row-reverse">
        <aside className="md:w-48 shrink-0">
          <nav className="rounded-2xl border border-white/10 bg-slate-900/80 p-2">
            {SETTINGS_TABS.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={`mb-1 flex w-full items-center justify-end gap-2 rounded-xl px-3 py-2 text-right text-[11px] font-bold transition ${
                  tab === t.id ? "bg-sky-500/25 text-sky-200" : "text-foreground/80 hover:bg-white/5"
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </aside>
        <div className="min-w-0 flex-1 space-y-3">
          {tab === "library" && <LibraryTab />}
          {tab === "banners" && <BannersTab />}
          {tab === "newmodels" && <NewModelsTab />}
          {tab === "bank" && <BankTab />}
          {tab === "contact" && <ContactTab />}
          {tab === "about" && <AboutTab />}
          {tab === "api" && <ApiTab />}
        </div>
      </div>
    </div>
  );
}

/* ── Library Tab ── */

function LibraryTab() {
  const qc = useQueryClient();
  const { data: lib = [], isLoading } = useQuery({
    queryKey: queryKeys.uploads.library(),
    queryFn: uploadsApi.library,
  });
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const removeUpload = useMutation({
    mutationFn: (id: string) => uploadsApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.uploads.library() }),
    onError: () => toast.error("خطا در حذف"),
  });

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    try {
      for (const f of files) {
        await uploadsApi.upload(f, "misc");
      }
      qc.invalidateQueries({ queryKey: queryKeys.uploads.library() });
      if (fileRef.current) fileRef.current.value = "";
    } catch {
      toast.error("خطا در آپلود");
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="rounded-2xl glass-strong p-4">
      <h3 className="mb-3 font-extrabold">کتابخانه تصاویر</h3>
      <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={onUpload} />
      <button
        onClick={() => fileRef.current?.click()}
        disabled={uploading}
        className="mb-3 flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-white/15 py-3 text-muted-foreground hover:bg-white/5 disabled:opacity-50"
      >
        <Upload className="h-4 w-4" /> {uploading ? "در حال آپلود..." : "آپلود تصویر جدید"}
      </button>
      {isLoading ? (
        <p className="py-6 text-center text-muted-foreground">در حال بارگذاری...</p>
      ) : lib.length === 0 ? (
        <p className="py-6 text-center text-muted-foreground">تصویری وجود ندارد</p>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {lib.map((img) => (
            <div key={img.id} className="rounded-lg border border-white/10 bg-white/5 p-2">
              <img src={img.url} alt="" className="mb-2 h-24 w-full rounded object-cover" />
              <div className="truncate text-[11px] text-muted-foreground">{img.name || img.id}</div>
              <button
                onClick={() => removeUpload.mutate(img.id)}
                className="mt-2 flex w-full items-center justify-center gap-1 rounded bg-red-500/20 py-1 text-[11px] text-red-300 hover:bg-red-500/30"
              >
                <Trash2 className="h-3 w-3" /> حذف
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/* ── Banners Tab ── */

function BannersTab() {
  const qc = useQueryClient();
  const { data: settings } = useQuery({ queryKey: queryKeys.settings.all, queryFn: settingsApi.get });
  const { data: banners = [] } = useQuery({ queryKey: queryKeys.banners.all, queryFn: bannersApi.list });

  const updateLogo = useMutation({
    mutationFn: (logoUrl: string) => settingsApi.update({ logoUrl }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.settings.all }); toast.success("✓ لوگو ذخیره شد"); },
    onError: () => toast.error("خطا"),
  });
  const createBanner = useMutation({
    mutationFn: (input: Omit<Banner, "id">) => bannersApi.create(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.banners.all }),
    onError: () => toast.error("خطا"),
  });
  const updateBanner = useMutation({
    mutationFn: ({ id, ...input }: Partial<Banner> & { id: string }) => bannersApi.update(id, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.banners.all }),
    onError: () => toast.error("خطا"),
  });
  const removeBanner = useMutation({
    mutationFn: (id: string) => bannersApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.banners.all }),
    onError: () => toast.error("خطا در حذف"),
  });

  return (
    <>
      <section className="rounded-2xl glass-strong p-4">
        <h3 className="mb-3 font-extrabold">لوگوی سایت</h3>
        {settings?.logoUrl ? (
          <div className="flex items-center gap-3">
            <img src={settings.logoUrl} alt="" className="h-16 w-16 rounded-lg object-contain bg-white/5" />
            <CroppedImageUploader
              aspectKey="1:1"
              label="تغییر لوگو"
              uploadFolder="logos"
              onUploaded={(url) => updateLogo.mutate(url)}
            />
          </div>
        ) : (
          <CroppedImageUploader
            aspectKey="1:1"
            label="آپلود لوگو"
            uploadFolder="logos"
            onUploaded={(url) => updateLogo.mutate(url)}
          />
        )}
      </section>
      <section className="rounded-2xl glass-strong p-4">
        <h3 className="mb-3 font-extrabold">بنرهای صفحه اصلی</h3>
        <button
          onClick={() => createBanner.mutate({ imageUrl: "", link: "", sortIndex: banners.length })}
          className="mb-3 flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-white/15 py-3 text-muted-foreground hover:bg-white/5"
        >
          <Plus className="h-4 w-4" /> افزودن بنر
        </button>
        <div className="space-y-2">
          {banners.map((b) => (
            <div key={b.id} className="space-y-2 rounded-lg border border-white/10 bg-white/5 p-2">
              <div className="flex items-start gap-2">
                {b.imageUrl && <ImageUrlPreview url={b.imageUrl} className="h-20 w-32 shrink-0" />}
                <div className="flex flex-1 flex-col gap-1.5">
                  <CroppedImageUploader
                    aspectKey="16:9"
                    label="آپلود و برش بنر"
                    uploadFolder="banners"
                    onUploaded={(url) => updateBanner.mutate({ id: b.id, imageUrl: url })}
                  />
                </div>
                <button onClick={() => removeBanner.mutate(b.id)} className="rounded bg-red-500/20 p-1.5 text-red-300">
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
              <input
                value={b.link}
                onChange={(e) => updateBanner.mutate({ id: b.id, link: e.target.value })}
                placeholder="لینک (محصول داخلی یا URL خارجی)"
                dir="ltr"
                className="w-full rounded border border-white/10 bg-white/5 px-2 py-1"
              />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

/* ── NewModels Tab ── */

function NewModelsTab() {
  const qc = useQueryClient();
  const { data: settings } = useQuery({ queryKey: queryKeys.settings.all, queryFn: settingsApi.get });
  const { data: rows = [] } = useQuery({ queryKey: queryKeys.newModelsRows.all, queryFn: newModelsRowsApi.list });

  const updateSettings = useMutation({
    mutationFn: (input: Partial<SiteSettings>) => settingsApi.update(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.settings.all }),
    onError: () => toast.error("خطا"),
  });
  const replaceRows = useMutation({
    mutationFn: (newRows: NewModelsRow[]) => newModelsRowsApi.replace(newRows),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.newModelsRows.all }),
    onError: () => toast.error("خطا در ذخیره"),
  });

  const groups = settings?.groups ?? [];

  function addRow() {
    const newRow: NewModelsRow = { id: "row_" + Date.now(), groups: [], models: [""] };
    replaceRows.mutate([...rows, newRow]);
    updateSettings.mutate({ newModelsUpdatedAt: todayFa() });
  }
  function delRow(id: string) {
    replaceRows.mutate(rows.filter((r) => r.id !== id));
  }
  function patchRow(id: string, patch: Partial<NewModelsRow>) {
    replaceRows.mutate(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }
  function toggleGroup(row: NewModelsRow, g: string) {
    const has = row.groups.includes(g);
    patchRow(row.id, { groups: has ? row.groups.filter((x) => x !== g) : [...row.groups, g] });
  }

  return (
    <section className="rounded-2xl glass-strong p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-2">
          <input
            value={settings?.newModelsHeading ?? ""}
            onChange={(e) => updateSettings.mutate({ newModelsHeading: e.target.value })}
            className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold"
            placeholder="عنوان بخش"
          />
          <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
            تاریخ به‌روزرسانی: <span dir="ltr">{settings?.newModelsUpdatedAt || "—"}</span>
          </span>
        </div>
      </div>
      <button type="button" onClick={addRow} disabled={replaceRows.isPending}
        className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-white/15 py-3 text-xs font-bold text-sky-300 hover:bg-white/5">
        <Plus className="h-4 w-4" /> افزودن سطر
      </button>
      <div className="space-y-3">
        {rows.length === 0 && <p className="py-4 text-center text-[11px] text-muted-foreground">هنوز سطری اضافه نشده</p>}
        {rows.map((row, idx) => (
          <div key={row.id} className="rounded-xl border border-white/10 bg-white/5 p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-muted-foreground">سطر {idx + 1}</span>
              <button onClick={() => delRow(row.id)} className="rounded bg-red-500/20 p-1.5 text-red-300 hover:bg-red-500/30">
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
            <div>
              <div className="mb-1 text-[11px] text-muted-foreground">گروه‌ها (چند انتخابی)</div>
              <div className="flex flex-wrap gap-2">
                {groups.length === 0 && <span className="text-[11px] text-muted-foreground">گروهی تعریف نشده</span>}
                {groups.map((g) => {
                  const sel = row.groups.includes(g);
                  return (
                    <button key={g} onClick={() => toggleGroup(row, g)}
                      className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition ${sel ? "border-sky-400 bg-sky-500/15 text-sky-300" : "border-white/15 text-muted-foreground hover:bg-white/5"}`}>
                      <span className={`h-3 w-3 rounded-full border ${sel ? "border-sky-400 bg-sky-400" : "border-white/30"}`} />
                      گلس {g}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[11px] text-muted-foreground">مدل‌ها</span>
                <button onClick={() => patchRow(row.id, { models: [...row.models, ""] })}
                  className="flex items-center gap-1 rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                  <Plus className="h-3 w-3" /> افزودن مدل
                </button>
              </div>
              <div className="space-y-1.5">
                {row.models.map((m, mi) => (
                  <div key={mi} className="flex items-center gap-2">
                    <input
                      value={m}
                      onChange={(e) => {
                        const arr = [...row.models]; arr[mi] = e.target.value;
                        patchRow(row.id, { models: arr });
                      }}
                      placeholder={`مدل ${mi + 1}`}
                      dir="ltr"
                      className="flex-1 rounded border border-white/10 bg-white/5 px-2 py-1.5 text-xs"
                    />
                    <button onClick={() => patchRow(row.id, { models: row.models.filter((_, j) => j !== mi) })}
                      className="rounded bg-red-500/20 p-1.5 text-red-300 hover:bg-red-500/30">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ── Bank Tab ── */

function BankTab() {
  const qc = useQueryClient();
  const { data: settings } = useQuery({ queryKey: queryKeys.settings.all, queryFn: settingsApi.get });
  const [card, setCard] = useState(settings?.card ?? "");
  const [iban, setIban] = useState(settings?.iban ?? "");
  const [minOrderTotal, setMinOrderTotal] = useState<number>(
    (settings as any)?.minOrderTotal ?? 4_000_000,
  );
  const [adminPhone, setAdminPhone] = useState<string>(
    (settings as any)?.adminPhone ?? "",
  );

  useEffect(() => {
    if (settings) {
      setCard(settings.card);
      setIban(settings.iban);
      setMinOrderTotal((settings as any).minOrderTotal ?? 4_000_000);
      setAdminPhone((settings as any).adminPhone ?? "");
    }
  }, [settings]);

  const save = useMutation({
    mutationFn: () =>
      settingsApi.update({ card, iban, minOrderTotal, adminPhone } as any),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.settings.all }); toast.success("✓ ذخیره شد"); },
    onError: () => toast.error("خطا"),
  });

  return (
    <section className="rounded-2xl glass-strong p-4 space-y-3">
      <div>
        <label className="mb-1 block text-muted-foreground">شماره کارت</label>
        <input value={card} dir="ltr" onChange={(e) => setCard(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 font-mono" />
      </div>
      <div>
        <label className="mb-1 block text-muted-foreground">شماره شبا</label>
        <input value={iban} dir="ltr" onChange={(e) => setIban(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 font-mono" />
      </div>
      <div>
        <label className="mb-1 block text-muted-foreground">حداقل مبلغ سفارش (تومان)</label>
        <input
          type="number"
          min={0}
          value={minOrderTotal}
          dir="ltr"
          onChange={(e) => setMinOrderTotal(Math.max(0, parseInt(e.target.value) || 0))}
          className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 font-mono"
        />
        <p className="mt-1 text-[10px] text-muted-foreground">
          سبد خرید کمتر از این مبلغ نمی‌تواند به مرحله پرداخت برود.
        </p>
      </div>
      <div>
        <label className="mb-1 block text-muted-foreground">شماره تماس ادمین (نمایش در پیام حداقل مبلغ سفارش)</label>
        <input
          value={adminPhone}
          dir="ltr"
          onChange={(e) => setAdminPhone(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 font-mono"
        />
      </div>
      <div className="flex justify-end">
        <button onClick={() => save.mutate()} className="rounded-lg btn-primary-gradient px-5 py-2 font-extrabold">
          ذخیره
        </button>
      </div>
    </section>
  );
}

/* ── Contact Tab ── */

function ContactTab() {
  const qc = useQueryClient();
  const { data: settings } = useQuery({ queryKey: queryKeys.settings.all, queryFn: settingsApi.get });

  const updateSettings = useMutation({
    mutationFn: (input: Partial<SiteSettings>) => settingsApi.update(input),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.settings.all }); toast.success("✓ ذخیره شد"); },
    onError: () => toast.error("خطا"),
  });

  const c = settings?.contact ?? { telegram: { link: "", imageUrl: "" }, whatsapp: { link: "", imageUrl: "" }, instagram: { link: "", imageUrl: "" }, rubika: { link: "", imageUrl: "" }, phones: [] };
  const tb = settings?.trustBadge ?? { enabled: false, imageUrl: "", link: "" };

  function setC(patch: Partial<typeof c>) {
    updateSettings.mutate({ contact: { ...c, ...patch } as any });
  }
  function setTB(patch: Partial<typeof tb>) {
    updateSettings.mutate({ trustBadge: { ...tb, ...patch } as any });
  }

  const social: { key: keyof Omit<ContactSettings, "phones">; label: string }[] = [
    { key: "telegram", label: "تلگرام" },
    { key: "whatsapp", label: "واتساپ" },
    { key: "instagram", label: "اینستاگرام" },
    { key: "rubika", label: "روبیکا" },
  ];

  return (
    <section className="rounded-2xl glass-strong p-4 space-y-4">
      {social.map(({ key, label }) => (
        <div key={key} className="rounded-lg border border-white/10 bg-white/5 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {c[key]?.imageUrl && <img src={c[key].imageUrl} alt="" className="h-8 w-8 rounded object-cover" />}
              <CroppedImageUploader
                aspectKey="1:1"
                label="آیکون"
                uploadFolder="contact"
                onUploaded={(url) => setC({ [key]: { ...c[key], imageUrl: url } } as any)}
              />
            </div>
            <span className="font-bold">{label}</span>
          </div>
          <input
            value={c[key]?.link ?? ""}
            onChange={(e) => setC({ [key]: { ...c[key], link: e.target.value } } as any)}
            placeholder="لینک"
            dir="ltr"
            className="w-full rounded border border-white/10 bg-white/5 px-2 py-1.5"
          />
        </div>
      ))}
      <div className="rounded-lg border border-white/10 bg-white/5 p-3 space-y-2">
        <div className="flex items-center justify-between">
          <button onClick={() => setC({ phones: [...(c.phones || []), ""] })}
            className="flex items-center gap-1 rounded bg-sky-500/20 px-2 py-1 text-[11px] font-bold text-sky-300">
            <Plus className="h-3 w-3" /> افزودن
          </button>
          <span className="font-bold">تماس</span>
        </div>
        {(c.phones || []).map((p, i) => (
          <div key={i} className="flex items-center gap-2">
            <button onClick={() => setC({ phones: (c.phones || []).filter((_, j) => j !== i) })}
              className="rounded bg-red-500/20 p-1.5 text-red-300"><Trash2 className="h-3 w-3" /></button>
            <input value={p} onChange={(e) => { const arr = [...(c.phones || [])]; arr[i] = e.target.value; setC({ phones: arr }); }}
              placeholder="09xxxxxxxxx" dir="ltr"
              className="flex-1 rounded border border-white/10 bg-white/5 px-2 py-1.5" />
          </div>
        ))}
      </div>
      <div className="rounded-lg border border-white/10 bg-white/5 p-3 space-y-2">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setTB({ enabled: !tb.enabled })}
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold transition ${
              tb.enabled ? "bg-emerald-500/20 text-emerald-300" : "bg-white/5 text-muted-foreground"
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${tb.enabled ? "bg-emerald-400" : "bg-white/30"}`} />
            {tb.enabled ? "روشن" : "خاموش"}
          </button>
          <span className="font-bold">نماد اعتماد الکترونیک</span>
        </div>
        <div className="flex items-center gap-2">
          {tb.imageUrl && <img src={tb.imageUrl} alt="" className="h-10 w-10 rounded object-cover" />}
          <CroppedImageUploader
            aspectKey="1:1"
            label="انتخاب تصویر نماد"
            uploadFolder="trust"
            onUploaded={(url) => setTB({ imageUrl: url })}
          />
        </div>
        <input value={tb.link} onChange={(e) => setTB({ link: e.target.value })}
          placeholder="لینک نماد اعتماد (اختیاری)" dir="ltr"
          className="w-full rounded border border-white/10 bg-white/5 px-2 py-1.5" />
      </div>
    </section>
  );
}

/* ── About Tab ── */

function AboutTab() {
  const qc = useQueryClient();
  const { data: whyUsItems = [] } = useQuery({ queryKey: queryKeys.whyUs.all, queryFn: whyUsApi.list });
  const { data: faqItems = [] } = useQuery({ queryKey: queryKeys.faq.all, queryFn: faqApi.list });

  const replaceWhyUs = useMutation({
    mutationFn: (items: WhyUsItem[]) => whyUsApi.replace(items),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.whyUs.all }); toast.success("✓ ذخیره شد"); },
    onError: () => toast.error("خطا"),
  });
  const replaceFaq = useMutation({
    mutationFn: (items: FaqItem[]) => faqApi.replace(items),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.faq.all }); toast.success("✓ ذخیره شد"); },
    onError: () => toast.error("خطا"),
  });

  function patchWhyUs(i: number, patch: Partial<WhyUsItem>) {
    const arr = whyUsItems.map((x, j) => (j === i ? { ...x, ...patch } : x));
    replaceWhyUs.mutate(arr);
  }
  function addFaq() {
    replaceFaq.mutate([...faqItems, { id: "f_" + Date.now(), q: "", a: "", sortIndex: faqItems.length }]);
  }
  function removeFaq(id: string) {
    replaceFaq.mutate(faqItems.filter((x) => x.id !== id));
  }
  function patchFaq(id: string, patch: Partial<FaqItem>) {
    replaceFaq.mutate(faqItems.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }

  return (
    <section className="rounded-2xl glass-strong p-4 space-y-4">
      <div>
        <h4 className="mb-2 font-bold">چرا پارس گلس</h4>
        <div className="space-y-2">
          {whyUsItems.map((w, i) => (
            <div key={w.id} className="rounded border border-white/10 bg-white/5 p-2 space-y-2">
              <div className="flex items-center justify-between">
                {w.imageUrl && <img src={w.imageUrl} alt="" className="h-8 w-8 rounded object-cover" />}
                <CroppedImageUploader
                  aspectKey="1:1"
                  label="انتخاب آیکون"
                  uploadFolder="why-us"
                  onUploaded={(url) => patchWhyUs(i, { imageUrl: url })}
                />
                <span className="text-[11px] text-muted-foreground">مورد {i + 1}</span>
              </div>
              <input
                value={w.title || ""}
                onChange={(e) => patchWhyUs(i, { title: e.target.value })}
                placeholder="عنوان (مثلاً کیفیت تضمینی)"
                className="w-full rounded border border-white/10 bg-white/5 px-2 py-1.5"
              />
              <textarea
                value={w.text}
                rows={2}
                onChange={(e) => patchWhyUs(i, { text: e.target.value })}
                placeholder="توضیحات"
                className="w-full rounded border border-white/10 bg-white/5 px-2 py-1.5"
              />
            </div>
          ))}
        </div>
      </div>
      <div>
        <div className="mb-2 flex items-center justify-between">
          <button type="button" onClick={addFaq} disabled={replaceFaq.isPending}
            className="flex items-center gap-1 rounded bg-sky-500/20 px-2 py-1 text-[11px] font-bold text-sky-300 disabled:opacity-60">
            <Plus className="h-3 w-3" /> افزودن
          </button>
          <h4 className="font-bold">پرسش‌های متداول</h4>
        </div>
        <div className="space-y-2">
          {faqItems.map((f, i) => (
            <div key={f.id} className="rounded border border-white/10 bg-white/5 p-2 space-y-2">
              <div className="flex items-center justify-between">
                <button onClick={() => removeFaq(f.id)} className="rounded bg-red-500/20 p-1.5 text-red-300">
                  <Trash2 className="h-3 w-3" />
                </button>
                <span className="text-[11px] text-muted-foreground">سؤال {i + 1}</span>
              </div>
              <input value={f.q} onChange={(e) => patchFaq(f.id, { q: e.target.value })}
                placeholder="پرسش"
                className="w-full rounded border border-white/10 bg-white/5 px-2 py-1.5" />
              <textarea value={f.a} rows={2} onChange={(e) => patchFaq(f.id, { a: e.target.value })}
                placeholder="پاسخ"
                className="w-full rounded border border-white/10 bg-white/5 px-2 py-1.5" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────── Discounts Section ─────────────────────────── */

const DISCOUNT_KIND_LABEL: Record<DiscountCode["kind"], string> = {
  fixed: "مبلغی",
  percent: "درصدی",
  percent_by_amount: "درصد بر اساس مبلغ",
};
const TARGET_GROUP_LABEL: Record<NonNullable<DiscountCode["targetGroup"]>, string> = {
  all: "همه کاربران",
  active: "کاربران فعال",
  new: "کاربران جدید",
};

function discountStatus(d: DiscountCode): "active" | "inactive" | "expired" {
  if (new Date(d.expiry) < new Date()) return "expired";
  return d.active === false ? "inactive" : "active";
}

function DiscountsSection() {
  const [tab, setTab] = useState<"define" | "track">("define");
  return (
    <div className="space-y-4 text-xs">
      <h2 className="text-lg font-extrabold">کدهای تخفیف</h2>
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-white/5 p-1">
        {([["define", "تعریف کد تخفیف"], ["track", "پیگیری کدها"]] as const).map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)}
            className={`rounded-lg py-2 text-[11px] font-extrabold transition ${tab === id ? "bg-sky-500/20 text-sky-300" : "text-muted-foreground hover:bg-white/5"}`}>
            {label}
          </button>
        ))}
      </div>
      {tab === "define" ? <DiscountDefineTab /> : <DiscountTrackTab />}
    </div>
  );
}

function emptyDiscount(): Omit<DiscountCode, "id" | "used" | "createdAt" | "updatedAt"> {
  return {
    code: "", kind: "fixed", amount: 10,
    expiry: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    limit: 100, targetGroup: "all", active: true, tiers: [],
  };
}

function DiscountDefineTab() {
  const qc = useQueryClient();
  const { data: list = [] } = useQuery({ queryKey: queryKeys.discounts.all, queryFn: discountsApi.list });
  const [draft, setDraft] = useState(emptyDiscount);
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive" | "expired">("all");

  const create = useMutation({
    mutationFn: (d: typeof draft) => discountsApi.create(d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.discounts.all }); setDraft(emptyDiscount()); toast.success("کد تخفیف ثبت شد"); },
    onError: () => toast.error("خطا در ذخیره"),
  });
  const del = useMutation({
    mutationFn: (id: string) => discountsApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.discounts.all }),
    onError: () => toast.error("خطا در حذف"),
  });
  const toggleActive = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => discountsApi.update(id, { active }),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.discounts.all }),
    onError: () => toast.error("خطا"),
  });

  function add() {
    if (!draft.code.trim()) return toast.error("کد را وارد کنید");
    create.mutate({ ...draft, code: draft.code.trim().toUpperCase() });
  }

  const filtered = list.filter((d) => statusFilter === "all" || discountStatus(d) === statusFilter);

  return (
    <div className="space-y-4">
      <div className="space-y-2 rounded-2xl glass-strong p-3">
        <div className="font-extrabold">تعریف کد جدید</div>
        <input placeholder="کد تخفیف" value={draft.code}
          onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })}
          className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2" dir="ltr" />
        <div className="grid grid-cols-2 gap-2">
          <select value={draft.kind}
            onChange={(e) => setDraft({ ...draft, kind: e.target.value as DiscountCode["kind"] })}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-2">
            <option value="fixed">مبلغی</option>
            <option value="percent">درصدی</option>
            <option value="percent_by_amount">درصد بر اساس مبلغ</option>
          </select>
          {draft.kind !== "percent_by_amount" && (
            <input type="number" inputMode="numeric"
              placeholder={draft.kind === "fixed" ? "مبلغ (تومان)" : "درصد"}
              value={draft.amount !== 0 ? draft.amount : ""}
              onChange={(e) => setDraft({ ...draft, amount: e.target.value === "" ? 0 : Number(e.target.value) })}
              className="rounded-lg border border-white/10 bg-white/5 px-3 py-2" />
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input type="date" value={draft.expiry} onChange={(e) => setDraft({ ...draft, expiry: e.target.value })}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-2" />
          <input type="number" inputMode="numeric" placeholder="محدودیت استفاده"
            value={draft.limit !== 0 ? draft.limit : ""}
            onChange={(e) => setDraft({ ...draft, limit: e.target.value === "" ? 0 : Number(e.target.value) })}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-2" />
        </div>
        {draft.kind === "percent_by_amount" && (
          <div className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-3">
            <div className="text-[11px] font-bold text-muted-foreground">سطح‌های تخفیف بر اساس مبلغ خرید</div>
            {(draft.tiers ?? []).map((t, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                <input type="number" placeholder="حداقل مبلغ خرید (تومان)" value={t.minAmount !== 0 ? t.minAmount : ""}
                  onChange={(e) => { const next = [...(draft.tiers ?? [])]; next[i] = { ...next[i], minAmount: e.target.value === "" ? 0 : Number(e.target.value) }; setDraft({ ...draft, tiers: next }); }}
                  className="rounded-lg border border-white/10 bg-white/5 px-3 py-2" />
                <input type="number" placeholder="درصد تخفیف" value={t.percent !== 0 ? t.percent : ""}
                  onChange={(e) => { const next = [...(draft.tiers ?? [])]; next[i] = { ...next[i], percent: e.target.value === "" ? 0 : Number(e.target.value) }; setDraft({ ...draft, tiers: next }); }}
                  className="rounded-lg border border-white/10 bg-white/5 px-3 py-2" />
                <button type="button" onClick={() => setDraft({ ...draft, tiers: (draft.tiers ?? []).filter((_, idx) => idx !== i) })}
                  className="rounded-lg bg-red-500/20 px-3 text-red-300 hover:bg-red-500/30">حذف</button>
              </div>
            ))}
            <button type="button" onClick={() => setDraft({ ...draft, tiers: [...(draft.tiers ?? []), { minAmount: 0, percent: 0 }] })}
              className="w-full rounded-lg border border-dashed border-white/20 bg-white/5 py-2 text-[11px] font-bold text-sky-300 hover:bg-white/10">
              + افزودن سطح
            </button>
          </div>
        )}
        <select value={draft.targetGroup} onChange={(e) => setDraft({ ...draft, targetGroup: e.target.value as DiscountCode["targetGroup"] })}
          className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2">
          <option value="all">همه کاربران</option>
          <option value="active">کاربران فعال</option>
          <option value="new">کاربران جدید</option>
        </select>
        <div className="flex justify-end">
          <button onClick={add} className="flex items-center gap-1 rounded-lg btn-primary-gradient px-4 py-2 font-extrabold">
            <Plus className="h-3.5 w-3.5" /> ذخیره کد
          </button>
        </div>
      </div>

      <div className="flex gap-3">
        <aside className="w-28 shrink-0 space-y-2">
          {([["all", "همه"], ["active", "فعال"], ["inactive", "غیرفعال"], ["expired", "منقضی شده"]] as const).map(([id, label]) => (
            <button key={id} onClick={() => setStatusFilter(id)}
              className={`w-full rounded-xl px-2 py-2 text-[10px] font-bold transition ${statusFilter === id ? "bg-sky-500/20 text-sky-300" : "glass text-muted-foreground hover:bg-white/10"}`}>
              {label}
            </button>
          ))}
        </aside>
        <ul className="min-w-0 flex-1 space-y-2">
          {filtered.length === 0 && <li className="py-8 text-center text-muted-foreground">کدی ثبت نشده</li>}
          {filtered.map((d) => {
            const st = discountStatus(d);
            const badge = st === "expired" ? "border-red-400/30 bg-red-500/15 text-red-300"
              : st === "inactive" ? "border-white/20 bg-white/5 text-muted-foreground"
              : "border-emerald-400/30 bg-emerald-500/15 text-emerald-300";
            return (
              <li key={d.id} className="flex items-center gap-2 rounded-2xl glass-strong p-3">
                <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge}`}>
                  {st === "expired" ? "منقضی شده" : st === "inactive" ? "غیرفعال" : "فعال"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-mono font-extrabold" dir="ltr">{d.code}</div>
                  <div className="text-[10px] text-muted-foreground">
                    {DISCOUNT_KIND_LABEL[d.kind]} · {d.kind === "fixed" ? `${fmt(d.amount)} ت` : `${d.amount}٪`} · {TARGET_GROUP_LABEL[d.targetGroup ?? "all"]} · {d.used}/{d.limit}
                  </div>
                </div>
                <button
                  onClick={() => toggleActive.mutate({ id: d.id, active: !(st === "active") })}
                  disabled={st === "expired"}
                  className={`flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-extrabold transition disabled:opacity-40 ${st === "active" ? "bg-emerald-500/20 text-emerald-300" : "bg-white/5 text-muted-foreground"}`}
                >
                  <span className={`h-2 w-2 rounded-full ${st === "active" ? "bg-emerald-400" : "bg-white/30"}`} />
                  {st === "active" ? "روشن" : "خاموش"}
                </button>
                <button onClick={() => del.mutate(d.id)} className="rounded-lg bg-red-500/20 p-2 text-red-300 hover:bg-red-500/30">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function DiscountTrackTab() {
  const { data: list = [] } = useQuery({ queryKey: queryKeys.discounts.all, queryFn: discountsApi.list });
  const [selected, setSelected] = useState<string | null>(null);
  const { data: redemptions = [] } = useQuery({
    queryKey: queryKeys.discounts.redemptions(selected ?? undefined),
    queryFn: () => discountsApi.redemptions(selected ?? undefined),
    enabled: !!selected,
  });

  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {list.length === 0 && <li className="py-8 text-center text-muted-foreground">کدی ثبت نشده</li>}
        {list.map((d) => (
          <li key={d.id}>
            <button
              onClick={() => setSelected(selected === d.code ? null : d.code)}
              className={`flex w-full items-center justify-between gap-2 rounded-2xl glass-strong p-3 text-right transition ${selected === d.code ? "ring-1 ring-sky-400/50" : "hover:bg-white/5"}`}
            >
              <span className="flex items-center gap-2">
                <span className="font-mono font-extrabold" dir="ltr">{d.code}</span>
                <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] text-sky-300 tabular-nums">
                  {d.used}/{d.limit}
                </span>
              </span>
              <ChevronDown className={`h-4 w-4 transition ${selected === d.code ? "rotate-180" : ""}`} />
            </button>
            {selected === d.code && (
              <div className="mt-2 rounded-2xl border border-white/10 bg-white/5 p-3">
                {redemptions.length === 0 ? (
                  <p className="py-4 text-center text-[11px] text-muted-foreground">هنوز استفاده نشده است</p>
                ) : (
                  <ul className="divide-y divide-white/5">
                    {redemptions.map((r) => (
                      <li key={r.id} className="grid grid-cols-3 items-center gap-2 py-2 text-[11px]">
                        <span className="font-bold">{r.userName || r.userPhone}</span>
                        <span className="text-muted-foreground">{persianDateTime(r.date)}</span>
                        <span className="justify-self-end tabular-nums">{fmt(r.invoiceAmount)} ت</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ─────────────────────────── Special Messages ─────────────────────────── */

function SpecialMessagesSection() {
  const qc = useQueryClient();
  const { data: users = [] } = useQuery({ queryKey: queryKeys.users.all, queryFn: usersApi.list });
  const [mode, setMode] = useState<"all" | "single">("all");
  const [phone, setPhone] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  const createNotif = useMutation({
    mutationFn: (input: Omit<Notification, "id" | "read" | "createdAt">) => notificationsApi.create(input),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.notifications.all }); toast.success("پیام ارسال شد"); setTitle(""); setBody(""); setPhone(""); },
    onError: () => toast.error("خطا در ارسال"),
  });

  async function send() {
    if (sending || createNotif.isPending) return;
    if (!title.trim()) return toast.error("موضوع پیام را وارد کنید");
    if (!body.trim()) return toast.error("متن پیام را وارد کنید");
    if (mode === "single") {
      const p = phone.trim();
      if (!p) return toast.error("شماره کاربر را وارد کنید");
      if (!users.some((u) => u.phone === p)) return toast.error("کاربری با این شماره یافت نشد");
      createNotif.mutate({ userPhone: p, title: title.trim(), body: body.trim() });
    } else {
      if (users.length === 0) return toast.error("کاربری ثبت نشده است");
      // De-duplicate recipients by phone to prevent double-sends when the users
      // list happens to contain duplicates (e.g. re-fetches / cache merges).
      const uniquePhones = Array.from(new Set(users.map((u) => u.phone).filter(Boolean)));
      setSending(true);
      try {
        await Promise.all(uniquePhones.map((ph) =>
          notificationsApi.create({ userPhone: ph, title: title.trim(), body: body.trim() }),
        ));
        qc.invalidateQueries({ queryKey: queryKeys.notifications.all });
        toast.success(`پیام برای ${fmt(uniquePhones.length)} کاربر ارسال شد`);
        setTitle(""); setBody("");
      } catch {
        toast.error("خطا در ارسال");
      } finally {
        setSending(false);
      }
    }
  }

  return (
    <div className="space-y-4 text-xs">
      <h2 className="text-lg font-extrabold">پیام‌های خاص</h2>
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-white/5 p-1">
        {([["all", "ارسال به همه"], ["single", "ارسال به کاربر خاص"]] as const).map(([id, label]) => (
          <button key={id} onClick={() => setMode(id)}
            className={`rounded-lg py-2 text-[11px] font-extrabold transition ${mode === id ? "bg-sky-500/20 text-sky-300" : "text-muted-foreground hover:bg-white/5"}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="space-y-2 rounded-2xl glass-strong p-3">
        {mode === "single" && (
          <input placeholder="شماره موبایل کاربر" value={phone} onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2" dir="ltr" />
        )}
        <input placeholder="موضوع" value={title} onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2" />
        <textarea placeholder="متن کامل پیام" value={body} onChange={(e) => setBody(e.target.value)} rows={5}
          className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2" />
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-muted-foreground">
            {mode === "all" ? `گیرندگان: ${fmt(users.length)} کاربر` : "ارسال به یک کاربر"}
          </span>
          <button type="button" onClick={send} disabled={sending || createNotif.isPending}
            className="flex items-center gap-1 rounded-lg btn-primary-gradient px-4 py-2 font-extrabold disabled:opacity-60">
            <Send className="h-3.5 w-3.5" /> ارسال پیام
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── Notifications Admin ─────────────────────────── */

function NotificationsAdminSection() {
  const qc = useQueryClient();
  const { data: all = [] } = useQuery({
    queryKey: queryKeys.notifications.all,
    queryFn: () => notificationsApi.list(),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.notifications.all }),
  });
  const remove = useMutation({
    mutationFn: (id: string) => notificationsApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.notifications.all }),
  });

  const sent = all.length;
  const seen = all.filter((n) => n.read).length;
  const unseen = sent - seen;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-extrabold">مدیریت اعلان‌ها</h2>
      <div className="grid grid-cols-3 gap-2">
        {([["تعداد ارسال شده", sent, "text-sky-300"], ["مشاهده شده", seen, "text-emerald-300"], ["باز نشده", unseen, "text-yellow-300"]] as const).map(([label, val, color]) => (
          <div key={label} className="rounded-xl glass-strong p-3 text-center">
            <div className={`text-lg font-extrabold tabular-nums ${color}`}>{val}</div>
            <div className="text-[10px] text-muted-foreground">{label}</div>
          </div>
        ))}
      </div>
      <ul className="space-y-2">
        {all.length === 0 && <li className="py-8 text-center text-xs text-muted-foreground">موردی نیست</li>}
        {all.map((n) => (
          <li key={n.id}
            className="grid grid-cols-1 gap-1 rounded-2xl glass-strong p-3 text-[11px] sm:grid-cols-4 sm:items-center">
            <span className="font-extrabold text-sky-300">{n.title}</span>
            <span className="text-muted-foreground" dir="ltr">{n.userPhone ?? "همه"}</span>
            <span className="text-muted-foreground">{persianDateTime(n.createdAt)}</span>
            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${n.read ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-300" : "border-yellow-400/30 bg-yellow-500/15 text-yellow-300"}`}>
                {n.read ? "مشاهده شده" : "باز نشده"}
              </span>
              {!n.read && (
                <button onClick={() => markRead.mutate(n.id)} className="rounded bg-sky-500/20 px-2 py-1 text-[10px] font-bold text-sky-300">
                  <Check className="h-3 w-3" />
                </button>
              )}
              <button onClick={() => remove.mutate(n.id)} className="rounded bg-red-500/20 p-1 text-red-300 hover:bg-red-500/30">
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ─────────────────────────── Articles Admin ─────────────────────────── */

function ArticlesAdminSection() {
  const qc = useQueryClient();
  const { data: list = [] } = useQuery({ queryKey: queryKeys.articles.all, queryFn: articlesApi.list });
  const [editing, setEditing] = useState<Article | null>(null);

  const del = useMutation({
    mutationFn: (id: string) => articlesApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.articles.all }),
    onError: () => toast.error("خطا در حذف"),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-extrabold">مدیریت مقالات</h2>
        <button
          onClick={() => setEditing({ id: "", slug: "", title: "", excerpt: "", body: "", coverUrl: "", publishedAt: "" } as any)}
          className="flex items-center gap-1 rounded-lg btn-primary-gradient px-3 py-2 text-[11px] font-extrabold"
        >
          <Plus className="h-3.5 w-3.5" /> مقاله جدید
        </button>
      </div>
      {list.length === 0 ? (
        <p className="rounded-2xl border border-white/10 bg-white/5 py-8 text-center text-xs text-muted-foreground">
          مقاله‌ای ثبت نشده است
        </p>
      ) : (
        <ul className="space-y-2">
          {list.map((a) => (
            <li key={a.id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-3 text-xs">
              {a.coverUrl && <img src={a.coverUrl} alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover" />}
              <div className="flex-1">
                <div className="font-extrabold">{a.title || "(بدون عنوان)"}</div>
                <div className="line-clamp-1 text-[10px] text-muted-foreground">{a.excerpt}</div>
              </div>
              <button onClick={() => setEditing(a)} className="rounded bg-white/5 px-2 py-1 text-[10px] hover:bg-white/10">
                ویرایش
              </button>
              <button
                onClick={() => { if (window.confirm("مقاله حذف شود؟")) del.mutate(a.id); }}
                className="rounded bg-red-500/20 p-1.5 text-red-300 hover:bg-red-500/30"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <ArticleEditor
          article={editing}
          onClose={() => setEditing(null)}
          onSave={async (a) => {
            if (a.id) {
              await articlesApi.update(a.id, { slug: a.slug, title: a.title, excerpt: a.excerpt, body: a.body, coverUrl: a.coverUrl });
            } else {
              await articlesApi.create({ slug: a.slug || a.title.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "") || "article-" + Date.now(), title: a.title, excerpt: a.excerpt, body: a.body, coverUrl: a.coverUrl });
            }
            qc.invalidateQueries({ queryKey: queryKeys.articles.all });
            setEditing(null);
            toast.success("مقاله ذخیره شد");
          }}
        />
      )}
    </div>
  );
}

function ArticleEditor({
  article,
  onClose,
  onSave,
}: {
  article: Article;
  onClose: () => void;
  onSave: (a: Article) => Promise<void>;
}) {
  const [a, setA] = useState<Article>(article);
  const [saving, setSaving] = useState(false);

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/85 p-3" onClick={onClose}>
      <div dir="rtl" onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-slate-950/95 p-4 text-xs shadow-2xl shadow-black/60 backdrop-blur">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-extrabold">{article.id ? "ویرایش مقاله" : "مقاله جدید"}</h3>
          <button onClick={onClose} className="rounded-lg p-1 hover:bg-white/10"><X className="h-5 w-5" /></button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-muted-foreground">عنوان</label>
            <input value={a.title} onChange={(e) => setA({ ...a, title: e.target.value })}
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-muted-foreground">اسلاگ (URL)</label>
            <input value={a.slug} dir="ltr" onChange={(e) => setA({ ...a, slug: e.target.value })}
              placeholder="article-slug"
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-muted-foreground">تصویر کاور (۱۶:۹)</label>
            <div className="flex items-center gap-2">
              {a.coverUrl && <img src={a.coverUrl} alt="" className="h-16 w-28 rounded-lg object-cover" />}
              <CroppedImageUploader
                aspectKey="16:9"
                label="آپلود تصویر کاور"
                uploadFolder="articles"
                onUploaded={(url) => setA({ ...a, coverUrl: url })}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-muted-foreground">خلاصه (۲-۳ خط)</label>
            <textarea rows={3} value={a.excerpt} onChange={(e) => setA({ ...a, excerpt: e.target.value })}
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-muted-foreground">متن کامل مقاله</label>
            <textarea rows={12} value={a.body} onChange={(e) => setA({ ...a, body: e.target.value })}
              placeholder="محتوای مقاله را اینجا بنویسید..."
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 font-mono text-[11px]" />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button onClick={onClose} className="rounded-lg bg-white/5 px-4 py-2 hover:bg-white/10">انصراف</button>
            <button
              onClick={async () => { setSaving(true); try { await onSave(a); } finally { setSaving(false); } }}
              disabled={saving}
              className="rounded-lg btn-primary-gradient px-4 py-2 font-extrabold disabled:opacity-50"
            >
              {saving ? "در حال ذخیره..." : "ذخیره"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── API Settings Tab ─────────────────────────── */

function ApiTab() {
  const [s, setS] = useState<ApiSettings>(() => getApiSettings());
  const [otpStatus, setOtpStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [zpStatus, setZpStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [testPhone, setTestPhone] = useState("");

  function save() {
    saveApiSettings(s);
    toast.success("تنظیمات API ذخیره شد");
  }

  async function runOtpTest() {
    if (!/^09\d{9}$/.test(testPhone)) {
      setOtpStatus({ ok: false, message: "یک شماره موبایل ۱۱ رقمی وارد کنید" });
      return;
    }
    setOtpStatus(await testOtpConnection(testPhone));
  }

  return (
    <section className="space-y-3">
      <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/5 p-3 text-[10px] text-emerald-200">
        کلیدهای محرمانه (API Key کاوه‌نگار و Merchant ID زرین‌پال) فقط در متغیرهای محیطی سرور
        نگه‌داری می‌شوند و هرگز به مرورگر ارسال نمی‌شوند. در این صفحه فقط تنظیمات نمایشی قابل
        مشاهده و تست اتصال در دسترس است.
      </div>

      <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-sky-300">سرویس ارسال پیامک (OTP)</h3>
        <div>
          <label className="mb-1 block text-muted-foreground">سرویس‌دهنده</label>
          <div className="grid grid-cols-2 gap-2">
            {(["kavenegar", "smsir"] as const).map((p) => (
              <button
                key={p}
                onClick={() => setS({ ...s, otp: { ...s.otp, provider: p } })}
                className={`rounded-lg py-2 text-[11px] font-extrabold ${
                  s.otp.provider === p
                    ? "bg-sky-500/25 text-sky-200"
                    : "bg-white/5 text-muted-foreground hover:bg-white/10"
                }`}
              >
                {p === "kavenegar" ? "کاوه‌نگار" : "SMS.ir"}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="mb-1 block text-muted-foreground">شماره فرستنده (نمایشی)</label>
          <input
            value={s.otp.sender}
            onChange={(e) => setS({ ...s, otp: { ...s.otp, sender: e.target.value } })}
            className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2"
            dir="ltr"
            placeholder="مثلاً 10008663"
          />
        </div>
        <div>
          <label className="mb-1 block text-muted-foreground">شماره تستی</label>
          <input
            value={testPhone}
            onChange={(e) => setTestPhone(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2"
            dir="ltr"
            placeholder="09xxxxxxxxx"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={runOtpTest}
            className="rounded-lg bg-sky-500/20 px-3 py-2 text-[11px] font-bold text-sky-300 hover:bg-sky-500/30"
          >
            ارسال پیامک تستی
          </button>
          {otpStatus && (
            <span className={`text-[11px] ${otpStatus.ok ? "text-emerald-300" : "text-red-300"}`}>
              {otpStatus.message}
            </span>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-emerald-300">درگاه پرداخت زرین‌پال</h3>
        <div>
          <label className="mb-1 block text-muted-foreground">حالت</label>
          <div className="grid grid-cols-2 gap-2">
            {(["sandbox", "live"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setS({ ...s, zarinpal: { ...s.zarinpal, mode: m } })}
                className={`rounded-lg py-2 text-[11px] font-extrabold ${
                  s.zarinpal.mode === m
                    ? "bg-emerald-500/25 text-emerald-200"
                    : "bg-white/5 text-muted-foreground hover:bg-white/10"
                }`}
              >
                {m === "sandbox" ? "آزمایشی" : "واقعی"}
              </button>
            ))}
          </div>
          <p className="mt-1 text-[10px] text-muted-foreground">
            حالت واقعی فقط از طریق متغیر <code dir="ltr">ZARINPAL_MODE</code> در سرور اعمال می‌شود.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={async () => setZpStatus(await testZarinpalConnection())}
            className="rounded-lg bg-emerald-500/20 px-3 py-2 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/30"
          >
            تست اتصال
          </button>
          {zpStatus && (
            <span className={`text-[11px] ${zpStatus.ok ? "text-emerald-300" : "text-red-300"}`}>
              {zpStatus.message}
            </span>
          )}
        </div>
      </div>

      <div className="flex justify-end">
        <button onClick={save} className="rounded-lg btn-primary-gradient px-5 py-2.5 text-xs font-extrabold">
          ذخیره تنظیمات API
        </button>
      </div>
    </section>
  );
}

/* ───────────────────────── Glass Finder Stats ───────────────────────── */

/* ─────────────────────────── Glass Finder Stats ─────────────────────────── */

function GlassFinderStatsSection() {
  const { data: stats, isLoading } = useQuery({
    queryKey: queryKeys.glassFinder.stats,
    queryFn: glassFinderApi.stats,
  });

  const today = new Date();
  const weekAgo = new Date(today.getTime() - 6 * 86400000);
  const toISO = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const [from, setFrom] = useState<string>(toISO(weekAgo));
  const [to, setTo] = useState<string>(toISO(today));

  const chart = stats?.chart ?? [];

  const rows = useMemo(() => {
    return chart.filter((r) => r.date >= from && r.date <= to);
  }, [chart, from, to]);

  const total = rows.reduce((s, r) => s + r.visits, 0);

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-extrabold">آمار بازدید گلس فایندر</h2>

      <div className="rounded-2xl glass-strong border border-white/10 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-xs">
            <span className="mb-1 block text-muted-foreground">از تاریخ</span>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs"
              dir="ltr"
            />
          </label>
          <label className="text-xs">
            <span className="mb-1 block text-muted-foreground">تا تاریخ</span>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs"
              dir="ltr"
            />
          </label>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-center">
            <div className="text-[10px] text-muted-foreground">بازدید امروز</div>
            <div className="text-2xl font-extrabold tabular-nums text-primary">
              {isLoading ? "..." : (stats?.today ?? 0)}
            </div>
          </div>
          <div className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-center">
            <div className="text-[10px] text-muted-foreground">مجموع بازدید در بازه</div>
            <div className="text-2xl font-extrabold tabular-nums text-primary">{isLoading ? "..." : total}</div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl glass-strong border border-white/10 p-3">
        <h3 className="mb-2 text-xs font-extrabold text-sky-300">نمودار بازدید روزانه</h3>
        {isLoading ? (
          <p className="py-6 text-center text-xs text-muted-foreground">در حال بارگذاری...</p>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            در این بازه بازدیدی ثبت نشده.
          </p>
        ) : (
          <div className="h-56 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows}>
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="visits" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
