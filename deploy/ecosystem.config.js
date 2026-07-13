// ─── PM2 — جایگزین اختیاری برای systemd ───
// اگر به‌جای systemd از pm2 استفاده می‌کنی (و pm2 روی سرور موجود است):
//   cd /var/www/parsglass && pm2 start deploy/ecosystem.config.js && pm2 save
// این هم API و هم فرانت استاتیک را با یک پراسس اجرا می‌کند.
module.exports = {
  apps: [
    {
      name: "parsglass",
      cwd: "/var/www/parsglass/server",
      script: "src/index.ts",
      interpreter: "node",
      interpreter_args: "--import tsx",
      env: {
        NODE_ENV: "production",
        // برای اجرا روی پورت 80 مستقیم: PORT: 80 (نیازمند دسترسی مناسب)
        PORT: 3001,
        HOST: "0.0.0.0",
      },
      env_file: "/var/www/parsglass/server/.env",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "500M",
      error_file: "/var/log/parsglass/api-error.log",
      out_file: "/var/log/parsglass/api-out.log",
    },
  ],
};
