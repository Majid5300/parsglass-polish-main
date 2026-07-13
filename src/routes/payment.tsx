import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Copy, Upload, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  clearActiveInvoice,
  getOrCreateActiveInvoice,
  getPendingByInvoice,
  removePendingInvoice,
} from "@/lib/orders";
import type { CartItem } from "@/hooks/use-cart";
import { settingsApi, ordersApi, modelsApi } from "@/lib/api/endpoints";
import { getStoredUser } from "@/lib/auth-storage";
import { api, ApiError } from "@/lib/api/client";

/** Upload timeout — receipts are small images, but be forgiving on slow networks. */
const RECEIPT_UPLOAD_TIMEOUT_MS = 60_000;

async function uploadReceiptWithTimeout(file: File): Promise<{ url: string }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), RECEIPT_UPLOAD_TIMEOUT_MS);
  try {
    const fd = new FormData();
    fd.append("file", file);
    return await api.upload<{ url: string }>("/uploads/receipt", fd, {
      signal: controller.signal,
    });
  } catch (err: any) {
    if (err?.name === "AbortError" || controller.signal.aborted) {
      throw new Error("زمان آپلود رسید به پایان رسید. لطفاً دوباره تلاش کنید.");
    }
    if (err instanceof ApiError) {
      throw new Error(err.message || "خطا در آپلود رسید");
    }
    throw new Error(err?.message || "خطا در ارتباط با سرور هنگام آپلود رسید");
  } finally {
    clearTimeout(timeoutId);
  }
}

export const Route = createFileRoute("/payment")({
  component: PaymentPage,
});

