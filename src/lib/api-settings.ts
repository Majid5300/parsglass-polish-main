// TODO: migrate to Supabase
// API credentials store. Currently localStorage; when Cloud is enabled these
// should move to Supabase Edge Function Secrets so private keys never reach
// the browser bundle.

export type OtpProvider = "kavenegar" | "smsir";
export type ZarinpalMode = "sandbox" | "live";

export type ApiSettings = {
  otp: {
    provider: OtpProvider;
    apiKey: string; // TODO: migrate to Supabase (never store on client)
    sender: string;
  };
  zarinpal: {
    merchantId: string; // TODO: migrate to Supabase
    mode: ZarinpalMode;
  };
};

/** Public "view" shape used by the admin UI — same shape, alias kept for clarity. */
export type ApiSettingsView = ApiSettings;

const KEY = "parsglass_api_settings_v1";

const DEFAULTS: ApiSettings = {
  otp: { provider: "kavenegar", apiKey: "", sender: "" },
  zarinpal: { merchantId: "", mode: "sandbox" },
};

// TODO: replace with Supabase query (or server function reading secrets)
export function getApiSettings(): ApiSettings {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const stored = JSON.parse(raw);
    return {
      otp: { ...DEFAULTS.otp, ...(stored.otp || {}) },
      zarinpal: { ...DEFAULTS.zarinpal, ...(stored.zarinpal || {}) },
    };
  } catch {
    return DEFAULTS;
  }
}

// TODO: migrate to Supabase: write secrets via secure server function
export function saveApiSettings(s: ApiSettings) {
  localStorage.setItem(KEY, JSON.stringify(s));
  window.dispatchEvent(new Event("admin-updated"));
}

/** Mock connection test triggered from the admin panel with a test phone number. */
export async function testOtpConnection(testPhone: string): Promise<{ ok: boolean; message: string }> {
  await new Promise((r) => setTimeout(r, 600));
  if (!/^09\d{9}$/.test(testPhone)) return { ok: false, message: "شماره تستی معتبر نیست" };
  return { ok: true, message: `پیامک تستی به ${testPhone} ارسال شد (شبیه‌سازی)` };
}

export async function testZarinpalConnection(): Promise<{ ok: boolean; message: string }> {
  await new Promise((r) => setTimeout(r, 600));
  return { ok: true, message: "اتصال زرین‌پال بررسی شد (شبیه‌سازی)" };
}
