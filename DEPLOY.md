# ParsGlass — راهنمای Deploy روی VPS ایرانی (بدون Docker / بدون npm install)

این نسخه طوری آماده شده که روی یک سرور محدود ایرانی (بدون دسترسی به Docker و بدون
امکان `npm install`) اجرا شود. کل اپ با **یک پراسس Node.js** بالا می‌آید:
بک‌اند Fastify هم API را سرو می‌کند، هم فایل‌های آپلود، و هم **فرانت‌اند استاتیک** را.
پس نه به nginx نیاز داری، نه به یک پراسس جدا برای فرانت.

## معماری

```
یک پراسس Node  ──┬── /            → فرانت استاتیک (dist/client)  + SPA fallback
(server/index.ts)├── /api/*       → REST API (Fastify)
                 ├── /uploads/*   → فایل‌های آپلودی کاربران
                 └── /sitemap.xml, /robots.txt
        ↕
   PostgreSQL (روی همان سرور یا جای دیگر)
```

## چیزهایی که باید روی سرور موجود باشد

1. **Node.js** نسخه 20 یا بالاتر
2. **PostgreSQL** نصب و در حال اجرا، همراه با یک دیتابیس و یوزر
3. پوشه‌ی **`server/node_modules`** (این را خودت آپلود می‌کنی — چون سرور `npm install` ندارد)
4. پوشه‌ی **`dist/client`** (فرانت build شده — داخل همین پکیج هست)

> نکته: `node_modules` ریشه‌ی پروژه **لازم نیست**، چون فرانت از قبل build شده.
> فقط `server/node_modules` را آپلود کن.

## مراحل نصب

### ۱) آپلود پروژه
```bash
scp -r parsglass_full/ user@your-vps:/var/www/parsglass
# و server/node_modules را جداگانه در همان مسیر آپلود کن:
#   /var/www/parsglass/server/node_modules
```

### ۲) آماده‌سازی PostgreSQL (اگر از قبل انجام نشده)
```bash
sudo -u postgres psql -c "CREATE USER parsglass WITH PASSWORD 'M@jid5300bbbb';"
sudo -u postgres psql -c "CREATE DATABASE parsglass OWNER parsglass;"
```

### ۳) بررسی/ویرایش `server/.env`
فایل `server/.env` از قبل با مقادیر تو پر شده است. فقط چک کن:
- `DATABASE_URL` — رمز عبورت. **اگر رمز شامل `@` باشد باید `%40` بنویسی**
  (رمز فعلی `M@jid5300bbbb` به‌صورت `M%40jid5300bbbb` در URL کدگذاری شده است).
- `PUBLIC_BASE_URL` — آدرس یا IP سایتت
- `ADMIN_PHONE` / `ADMIN_PASSWORD` — اکانت ادمین

### ۴) اجرای اسکریپت نصب (migration + admin + سرویس)
```bash
cd /var/www/parsglass
sudo bash deploy/setup.sh
```
این اسکریپت:
- جداول دیتابیس را می‌سازد (`npm run migrate`)
- اکانت ادمین را می‌سازد (`npm run create-admin`)
- سرویس systemd را نصب و اجرا می‌کند (روی پورت 80)

تمام! سایت روی `http://<IP-سرور>` بالا می‌آید.

## اجرای دستی (بدون systemd)
```bash
cd /var/www/parsglass/server
npm run migrate         # فقط بار اول
npm run create-admin    # فقط بار اول
PORT=80 node --import tsx src/index.ts
```

## دستورات مفید (systemd)
```bash
systemctl status parsglass       # وضعیت
systemctl restart parsglass      # ری‌استارت
systemctl stop parsglass         # توقف
tail -f /var/log/parsglass.log   # لاگ زنده
```

## استفاده از nginx (اختیاری — برای دامنه یا SSL)
اگر خواستی nginx جلوی اپ باشد:
1. در `server/.env` مقدار `PORT=3001` بگذار
2. در `deploy/parsglass.service` خط `Environment=PORT=80` را کامنت کن و سرویس را ری‌استارت کن
3. فایل `deploy/nginx.conf` را در `/etc/nginx/sites-available/parsglass` کپی و فعال کن

## به‌روزرسانی فرانت‌اند (اگر تغییری دادی)
build فرانت باید روی یک سیستم با اینترنت (نه سرور) انجام شود:
```bash
npm install          # روی سیستم خودت
npm run build        # خروجی در dist/client
```
سپس فقط پوشه‌ی `dist/client` را روی سرور جایگزین کن و سرویس را ری‌استارت کن.

## عیب‌یابی
- **سایت بالا نمی‌آید:** `tail -f /var/log/parsglass.log`
- **خطای دیتابیس:** `DATABASE_URL` و روشن‌بودن PostgreSQL را چک کن (`systemctl status postgresql`)
- **خطای پورت 80 (EACCES):** سرویس را با root اجرا کن یا از nginx استفاده کن
- **پیامک واقعی می‌خواهی:** در `server/.env` مقدار `SMS_PROVIDER` را `smsir` یا `kavenegar` بگذار و کلیدها را پر کن
