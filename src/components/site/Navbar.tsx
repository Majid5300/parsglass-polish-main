import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Menu, ShoppingCart, X, Bell } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { openCartPanel, useCart } from "@/hooks/use-cart";
import { unreadCount } from "@/lib/notifications";
import { settingsApi } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/query-keys";

import { getStoredUser, clearStoredUser, type StoredUser } from "@/lib/auth-storage";
const baseMenu = [
  { label: "خانه", href: "/" },
  { label: "محصولات ما", href: "/#products" },
  { label: "گلس مشابه/فایندر گلس", href: "/glass-finder" },
  { label: "درباره ما", href: "/about" },
  { label: "تماس با ما", href: "/#contact" },
];

export function Navbar({ cartCount }: { cartCount?: number }) {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<StoredUser | null>(null);
  const [unread, setUnread] = useState(0);
  const navigate = useNavigate();
  const { distinctCount } = useCart();
  const count = cartCount ?? distinctCount;
  const { data: settings } = useQuery({ queryKey: queryKeys.settings.all, queryFn: settingsApi.get });
  const logoUrl = settings?.logoUrl || "";

  useEffect(() => {
    const onChange = () => { const u = getStoredUser(); setUser(u); setUnread(u?.phone ? unreadCount(u.phone) : 0); };
    onChange();
    window.addEventListener("storage", onChange);
    window.addEventListener("user-updated", onChange);
    window.addEventListener("notifications-updated", onChange);
    return () => {
      window.removeEventListener("storage", onChange);
      window.removeEventListener("user-updated", onChange);
      window.removeEventListener("notifications-updated", onChange);
    };
  }, []);

  function logout() {
    clearStoredUser();
    window.dispatchEvent(new Event("user-updated"));
    setUser(null); setOpen(false); navigate({ to: "/" });
  }
  const fullName = user ? `${user.name ?? ""} ${user.family ?? ""}`.trim() : "";

  return (
    <>
      <header className="sticky top-0 z-40 w-full"><div className="nav-opaque"><div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4">
        {/* Site logo/wordmark: NOT an <h1>. Each page owns its own unique <h1>. */}
        <div className="flex min-w-0 items-center gap-3">{logoUrl && <img src={logoUrl} alt="لوگو پارس گلس" width={40} height={40} className="h-10 w-10 shrink-0 rounded-xl object-contain shadow-lg shadow-primary/30" />}<span className="truncate text-lg font-extrabold tracking-tight md:text-xl" style={{ color: "#0ea5e9" }}>پارس گلس</span></div>

        <div className="flex shrink-0 items-center gap-2"><button aria-label="سبد خرید" onClick={() => openCartPanel()} className="relative flex h-10 items-center gap-1 rounded-xl glass px-2 transition hover:bg-black/5"><ShoppingCart className="h-5 w-5" />{count > 0 && <span className="absolute -top-1 -left-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary px-1 text-[10px] font-bold text-white">{count}</span>}</button><button aria-label="منو" onClick={() => setOpen(true)} className="flex h-10 w-10 items-center justify-center rounded-xl glass transition hover:bg-black/5"><Menu className="h-5 w-5" /></button></div>
      </div></div></header>
      <div className={`fixed inset-0 z-50 transition ${open ? "visible" : "invisible"}`} aria-hidden={!open}>
        <div className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity ${open ? "opacity-100" : "opacity-0"}`} onClick={() => setOpen(false)} />
        <aside dir="rtl" className={`absolute right-0 top-0 h-full w-80 max-w-[86vw] border-l border-white/10 bg-slate-950/95 p-4 transition-transform ${open ? "translate-x-0" : "translate-x-full"}`}>
          <div className="mb-4 flex items-center justify-between"><strong className="text-primary">پارس گلس</strong><button onClick={() => setOpen(false)} className="rounded-lg p-2 hover:bg-white/10"><X className="h-5 w-5" /></button></div>
          {user ? (
            <div className="mb-3 px-3 py-2 text-xs text-muted-foreground">{fullName || user.phone}</div>
          ) : (
            <button onClick={() => { setOpen(false); navigate({ to: "/auth", search: {} } as any); }} className="mb-4 w-full rounded-xl btn-primary-gradient px-4 py-3 text-sm font-bold">ورود / ثبت نام</button>
          )}
          <nav className="space-y-1">
            {user?.role === "admin" && (
              <button
                onClick={() => { setOpen(false); navigate({ to: "/admin" as never }); }}
                className="block w-full rounded-xl px-3 py-3 text-right text-sm font-bold text-sky-300 hover:bg-white/10"
              >
                پنل مدیریت
              </button>
            )}
            {baseMenu.map((m) => (
              <a key={m.href} href={m.href} onClick={() => setOpen(false)} className="block rounded-xl px-3 py-3 text-sm hover:bg-white/10">{m.label}</a>
            ))}
            {user && (
              <>
                <div className="my-2 h-px bg-gradient-to-l from-transparent via-white/25 to-transparent" />
                <button
                  onClick={() => { setOpen(false); navigate({ to: "/profile" }); }}
                  className="block w-full rounded-xl px-3 py-3 text-right text-sm hover:bg-white/10"
                >
                  پروفایل
                </button>
                {user.role !== "admin" && (
                  <>
                    <button
                      onClick={() => { setOpen(false); navigate({ to: "/profile/orders" as never }); }}
                      className="block w-full rounded-xl px-3 py-3 text-right text-sm hover:bg-white/10"
                    >
                      سفارشات من
                    </button>
                    <button
                      onClick={() => { setOpen(false); navigate({ to: "/profile/notifications" as never }); }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-right text-sm hover:bg-white/10"
                    >
                      <span className="inline-flex items-center gap-2"><Bell className="h-4 w-4" />اعلانات</span>
                      {unread > 0 && <span className="rounded-full bg-sky-500/30 px-2 text-[10px] text-sky-200">{unread}</span>}
                    </button>
                  </>
                )}
                <button
                  onClick={logout}
                  className="block w-full rounded-xl px-3 py-3 text-right text-sm text-red-400 hover:bg-white/10"
                >
                  خروج
                </button>
              </>
            )}
          </nav>
        </aside>
      </div>
    </>
  );
}
