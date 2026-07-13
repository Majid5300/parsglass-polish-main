import { useState, useEffect, useRef, useCallback } from "react";
import { createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { isValidIranMobile } from "@/services/sms";
import { api, setAuthToken, ApiError } from "@/lib/api/client";
import { setStoredUser } from "@/lib/auth-storage";
import { currentUserQueryKey } from "@/lib/api/hooks/use-current-user";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "ورود / ثبت‌نام | پارس گلس" },
      { name: "description", content: "ورود به پارس گلس با شماره موبایل." },
    ],
  }),
  validateSearch: (s: Record<string, unknown>) => ({
    redirect: typeof s.redirect === "string" ? (s.redirect as string) : undefined,
  }),
  component: AuthPage,
});

// ─── Test user bypass ─────────────────────────────────────────────────────
// A hard-coded credential used only for QA / demo runs. Skips OTP entirely
// and mints a purely client-side session for the "regular user" role. Any
// authenticated backend call may still fail (no real JWT), but every UI
// surface that reads `getStoredUser()` will treat this user as logged in.
const TEST_USER_PHONE = "09120000000";
const TEST_USER_PASSWORD = "1234";

// ─── مرج سبد خرید مهمان ───────────────────────────────────────────────────
const CART_KEY = "parsglass_cart_v1";
const GUEST_CART_KEY = "parsglass_cart_guest_v1";

function mergeGuestCart() {
  try {
    const guest = JSON.parse(localStorage.getItem(GUEST_CART_KEY) || "[]");
    const cur = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    if (!Array.isArray(guest) || guest.length === 0) return;
    const merged = [...cur];
    for (const g of guest) {
      const idx = merged.findIndex(
        (x: { productId: string; modelName: string }) =>
          x.productId === g.productId && x.modelName === g.modelName,
      );
      if (idx >= 0) merged[idx] = { ...merged[idx], qty: g.qty };
      else merged.push(g);
    }
    localStorage.setItem(CART_KEY, JSON.stringify(merged));
    localStorage.removeItem(GUEST_CART_KEY);
    window.dispatchEvent(new Event("cart-updated"));
  } catch { /* ignore */ }
}

// ─── تایمر Countdown ──────────────────────────────────────────────────────
function useCountdown() {
  const [seconds, setSeconds] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const start = useCallback((s: number) => {
    setSeconds(s);
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      setSeconds((prev) => {
        if (prev <= 1) { clearInterval(intervalRef.current!); return 0; }
        return prev - 1;
      });
    }, 1000);
  }, []);

  useEffect(() => () => { if (intervalRef.current) clearInterval(intervalRef.current); }, []);
  return { seconds, start, active: seconds > 0 };
}

// ─── مراحل ───────────────────────────────────────────────────────────────
type Step = "phone" | "otp" | "password";