function PaymentPage() {
  const navigate = useNavigate();
  const [invoice] = useState<string>(() =>
    typeof window === "undefined" ? "#0000" : getOrCreateActiveInvoice(),
  );
  const [pendingItems, setPendingItems] = useState<CartItem[]>([]);
  const [pendingTotalPrice, setPendingTotalPrice] = useState(0);
  const [pendingTotalUnits, setPendingTotalUnits] = useState(0);
  const [pendingDiscountCode, setPendingDiscountCode] = useState<string | undefined>();
  const [pendingAddress, setPendingAddress] = useState<string | undefined>();

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: () => settingsApi.get(),
    staleTime: 60_000,
  });

  const { data: allModels = [] } = useQuery({
    queryKey: ["models"],
    queryFn: () => modelsApi.list(),
    staleTime: 60_000,
  });

  const CARD = (settings as any)?.card || "";
  const IBAN = (settings as any)?.iban || "";
  const HOLDER = (settings as any)?.cardHolder || "";

  useEffect(() => {
    const refresh = () => {
      const p = getPendingByInvoice(invoice);
      if (p) {
        setPendingItems(p.items);
        setPendingTotalPrice(p.totalPrice);
        setPendingTotalUnits(p.totalUnits);
        setPendingDiscountCode((p as any).discountCode);
        setPendingAddress((p as any).address);
      }
    };
    refresh();
    window.addEventListener("orders-updated", refresh);
    return () => window.removeEventListener("orders-updated", refresh);
  }, [invoice]);

  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [orderCode, setOrderCode] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const rial = useMemo(() => pendingTotalPrice * 10, [pendingTotalPrice]);

  async function copy(text: string) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        toast.success("کپی شد ✓");
        return;
      }
    } catch { /* fall through to legacy path */ }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "0";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      if (ok) toast.success("کپی شد ✓");
      else toast.error("خطا در کپی");
    } catch {
      toast.error("خطا در کپی");
    }
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) {
      toast.error("حجم فایل نباید بیشتر از ۵ مگابایت باشد");
      return;
    }
    setReceiptFile(f);
    const reader = new FileReader();
    reader.onload = () => setReceiptPreview(String(reader.result));
    reader.readAsDataURL(f);
  }

  async function confirmPayment() {
    if (!receiptFile) {
      toast.error("لطفاً تصویر رسید را آپلود کنید");
      return;
    }
    if (pendingItems.length === 0) {
      toast.error("سبد خرید خالی است");
      return;
    }

    try {
      // ─── مرحله ۱: آپلود رسید به سرور ─────────────────────────────
      setUploading(true);
      const uploaded = await uploadReceiptWithTimeout(receiptFile);
      const receiptUrl = uploaded.url;
      setUploading(false);

      // ─── مرحله ۲: ثبت سفارش در API ──────────────────────────────
      setSubmitting(true);
      const user = getStoredUser();

      const order = await ordersApi.create({
        items: pendingItems.map((item) => {
          const fromCart = (item as any).modelId as string | undefined;
          const looksLikeUuid = (v?: string) =>
            !!v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
          let modelId: string | null = looksLikeUuid(fromCart) ? fromCart! : null;
          if (!modelId && item.modelName) {
            const match = allModels.find((m: any) => m.name === item.modelName);
            if (match) modelId = match.id;
          }
          return {
            productId: item.productId,
            modelId,
            quantity: item.qty,
            unitPrice: item.unitPrice,
          };
        }),
        discountCode: pendingDiscountCode,
        userAddress: pendingAddress ?? (user as any)?.address ?? "",
        receiptUrl,
      } as any);

      // ─── پاک‌سازی ─────────────────────────────────────────────────
      removePendingInvoice(invoice);
      clearActiveInvoice();

      setOrderCode(order.id.slice(0, 8).toUpperCase());
      setSuccess(true);

    } catch (err: any) {
      toast.error(err?.message || "خطا در ثبت سفارش");
    } finally {
      setUploading(false);
      setSubmitting(false);
    }
  }

  function finalize() {
    navigate({ to: "/profile/orders" as any });
  }

  const isLoading = uploading || submitting;
  const loadingText = uploading ? "در حال آپلود رسید..." : "در حال ثبت سفارش...";

  // ─── صفحه موفقیت ──────────────────────────────────────────────────────
  if (success) {
    return (
      <div dir="rtl" className="min-h-screen pb-24">
        <main className="mx-auto flex max-w-3xl flex-col items-center justify-center px-4 pt-20">
          <div className="success-check mb-6 flex h-24 w-24 items-center justify-center rounded-2xl bg-white">
            <Check className="check-icon h-14 w-14 text-emerald-500" strokeWidth={3} />
          </div>
          <p className="mb-2 text-center text-base font-extrabold">
            سفارش شما با کد #{orderCode} ثبت شد، در انتظار تایید مدیر
          </p>
          <p className="mb-8 text-center text-sm text-muted-foreground">
            برای پیگیری سفارش: پنل کاربری ← پیگیری سفارشات
          </p>
          <button
            onClick={finalize}
            className="rounded-xl btn-primary-gradient px-10 py-3 text-sm font-extrabold shadow-lg shadow-primary/30 hover:opacity-90"
          >
            تایید
          </button>
        </main>
        <style>{`
          .success-check { animation: pop .35s ease-out; }
          .check-icon { animation: draw .5s ease-out .2s both; }
          @keyframes pop { 0% { transform: scale(.6); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
          @keyframes draw { 0% { transform: scale(0); opacity: 0; } 60% { transform: scale(1.2); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
        `}</style>
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen pb-24">
      <header className="sticky top-0 z-40 w-full">
        <div className="glass-strong border-b border-white/10">
          <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
            <Link
              to="/cart"
              className="flex h-9 w-9 items-center justify-center rounded-xl glass hover:bg-white/10"
              aria-label="بازگشت"
            >
              <ArrowRight className="h-5 w-5 rotate-180" />
            </Link>
            <h1 className="text-base font-extrabold" style={{ color: "#0ea5e9" }}>
              پرداخت کارت به کارت
            </h1>
            <div className="w-9" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-4 py-6">
        {/* راهنما */}
        <div className="rounded-2xl glass p-4">
          <p className="text-xs leading-7 text-muted-foreground">
            بعد از انتقال وجه (کارت به کارت یا شبا) تصویر رسید رو آپلود کنید و دکمه تایید رو بزنید.
            سفارش بعد از بررسی مدیر تایید میشه.
          </p>
        </div>

        {/* کارت بانکی */}
        <div
          className="relative overflow-hidden rounded-2xl border border-white/15 p-5 shadow-2xl"
          style={{
            background: "linear-gradient(135deg, rgba(14,165,233,0.35), rgba(99,102,241,0.35) 60%, rgba(168,85,247,0.3))",
            backdropFilter: "blur(20px)",
          }}
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-extrabold tracking-wide" style={{ color: "#e0f2fe" }}>
              پارس گلس
            </h2>
            <div className="h-8 w-12 rounded-md bg-gradient-to-br from-yellow-200/80 to-yellow-500/80" />
          </div>

          <div className="mb-3 flex items-center gap-2">
            <button
              onClick={() => copy(CARD.replaceAll("-", ""))}
              className="flex shrink-0 items-center gap-1 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold hover:bg-white/25"
            >
              <Copy className="h-3.5 w-3.5" /> کپی
            </button>
            <div className="flex-1 text-left">
              <div className="font-mono text-sm font-bold tracking-wider" dir="ltr">{CARD}</div>
              <div className="mt-0.5 text-[11px] text-white/70">{HOLDER}</div>
            </div>
          </div>

          <div className="mb-3 flex items-center gap-2">
            <button
              onClick={() => copy(IBAN)}
              className="flex shrink-0 items-center gap-1 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold hover:bg-white/25"
            >
              <Copy className="h-3.5 w-3.5" /> کپی
            </button>
            <div className="flex-1 text-left">
              <div className="font-mono text-xs font-bold tracking-wider" dir="ltr">{IBAN}</div>
              <div className="mt-0.5 text-[11px] text-white/70">شماره شبا</div>
            </div>
          </div>

          <div className="flex items-center gap-2 border-t border-white/15 pt-3">
            <button
              onClick={() => copy(String(rial))}
              className="flex shrink-0 items-center gap-1 rounded-lg bg-white/20 px-3 py-1.5 text-xs font-bold hover:bg-white/30"
            >
              <Copy className="h-3.5 w-3.5" /> کپی به ریال
            </button>
            <div className="flex-1 text-left">
              <div className="text-base font-extrabold tabular-nums" dir="ltr">
                {pendingTotalPrice.toLocaleString("en-US")}
              </div>
              <div className="mt-0.5 text-[11px] text-white/70">مبلغ فاکتور (تومان)</div>
            </div>
          </div>
        </div>

        {/* آپلود رسید */}
        <div className="rounded-2xl glass p-4">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onFile}
          />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={isLoading}
            className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-white/20 bg-white/5 hover:bg-white/10 disabled:opacity-60"
          >
            {receiptPreview ? (
              <img src={receiptPreview} alt="رسید" className="h-full w-full object-contain" />
            ) : (
              <div className="flex flex-col items-center gap-2 text-muted-foreground">
                <Upload className="h-8 w-8" />
                <span className="text-xs font-bold">محل آپلود تصویر رسید</span>
                <span className="text-[11px] opacity-60">حداکثر ۵ مگابایت</span>
              </div>
            )}
          </button>

          <p className="mt-4 text-[11px] leading-6 text-muted-foreground">
            فاکتور شما بعد از حداکثر ۸ ساعت تایید میشه. برای پیگیری از پنل کاربری ← پیگیری سفارش استفاده کنید.
          </p>

          <div className="mt-4 flex justify-end">
            <button
              onClick={confirmPayment}
              disabled={isLoading || !receiptFile}
              className="flex items-center gap-2 rounded-xl btn-primary-gradient px-8 py-2.5 text-sm font-extrabold shadow-lg shadow-primary/30 hover:opacity-90 disabled:opacity-60"
            >
              {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {isLoading ? loadingText : "تایید و ثبت سفارش"}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
