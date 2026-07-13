/**
 * SMS Service — پارس گلس
 *
 * ─── راه‌اندازی ───────────────────────────────────────────────────────────
 * ۱. یکی از providers زیر رو انتخاب کن
 * ۲. توی .env مقادیر لازم رو بذار
 * ۳. تابع sendSms رو uncomment کن
 *
 * ─── متغیرهای .env لازم ──────────────────────────────────────────────────
 *
 * SMS.ir:
 *   SMS_PROVIDER=smsir
 *   SMSIR_API_KEY=your_api_key_here
 *   SMSIR_LINE_NUMBER=3000xxxxx
 *
 * کاوه‌نگار (Kavenegar):
 *   SMS_PROVIDER=kavenegar
 *   KAVENEGAR_API_KEY=your_api_key_here
 *   KAVENEGAR_SENDER=10008663
 *
 * ─── تست ─────────────────────────────────────────────────────────────────
 * در حالت mock کد توی لاگ سرور چاپ میشه:
 *   docker compose logs -f backend
 */

export type SmsResult = { success: boolean; error?: string };

// ─── Config resolver ─────────────────────────────────────────────────────
// Admin panel writes SMS provider + credentials to the site settings row
// (via PUT /api/settings). Read those first, then fall back to environment
// variables so existing deployments keep working.
type SmsSettings = {
  provider?: string;
  apiKey?: string;
  sender?: string;         // Kavenegar sender number
  lineNumber?: string;     // SMS.ir line number
  templateId?: number;     // SMS.ir OTP template id
};

async function loadSmsSettings(): Promise<SmsSettings> {
  try {
    const { db, schema } = await import("../db/client.js");
    const { eq } = await import("drizzle-orm");
    const [row] = await db.select().from(schema.settings).where(eq(schema.settings.id, 1)).limit(1);
    const data = (row?.data as any) ?? {};
    // Admin panel stores SMS config under `sms` or legacy `otp`.
    const raw = data.sms ?? data.otp ?? {};
    return {
      provider: raw.provider,
      apiKey: raw.apiKey,
      sender: raw.sender,
      lineNumber: raw.lineNumber,
      templateId: typeof raw.templateId === "number" ? raw.templateId : undefined,
    };
  } catch (e) {
    console.warn("[SMS] failed to read settings from DB:", (e as Error).message);
    return {};
  }
}

function pick<T>(...vals: (T | undefined | null | "")[]): T | undefined {
  for (const v of vals) if (v !== undefined && v !== null && v !== "") return v as T;
  return undefined;
}

export async function sendOtpSms(phone: string, code: string): Promise<SmsResult> {
  const text = `کد ورود پارس گلس: ${code}\n(معتبر تا ۲ دقیقه)`;
  const dbCfg = await loadSmsSettings();
  const provider = pick(dbCfg.provider, process.env.SMS_PROVIDER) ?? "mock";

  switch (provider) {

    // ─── SMS.ir ───────────────────────────────────────────────────────────
    case "smsir": {
      const apiKey = pick(dbCfg.apiKey, process.env.SMSIR_API_KEY);
      const lineNumber = pick(dbCfg.lineNumber, dbCfg.sender, process.env.SMSIR_LINE_NUMBER);
      const templateId = pick(dbCfg.templateId, process.env.SMSIR_TEMPLATE_ID ? Number(process.env.SMSIR_TEMPLATE_ID) : undefined) ?? 100000;
      if (!apiKey || !lineNumber) {
        console.error("[SMS] SMSIR_API_KEY or SMSIR_LINE_NUMBER not set");
        return { success: false, error: "SMS config missing" };
      }
      try {
        const res = await fetch("https://api.sms.ir/v1/send/verify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": apiKey,
          },
          body: JSON.stringify({
            mobile: phone,
            templateId,
            parameters: [{ name: "Code", value: code }],
          }),
        });
        const json = await res.json() as any;
        if (json.status === 1) return { success: true };
        return { success: false, error: json.message };
      } catch (e: any) {
        return { success: false, error: e.message };
      }
    }

    // ─── کاوه‌نگار ─────────────────────────────────────────────────────────
    case "kavenegar": {
      const apiKey = pick(dbCfg.apiKey, process.env.KAVENEGAR_API_KEY);
      const sender = pick(dbCfg.sender, process.env.KAVENEGAR_SENDER) ?? "10008663";
      if (!apiKey) {
        console.error("[SMS] KAVENEGAR_API_KEY not set");
        return { success: false, error: "SMS config missing" };
      }
      try {
        const url = `https://api.kavenegar.com/v1/${apiKey}/sms/send.json`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            receptor: phone,
            sender,
            message: text,
          }).toString(),
        });
        const json = await res.json() as any;
        if (json.return?.status === 200) return { success: true };
        return { success: false, error: json.return?.message };
      } catch (e: any) {
        return { success: false, error: e.message };
      }
    }

    // ─── Mock (پیش‌فرض — برای توسعه) ─────────────────────────────────────
    default: {
      console.info(`[SMS MOCK] phone=${phone} code=${code}`);
      return { success: true };
    }
  }
}
