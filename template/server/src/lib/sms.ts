/**
 * SMS provider seam — stubbed.
 *
 * The `otp_codes` table exists so phone-OTP login can be added without a
 * migration. Implement `sendSms` against a real provider and add the
 * request/verify routes; nothing else in the schema has to change.
 */
export type SmsResult = { ok: boolean; provider: string; detail?: string };

export async function sendSms(to: string, message: string): Promise<SmsResult> {
  const provider = process.env.SMS_PROVIDER ?? "mock";
  if (provider === "mock") {
    console.log(`[sms:mock] → ${to}: ${message}`);
    return { ok: true, provider };
  }
  return { ok: false, provider, detail: `SMS provider "${provider}" is not implemented` };
}