function AuthPage() {
  const navigate = useNavigate();
  const router = useRouter();
  const qc = useQueryClient();
  const { redirect: redirectTo } = Route.useSearch();

  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attemptsLeft, setAttemptsLeft] = useState<number | null>(null);
  const [locked, setLocked] = useState(false);
  const [lockSeconds, setLockSeconds] = useState(0);
  const lockIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const countdown = useCountdown();

  // ─── قفل countdown ────────────────────────────────────────────────────
  function startLock(seconds: number) {
    setLocked(true);
    setLockSeconds(seconds);
    if (lockIntervalRef.current) clearInterval(lockIntervalRef.current);
    lockIntervalRef.current = setInterval(() => {
      setLockSeconds((s) => {
        if (s <= 1) {
          clearInterval(lockIntervalRef.current!);
          setLocked(false);
          setAttemptsLeft(null);
          setError(null);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
  }
  useEffect(() => () => { if (lockIntervalRef.current) clearInterval(lockIntervalRef.current); }, []);

  // ─── مرحله ۱: ارسال شماره ────────────────────────────────────────────
  async function sendOtp(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);

    if (!isValidIranMobile(phone)) {
      setError("شماره موبایل معتبر نیست (مثال: 09121234567)");
      return;
    }

    // Test user shortcut: jump straight to the password step and let
    // `verifyPassword` mint a local session without contacting the OTP API.
    if (phone === TEST_USER_PHONE) {
      setStep("password");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post<{
        sent: boolean;
        isAdmin: boolean;
        cooldownSeconds: number;
        expiresInSeconds: number;
        devCode?: string;
      }>("/auth/otp/send", { phone }, { skipAuth: true });

      if (res.isAdmin) {
        // ادمین → برو به مرحله رمز عبور
        setStep("password");
      } else {
        // کاربر عادی → برو به مرحله OTP
        countdown.start(res.cooldownSeconds ?? 60);
        setStep("otp");
        if (res.devCode) console.info(`[DEV] OTP: ${res.devCode}`);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        const body = err.body as any;
        if (err.status === 429 && body?.retryAfterSeconds)
          countdown.start(body.retryAfterSeconds);
      } else {
        setError("خطا در ارتباط با سرور");
      }
    } finally {
      setLoading(false);
    }
  }

  // ─── مرحله ۲-الف: تأیید OTP کاربر عادی ─────────────────────────────
  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(otp)) { setError("کد باید ۶ رقم باشد"); return; }

    setLoading(true);
    try {
      const res = await api.post<{
        token: string;
        user: { phone: string; name: string; role: "admin" | "user" };
      }>("/auth/otp/verify", { phone, code: otp }, { skipAuth: true });

      await doLogin(res);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        const body = err.body as any;
        if (body?.attemptsLeft !== undefined) setAttemptsLeft(body.attemptsLeft);
      } else {
        setError("خطا در ارتباط با سرور");
      }
    } finally {
      setLoading(false);
    }
  }

  // ─── مرحله ۲-ب: ورود ادمین با رمز عبور ─────────────────────────────
  async function verifyPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!password) { setError("رمز عبور الزامیست"); return; }
    if (locked) return;

    // Test user shortcut: bypass the API and mint a fully-local session.
    if (phone === TEST_USER_PHONE && password === TEST_USER_PASSWORD) {
      await doLogin({
        token: "test-user-token",
        user: { phone: TEST_USER_PHONE, name: "کاربر تست", role: "user" },
      });
      return;
    }

    setLoading(true);
    try {
      const res = await api.post<{
        token: string;
        user: { phone: string; name: string; role: "admin" | "user" };
      }>("/auth/login", { phone, password }, { skipAuth: true });

      await doLogin(res);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        const body = err.body as any;
        if (body?.attemptsLeft !== undefined) setAttemptsLeft(body.attemptsLeft);
        if (err.status === 429 && body?.retryAfterSeconds)
          startLock(body.retryAfterSeconds);
      } else {
        setError("خطا در ارتباط با سرور");
      }
    } finally {
      setLoading(false);
    }
  }

  // ─── ذخیره token و redirect ──────────────────────────────────────────
  async function doLogin(res: { token: string; user: { phone: string; name: string; role: "admin" | "user" } }) {
    setAuthToken(res.token);
    setStoredUser({
      phone: res.user.phone,
      name: res.user.name || "",
      family: "",
      role: res.user.role,
      createdAt: new Date().toISOString(),
    });
    if (typeof window !== "undefined") window.dispatchEvent(new Event("user-updated"));
    mergeGuestCart();
    // Prime the current-user cache so the admin guard sees the logged-in user
    // immediately (no flash / no premature redirect), then refresh from server.
    qc.setQueryData(currentUserQueryKey, res.user);
    await qc.invalidateQueries({ queryKey: currentUserQueryKey });

    if (redirectTo === "cart") navigate({ to: "/cart" });
    else if (res.user.role === "admin") navigate({ to: "/admin" as never });
    else if (typeof window !== "undefined" && window.history.length > 1) router.history.back();
    else navigate({ to: "/" });
  }

  function reset() {
    setStep("phone");
    setOtp("");
    setPassword("");
    setError(null);
    setAttemptsLeft(null);
    setLocked(false);
    setLockSeconds(0);
  }

  // ─── UI ──────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12">

      {redirectTo === "cart" && (
        <div dir="rtl" className="mb-4 w-full max-w-md rounded-xl border border-yellow-400/40 bg-yellow-400/15 px-4 py-3 text-center text-sm font-bold text-yellow-200">
          ⚠️ برای تکمیل سفارش، ابتدا وارد حساب کاربری خود شوید
        </div>
      )}

      <div className="w-full max-w-md rounded-3xl glass-strong border border-white/10 p-6 md:p-8 shadow-2xl shadow-primary/10">

        {/* ── مرحله ۱: شماره موبایل ── */}
        {step === "phone" && (
          <form onSubmit={sendOtp} dir="rtl" className="space-y-5">
            <div className="text-center">
              <h1 className="text-2xl font-extrabold">ورود به پارس گلس</h1>
              <p className="mt-2 text-sm text-foreground/70">شماره موبایل خود را وارد کنید</p>
            </div>

            <div>
              <label className="mb-1 block text-xs text-foreground/70">شماره موبایل</label>
              <input
                type="tel" inputMode="numeric" dir="ltr" maxLength={11}
                placeholder="09xxxxxxxxx" value={phone}
                onChange={(e) => { setPhone(e.target.value.replace(/\D/g, "")); setError(null); }}
                className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-center text-lg tracking-widest font-mono focus:outline-none focus:border-primary"
                autoFocus
              />
            </div>

            {error && <p className="text-xs text-destructive text-center">{error}</p>}

            <button type="submit" disabled={loading || phone.length < 11}
              className="w-full rounded-xl btn-primary-gradient py-3 text-base font-bold shadow-lg shadow-primary/30 hover:opacity-90 disabled:opacity-60">
              {loading ? <span className="flex items-center justify-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />در حال بررسی...</span> : "ادامه"}
            </button>

            <p className="text-center text-[11px] text-foreground/50">
              برای ساخت حساب همکار با مدیر تماس بگیرید.
            </p>
          </form>
        )}

        {/* ── مرحله ۲-الف: OTP (کاربر عادی) ── */}
        {step === "otp" && (
          <form onSubmit={verifyOtp} dir="rtl" className="space-y-5">
            <div className="text-center">
              <h1 className="text-2xl font-extrabold">کد تأیید</h1>
              <p className="mt-2 text-sm text-foreground/70">
                کد ۶ رقمی ارسال‌شده به <span className="font-mono text-primary">{phone}</span> را وارد کنید
              </p>
            </div>

            <input
              type="tel" inputMode="numeric" dir="ltr" maxLength={6}
              placeholder="● ● ● ● ● ●" value={otp}
              onChange={(e) => { setOtp(e.target.value.replace(/\D/g, "").slice(0, 6)); setError(null); }}
              className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-4 text-center text-2xl tracking-[0.5em] font-mono focus:outline-none focus:border-primary"
              autoFocus
            />

            {error && (
              <p className="text-xs text-destructive text-center">
                {error}
                {attemptsLeft !== null && attemptsLeft > 0 && (
                  <span className="block mt-1 text-foreground/50">{attemptsLeft} تلاش باقی‌مانده</span>
                )}
              </p>
            )}

            <button type="submit" disabled={loading || otp.length < 6}
              className="w-full rounded-xl btn-primary-gradient py-3 text-base font-bold shadow-lg shadow-primary/30 hover:opacity-90 disabled:opacity-60">
              {loading ? <span className="flex items-center justify-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />در حال بررسی...</span> : "تأیید و ورود"}
            </button>

            <div className="text-center">
              {countdown.active ? (
                <div className="flex items-center justify-center gap-2 text-sm text-foreground/60">
                  <span>ارسال مجدد تا</span>
                  <span className="inline-flex items-center justify-center w-10 h-10 rounded-full border-2 border-primary/40 bg-primary/10 text-primary font-bold font-mono tabular-nums">
                    {countdown.seconds}
                  </span>
                  <span>ثانیه</span>
                </div>
              ) : (
                <button type="button" onClick={() => sendOtp()} disabled={loading}
                  className="text-sm text-primary underline underline-offset-2 hover:opacity-80 disabled:opacity-50">
                  ارسال مجدد کد
                </button>
              )}
            </div>

            <button type="button" onClick={reset}
              className="w-full text-xs text-foreground/40 hover:text-foreground/70 py-1">
              ← تغییر شماره موبایل
            </button>
          </form>
        )}

        {/* ── مرحله ۲-ب: رمز عبور (ادمین) ── */}
        {step === "password" && (
          <form onSubmit={verifyPassword} dir="rtl" className="space-y-5">
            <div className="text-center">
              <h1 className="text-2xl font-extrabold">ورود مدیریت</h1>
              <p className="mt-2 text-sm text-foreground/70">
                رمز عبور حساب <span className="font-mono text-primary">{phone}</span> را وارد کنید
              </p>
            </div>

            <div className="relative">
              <label className="mb-1 block text-xs text-foreground/70">رمز عبور</label>
              <input
                type={showPw ? "text" : "password"}
                placeholder="••••••••" value={password}
                disabled={locked}
                onChange={(e) => { setPassword(e.target.value); setError(null); }}
                className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-base focus:outline-none focus:border-primary disabled:opacity-50 pl-10"
                autoFocus
              />
              <button type="button" tabIndex={-1} onClick={() => setShowPw(v => !v)}
                className="absolute left-3 bottom-3 text-foreground/40 hover:text-foreground/70">
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {error && (
              <div className={`rounded-xl px-4 py-3 text-sm text-center ${locked ? "bg-red-500/15 border border-red-500/30 text-red-300" : "text-destructive"}`}>
                {error}
                {attemptsLeft !== null && attemptsLeft > 0 && !locked && (
                  <div className="mt-1 text-xs text-foreground/50">{attemptsLeft} تلاش باقی‌مانده</div>
                )}
                {locked && (
                  <div className="mt-2 text-xs font-mono tabular-nums">
                    {Math.ceil(lockSeconds / 60)} دقیقه ({lockSeconds}s) تا باز شدن
                  </div>
                )}
              </div>
            )}

            <button type="submit" disabled={loading || locked || !password}
              className="w-full flex items-center justify-center gap-2 rounded-xl btn-primary-gradient py-3 text-base font-bold shadow-lg shadow-primary/30 hover:opacity-90 disabled:opacity-60">
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {locked ? `قفل (${lockSeconds}s)` : loading ? "در حال ورود..." : "ورود به پنل"}
            </button>

            <button type="button" onClick={reset}
              className="w-full text-xs text-foreground/40 hover:text-foreground/70 py-1">
              ← تغییر شماره موبایل
            </button>
          </form>
        )}

      </div>
    </div>
  );
}
