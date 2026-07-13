import type { FastifyInstance, FastifyRequest } from "fastify";
import { sendOtpSms } from "../lib/sms.js";
import { eq, and, gt, isNull, count, gte } from "drizzle-orm";
import { db, schema } from "../db/client.js";
import { verifyPassword } from "../lib/auth.js";

// ─── Rate-limit config ───────────────────────────────────────────────────────
const OTP_WINDOW_MS = 60 * 60 * 1000;   // ۱ ساعت
const OTP_MAX_ATTEMPTS = 4;              // حداکثر ۴ بار در ۱ ساعت (ارسال)
const OTP_EXPIRY_SECONDS = 120;          // کد ۲ دقیقه معتبره
const OTP_RESEND_COOLDOWN_SECONDS = 60;  // ۶۰ ثانیه بین هر ارسال

// Persistent lockout for OTP verification (regular users)
const OTP_VERIFY_MAX = 5;
const OTP_VERIFY_LOCKOUT_MS = 60 * 60 * 1000; // 1 hour
const OTP_VERIFY_MESSAGE =
  "به دلیل ورود اشتباه بیش از ۵ بار، امکان تلاش مجدد تا ۱ ساعت دیگر وجود ندارد.";

// Persistent lockout for admin password login
const ADMIN_LOGIN_MAX = 4;
const ADMIN_LOGIN_LOCKOUT_MS = 3 * 60 * 60 * 1000; // 3 hours
const ADMIN_LOGIN_MESSAGE =
  "به دلیل تلاش‌های ناموفق، امکان ورود تا ۳ ساعت دیگر وجود ندارد.";

// ─── Helpers for the persistent login_attempts table ─────────────────────────
function getClientIp(req: FastifyRequest): string {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.length > 0) {
    return xff.split(",")[0]!.trim();
  }
  return req.socket.remoteAddress ?? "unknown";
}

async function getAttempt(identifier: string) {
  const [row] = await db
    .select()
    .from(schema.loginAttempts)
    .where(eq(schema.loginAttempts.identifier, identifier))
    .limit(1);
  return row ?? null;
}

/**
 * Check whether the given identifier is currently locked out. Returns the
 * number of seconds left in the lockout window, or 0 if not locked.
 * If the previous lockout window has fully expired, the row is cleared so
 * the counter starts fresh.
 */
async function checkLockout(
  identifier: string,
  maxAttempts: number,
  lockoutMs: number,
): Promise<number> {
  const row = await getAttempt(identifier);
  if (!row) return 0;
  const last = row.lastAttemptAt.getTime();
  const now = Date.now();
  if (row.attemptCount >= maxAttempts) {
    const unlockAt = last + lockoutMs;
    if (now < unlockAt) {
      return Math.ceil((unlockAt - now) / 1000);
    }
    // Lockout window fully elapsed → clear counter.
    await db
      .delete(schema.loginAttempts)
      .where(eq(schema.loginAttempts.identifier, identifier));
    return 0;
  }
  return 0;
}

async function bumpAttempt(identifier: string): Promise<number> {
  const row = await getAttempt(identifier);
  const now = new Date();
  if (!row) {
    await db
      .insert(schema.loginAttempts)
      .values({ identifier, attemptCount: 1, lastAttemptAt: now });
    return 1;
  }
  const nextCount = row.attemptCount + 1;
  await db
    .update(schema.loginAttempts)
    .set({ attemptCount: nextCount, lastAttemptAt: now })
    .where(eq(schema.loginAttempts.identifier, identifier));
  return nextCount;
}

async function resetAttempt(identifier: string) {
  await db
    .delete(schema.loginAttempts)
    .where(eq(schema.loginAttempts.identifier, identifier));
}

