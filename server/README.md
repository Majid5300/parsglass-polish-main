# Pars Glass API (Step 1)

Self-hosted REST backend for the Pars Glass storefront. Built with Fastify, Drizzle ORM and PostgreSQL. Runs independently from the frontend (Vite/TanStack Start).

## Requirements

- Node.js 20+
- PostgreSQL 14+

## Setup

```bash
cd server
cp .env.example .env   # then edit DATABASE_URL, JWT_SECRET, ADMIN_PHONE, ADMIN_PASSWORD
npm install
npm run migrate:generate   # (only after schema changes) emits SQL into ./drizzle
npm run migrate            # creates all tables
npm run create-admin       # inserts/updates the admin user from env vars
npm run dev                # http://localhost:3001
```

## What ships in Step 1

- Database schema (Drizzle) for: users, otp_codes, uploads, models, product_groups, products, product_models, price_adjustments, settings, banners, why_us, faq, new_models_rows, discounts, discount_redemptions, orders, order_items, notifications, articles.
- Auth:
  - `POST /auth/login` → `{ phone, password }` → `{ token, user: { phone, name, role } }`
  - `GET  /auth/me` → returns the current user, derived from the JWT.
  - `POST /auth/change-password` → `{ oldPassword, newPassword }` (admin uses this to rotate their password from the panel).
  - Passwords hashed with bcrypt. JWT signed with `JWT_SECRET`. Role is decided only by the server.
- `GET /health` for uptime checks.

Domain endpoints (models, products, orders, …) land in **Step 3**. The full contract lives in `../API.md`.

## Admin account (configurable, not hardcoded)

The admin is created by a CLI command, never baked into the frontend:

```bash
ADMIN_PHONE=09xxxxxxxxx ADMIN_PASSWORD='your-strong-password' npm run create-admin
```

Re-running the command rotates the password. The admin can also rotate their own password from the panel via `POST /auth/change-password` (old password required).

## Deploy on a VPS (sketch)

1. Install PostgreSQL, create a database + user.
2. `git clone` the repo, `cd server && npm ci`.
3. Set `.env` (or systemd `Environment=`) with `DATABASE_URL`, `JWT_SECRET`, etc.
4. `npm run migrate && ADMIN_PHONE=… ADMIN_PASSWORD=… npm run create-admin`.
5. Run with `npm run start` behind systemd, then nginx-proxy `/api/` → `http://127.0.0.1:3001/`.
6. Build the frontend with `VITE_API_BASE_URL` empty so it uses same-origin `/api`.