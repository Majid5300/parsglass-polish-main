#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
#  ParsGlass — نصب آفلاین روی VPS ایرانی (بدون Docker، بدون npm install)
#  پیش‌فرض‌ها:
#    • Node.js از قبل نصب شده باشد
#    • پوشه‌ی server/node_modules از قبل آپلود شده باشد (توسط شما)
#    • فرانت‌اند از قبل build شده و در dist/client موجود است
#    • PostgreSQL روی سرور نصب و در حال اجراست
#  اجرا:  cd /var/www/parsglass && sudo bash deploy/setup.sh
# ═══════════════════════════════════════════════════════════════════
set -e

APP_DIR="/var/www/parsglass"
SERVER_DIR="$APP_DIR/server"

echo "╔══════════════════════════════════════════╗"
echo "║   ParsGlass — نصب آفلاین (بدون Docker)   ║"
echo "╚══════════════════════════════════════════╝"

# ─── 1. بررسی پیش‌نیازها ───
echo "▶ مرحله 1: بررسی پیش‌نیازها..."

if ! command -v node &>/dev/null; then
  echo "  ✗ Node.js نصب نیست. لطفاً ابتدا Node را نصب کن (نسخه 20 یا بالاتر)."
  exit 1
fi
echo "  ✓ Node: $(node -v)"

if [ ! -d "$SERVER_DIR/node_modules" ]; then
  echo "  ✗ پوشه‌ی server/node_modules پیدا نشد."
  echo "    فایل‌های node را در $SERVER_DIR/node_modules آپلود کن، سپس دوباره اجرا کن."
  exit 1
fi
echo "  ✓ server/node_modules موجود است"

if [ ! -f "$APP_DIR/dist/client/index.html" ]; then
  echo "  ✗ فرانت‌اند build شده (dist/client) پیدا نشد."
  echo "    یا dist/client را آپلود کن، یا روی یک سیستم دیگر 'npm run build' بزن و آپلود کن."
  exit 1
fi
echo "  ✓ dist/client (فرانت build شده) موجود است"

if [ ! -f "$SERVER_DIR/.env" ]; then
  echo "  ✗ فایل server/.env پیدا نشد. آن را بساز/ویرایش کن."
  exit 1
fi
echo "  ✓ server/.env موجود است"

# ─── 2. ساخت پوشه‌ها ───
echo "▶ مرحله 2: ساخت پوشه‌ی uploads و لاگ..."
mkdir -p "$SERVER_DIR/uploads"
touch /var/log/parsglass.log
echo "  ✓ انجام شد"

# ─── 3. اجرای migration دیتابیس ───
echo "▶ مرحله 3: اجرای migration (ساخت جداول)..."
cd "$SERVER_DIR"
npm run migrate
echo "  ✓ جداول ساخته شد"

# ─── 4. ساخت اکانت ادمین ───
echo "▶ مرحله 4: ساخت اکانت ادمین..."
npm run create-admin || echo "  ⚠️  ادمین احتمالاً از قبل وجود دارد"

# ─── 5. نصب و اجرای سرویس systemd ───
echo "▶ مرحله 5: نصب سرویس systemd..."
if command -v systemctl &>/dev/null; then
  cp "$APP_DIR/deploy/parsglass.service" /etc/systemd/system/parsglass.service
  systemctl daemon-reload
  systemctl enable parsglass
  systemctl restart parsglass
  sleep 3
  systemctl --no-pager status parsglass | head -n 8 || true
  echo "  ✓ سرویس parsglass اجرا شد"
else
  echo "  ⚠️  systemctl موجود نیست. سرویس را دستی اجرا کن:"
  echo "     cd $SERVER_DIR && PORT=80 node --import tsx src/index.ts"
fi

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║            ✓ نصب کامل شد!                 ║"
echo "╚══════════════════════════════════════════╝"
echo "  سایت باید در دسترس باشد روی:  http://<IP-سرور>"
echo ""
echo "  دستورات مفید:"
echo "    systemctl status parsglass     — وضعیت سرویس"
echo "    systemctl restart parsglass    — ری‌استارت"
echo "    tail -f /var/log/parsglass.log — مشاهده لاگ"