export default async function otpRoutes(app: FastifyInstance) {

  // ─── POST /auth/otp/send ─────────────────────────────────────────────────
  app.post("/auth/otp/send", async (req, reply) => {
    const { phone } = req.body as { phone?: string };

    if (!phone || !/^09\d{9}$/.test(phone)) {
      return reply.code(400).send({ message: "شماره موبایل معتبر نیست" });
    }

    // ─── Rate-limit send frequency (4 sends / hour) ─────────────────────
    const windowStart = new Date(Date.now() - OTP_WINDOW_MS);
    const [{ value: recentCount }] = await db
      .select({ value: count() })
      .from(schema.otpCodes)
      .where(
        and(
          eq(schema.otpCodes.phone, phone),
          gte(schema.otpCodes.createdAt, windowStart),
        ),
      );

    if (recentCount >= OTP_MAX_ATTEMPTS) {
      return reply.code(429).send({
        message:
          "شما تا ۴ بار در ساعت می‌توانید درخواست کد ارسال کنید. لطفاً یک ساعت دیگر دوباره تلاش کنید.",
        retryAfterSeconds: Math.ceil(OTP_WINDOW_MS / 1000),
      });
    }

    // ─── Resend cooldown (60s) ──────────────────────────────────────────
    const cooldownStart = new Date(Date.now() - OTP_RESEND_COOLDOWN_SECONDS * 1000);
    const recentOtps = await db
      .select()
      .from(schema.otpCodes)
      .where(
        and(
          eq(schema.otpCodes.phone, phone),
          gte(schema.otpCodes.createdAt, cooldownStart),
        ),
      )
      .limit(1);

    if (recentOtps.length > 0) {
      const lastSent = recentOtps[0].createdAt.getTime();
      const secondsLeft = Math.ceil(
        (lastSent + OTP_RESEND_COOLDOWN_SECONDS * 1000 - Date.now()) / 1000,
      );
      return reply.code(429).send({
        message: `لطفاً ${secondsLeft} ثانیه صبر کنید`,
        retryAfterSeconds: secondsLeft,
      });
    }

    // ─── Route admins to password login instead ─────────────────────────
    const [existingUser] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.phone, phone))
      .limit(1);

    if (existingUser?.role === "admin" && existingUser?.passwordHash) {
      return reply.code(200).send({
        sent: false,
        isAdmin: true,
        expiresInSeconds: 0,
        cooldownSeconds: 0,
      });
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_SECONDS * 1000);

    await db.insert(schema.otpCodes).values({ phone, code, expiresAt });

    const smsResult = await sendOtpSms(phone, code);
    if (!smsResult.success) {
      app.log.error(`[OTP] SMS send failed: ${smsResult.error}`);
    }

    // devCode is gated by an EXPLICIT env var (not just NODE_ENV), so a
    // misconfigured production server can't accidentally leak/bypass OTP.
    const debugEnabled = process.env.ENABLE_OTP_DEBUG === "true";

    return reply.code(200).send({
      sent: true,
      isAdmin: false,
      expiresInSeconds: OTP_EXPIRY_SECONDS,
      cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      ...(debugEnabled && { devCode: code }),
    });
  });

  // ─── POST /auth/otp/verify ───────────────────────────────────────────────
  app.post("/auth/otp/verify", async (req, reply) => {
    const { phone, code } = req.body as { phone?: string; code?: string };

    if (!phone || !/^09\d{9}$/.test(phone)) {
      return reply.code(400).send({ message: "شماره موبایل معتبر نیست" });
    }
    if (!code || !/^\d{6}$/.test(code)) {
      return reply.code(400).send({ message: "کد باید ۶ رقم باشد" });
    }

    // Persistent lockout keyed by phone: 5 wrong attempts → 1h lockout.
    const otpKey = `otp:${phone}`;
    const remaining = await checkLockout(otpKey, OTP_VERIFY_MAX, OTP_VERIFY_LOCKOUT_MS);
    if (remaining > 0) {
      return reply.code(429).send({
        message: OTP_VERIFY_MESSAGE,
        retryAfterSeconds: remaining,
      });
    }

    const now = new Date();
    const [otp] = await db
      .select()
      .from(schema.otpCodes)
      .where(
        and(
          eq(schema.otpCodes.phone, phone),
          eq(schema.otpCodes.code, code),
          gt(schema.otpCodes.expiresAt, now),
          isNull(schema.otpCodes.consumedAt),
        ),
      )
      .limit(1);

    if (!otp) {
      const nextCount = await bumpAttempt(otpKey);
      if (nextCount >= OTP_VERIFY_MAX) {
        return reply.code(429).send({
          message: OTP_VERIFY_MESSAGE,
          retryAfterSeconds: Math.ceil(OTP_VERIFY_LOCKOUT_MS / 1000),
        });
      }
      return reply.code(401).send({
        message: "کد اشتباه یا منقضی شده است",
        attemptsLeft: OTP_VERIFY_MAX - nextCount,
      });
    }

    await db
      .update(schema.otpCodes)
      .set({ consumedAt: now })
      .where(eq(schema.otpCodes.id, otp.id));

    let [user] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.phone, phone))
      .limit(1);

    if (!user) {
      [user] = await db
        .insert(schema.users)
        .values({ phone, name: "", family: "", address: "", role: "user" })
        .returning();
    }

    if (user.blocked) {
      return reply.code(403).send({ message: "حساب کاربری شما مسدود است" });
    }

    // Successful verification → clear the counter.
    await resetAttempt(otpKey);

    const payload = {
      phone: user.phone,
      role: user.role as "admin" | "user",
      name: user.name,
    };
    const token = await reply.jwtSign(payload, { expiresIn: "30d" });

    return reply.code(200).send({
      token,
      user: { phone: user.phone, name: user.name, role: user.role },
    });
  });

  // ─── POST /auth/login (Admin password — persistent, phone + IP) ─────────
  app.post("/auth/login", async (req, reply) => {
    const ip = getClientIp(req);
    const { phone, password } = req.body as { phone?: string; password?: string };

    if (!phone || !password) {
      return reply.code(400).send({ message: "شماره و رمز عبور الزامیست" });
    }

    // Track failed attempts under BOTH phone and IP keys. Either being
    // over the threshold locks the request out.
    const phoneKey = `admin-phone:${phone}`;
    const ipKey = `admin-ip:${ip}`;

    const [phoneLeft, ipLeft] = await Promise.all([
      checkLockout(phoneKey, ADMIN_LOGIN_MAX, ADMIN_LOGIN_LOCKOUT_MS),
      checkLockout(ipKey, ADMIN_LOGIN_MAX, ADMIN_LOGIN_LOCKOUT_MS),
    ]);
    const lockoutLeft = Math.max(phoneLeft, ipLeft);
    if (lockoutLeft > 0) {
      return reply.code(429).send({
        message: ADMIN_LOGIN_MESSAGE,
        retryAfterSeconds: lockoutLeft,
        attemptsLeft: 0,
      });
    }

    // CRITICAL: bump the counter BEFORE any DB lookup, so response timing
    // and success/failure can't be used to enumerate valid admin phones.
    const [phoneCount, ipCount] = await Promise.all([
      bumpAttempt(phoneKey),
      bumpAttempt(ipKey),
    ]);
    const worstCount = Math.max(phoneCount, ipCount);
    const attemptsLeft = Math.max(0, ADMIN_LOGIN_MAX - worstCount);

    const [u] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.phone, phone))
      .limit(1);

    const passwordOk =
      !!u && !!u.passwordHash && u.role === "admin" && !u.blocked
        ? await verifyPassword(password, u.passwordHash)
        : false;

    if (!passwordOk) {
      if (worstCount >= ADMIN_LOGIN_MAX) {
        return reply.code(429).send({
          message: ADMIN_LOGIN_MESSAGE,
          retryAfterSeconds: Math.ceil(ADMIN_LOGIN_LOCKOUT_MS / 1000),
          attemptsLeft: 0,
        });
      }
      return reply.code(401).send({
        message: "شماره یا رمز عبور اشتباه است",
        attemptsLeft,
      });
    }

    // Success → clear both counters.
    await Promise.all([resetAttempt(phoneKey), resetAttempt(ipKey)]);

    const payload = { phone: u!.phone, role: "admin" as const, name: u!.name };
    const token = await reply.jwtSign(payload, { expiresIn: "8h" });
    return { token, user: { phone: u!.phone, name: u!.name, role: "admin" } };
  });
}
