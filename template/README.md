# Storefront template

A minimal, RTL-first e-commerce template: customer storefront, customer account
panel, and admin panel, on the same stack as the ParsGlass app in the repository
root (React 19 + TanStack Start/Router + Tailwind v4 · Fastify + Drizzle +
PostgreSQL).

It is deliberately **niche-agnostic** — no "device model" or "glass type"
concepts anywhere. The catalog is categories → products → variants, with a free
-form `attributes` JSON bag for anything store-specific, so the same code can
back a second wholesale/mobile-accessories store without a migration.

Everything is self-contained. Nothing here touches the project in the repository
root, and the root project still builds exactly as before.

---

## What's in it

**Storefront** — home (hero, category tiles, featured, new arrivals) · product
listing with search, category/brand/price/stock filters and sorting (all in the
URL) · product detail with gallery, variants, quantity and specs · cart ·
checkout · sign-in/register.

**Customer account** — overview · order history and order detail · address book ·
profile and password.

**Admin** — dashboard with stats and a 14-day revenue chart · product CRUD with
variants, image upload and a JSON spec editor · category CRUD · order list and
status management · customer list with blocking · store settings.

Seeded with 6 categories, 35 products, variants, a demo customer and three
orders in different states, so every screen has real content on first boot.

---

## Folder structure

```
template/
├─ src/                          Frontend (TanStack Start, SPA mode)
│  ├─ routes/                    File-based routes — the URL map
│  │  ├─ __root.tsx              App shell: <html dir="rtl">, providers, toaster
│  │  ├─ index.tsx               /
│  │  ├─ products.index.tsx      /products          (filters live in search params)
│  │  ├─ products.$slug.tsx      /products/:slug
│  │  ├─ cart.tsx  checkout.tsx  auth.tsx
│  │  ├─ account.tsx             Guarded layout + nav
│  │  ├─ account.*.tsx           Overview, orders, order detail, addresses, profile
│  │  ├─ admin.tsx               Guarded layout + sidebar (role === "admin")
│  │  └─ admin.*.tsx             Dashboard, products, categories, orders, customers, settings
│  ├─ components/
│  │  ├─ ui/                     Small shadcn-style primitives (button, input, dialog, …)
│  │  ├─ layout/                 Header, footer, page container, storefront shell
│  │  ├─ catalog/                Product card/grid, filters, gallery, pagination, stepper
│  │  ├─ cart/                   Cart drawer, line item, order summary
│  │  ├─ account/                Address form, account nav, status badges
│  │  └─ admin/                  Admin shell, sidebar, stat cards, product form, uploader
│  ├─ hooks/                     use-auth, use-cart (localStorage-backed store)
│  ├─ lib/api/                   client · endpoints · types · query-keys
│  ├─ lib/                       format (money/date), utils (cn)
│  └─ styles.css                 Design tokens — change these to re-skin
│
├─ server/                       Backend (Fastify + Drizzle)
│  ├─ src/db/schema.ts           The whole data model
│  ├─ src/db/demo-catalog.ts     Seed data — replace for a real store
│  ├─ src/routes/                auth · products · categories · orders · addresses ·
│  │                             users · uploads · settings · stats
│  ├─ src/lib/                   env · auth (bcrypt+JWT) · images (sharp) ·
│  │                             payment (STUB) · sms (STUB) · pagination · slug
│  ├─ src/scripts/               migrate · seed · create-admin
│  └─ drizzle/                   Generated SQL migrations (committed)
│
├─ docker/
│  ├─ Dockerfile.backend         Multi-stage: deps → tsc → slim runtime
│  ├─ Dockerfile.frontend        Multi-stage: build SPA → nginx
│  ├─ Dockerfile.nginx           Edge proxy, ${SERVER_NAME} from .env
│  ├─ nginx/frontend.conf        Static SPA + fallback (inside frontend container)
│  ├─ nginx/default.conf.template  Edge routing + host validation
│  └─ npm-cache/                 Offline npm cache (built by offline:prepare)
│
├─ scripts/
│  ├─ prepare-offline.mjs        Builds the air-gapped bundle
│  └─ postbuild.mjs              Materialises dist/client/index.html
│
├─ docker-compose.yml            4 services: db · backend · frontend · nginx
└─ .env.example                  The single env file — copy to .env
```

---

## Running locally

You need Node 20+ and a PostgreSQL you can reach.

```bash
cd template

# 1. Backend
cd server
npm install
cp .env.example ../.env          # or create server/.env — see note below
npm run db:migrate               # create the tables
npm run db:seed                  # demo catalog + admin + demo customer
npm run dev                      # API on http://localhost:3001

# 2. Frontend, in a second terminal
cd template
npm install
npm run dev                      # app on http://localhost:5173
```

For local development the backend reads a `server/.env` (via `dotenv`). The
single root `.env` is what **Docker Compose** uses; locally the two can differ.
A minimal `server/.env`:

```
DATABASE_URL=postgres://shop:shop@localhost:5432/shop
JWT_SECRET=any-32-plus-character-string-for-local-dev
ADMIN_PHONE=09120000001
ADMIN_PASSWORD=admin12345
```

The Vite dev server talks to the API through `VITE_API_BASE_URL`. It defaults to
`/api` on the same origin, which is what the Docker deployment provides; for
local dev with the API on another port, set it:

```bash
VITE_API_BASE_URL=http://localhost:3001/api npm run dev
```

**Seeded logins** — admin: `ADMIN_PHONE` / `ADMIN_PASSWORD` from your env.
Demo customer: `09120000000` / `demo12345`.

### Useful commands

| Where      | Command                  | Does                                        |
| ---------- | ------------------------ | ------------------------------------------- |
| `template` | `npm run dev`            | Vite dev server                             |
| `template` | `npm run build`          | Production build → `dist/client`            |
| `template` | `npm run lint`           | ESLint                                      |
| `template` | `npm run typecheck`      | `tsc --noEmit`                              |
| `server`   | `npm run dev`            | API with reload                             |
| `server`   | `npm run build`          | Compile TypeScript → `dist`                 |
| `server`   | `npm run db:generate`    | Generate a migration after editing `schema.ts` |
| `server`   | `npm run db:migrate`     | Apply pending migrations                    |
| `server`   | `npm run db:seed`        | Seed (idempotent — skips a populated catalog) |
| `server`   | `npm run create-admin`   | Create or reset an admin account            |

---

## Deploying to a server with no internet

The target is a VPS that can run `docker compose up -d --build` and nothing
else — no npm registry, no Docker Hub, no package mirror. Two things normally
break in that situation, and both are handled here:

1. **`npm install` inside the build.** Solved with an npm cache committed into
   the bundle. Both Dockerfiles run `npm ci --offline --cache /npm-cache`, which
   fails loudly rather than silently reaching for the network.
2. **`FROM node:22-alpine` needing a pull.** Solved by shipping the base images
   as a `docker save` tarball, loaded once on the server.

### On your machine (with internet)

```bash
cd template
npm install
cd server && npm install && cd ..

npm run offline:prepare
```

That script:

- fills `docker/npm-cache/` with every package both builds need — resolved for
  **linux/musl/x64**, not for Windows. This is the part that matters for native
  packages: without the platform override, npm would cache
  `@img/sharp-win32-x64` and the Alpine build would try to download
  `@img/sharp-linuxmusl-x64` on a machine with no internet. It also verifies
  `@img/sharp-linuxmusl-x64`, `@img/sharp-libvips-linuxmusl-x64`,
  `@rollup/rollup-linux-x64-musl`, `@tailwindcss/oxide-linux-x64-musl` and
  `lightningcss-linux-x64-musl` are present, and **fails the build** if any is
  missing — while you still have internet to fix it.
- pulls the pinned base images and saves them to `docker/images.tar`.

Then zip the whole `template/` folder — including `docker/npm-cache/` and
`docker/images.tar` — and copy it to the server.

`npm run offline:npm` and `npm run offline:images` refresh just one half.

### On the server (no internet)

```bash
unzip template.zip && cd template

docker load -i docker/images.tar     # once, and again if you change the pins

cp .env.example .env
nano .env                            # see below — several values have no default

docker compose up -d --build
```

Migrations and the seed run automatically as the backend container starts, so
there is no manual database step. Both are idempotent — restarting never
duplicates data or clobbers a populated catalog.

### What you must set in `.env`

`.env` sits next to `docker-compose.yml` and holds **both** frontend and backend
variables, because that is the only env file Compose reads for `${VAR}`
substitution.

| Variable            | Notes                                                              |
| ------------------- | ------------------------------------------------------------------ |
| `SERVER_NAME`       | Your real domain. Becomes nginx's `server_name`.                    |
| `POSTGRES_PASSWORD` | Raw password — an env var, so **not** URL-encoded.                  |
| `DATABASE_URL`      | Host must be `db` (the service name), never `localhost`. This one **is** a URL, so `@ : / ?` in the password must be percent-encoded (`p@ss` → `p%40ss`). |
| `JWT_SECRET`        | 32+ random chars. `openssl rand -hex 32`. The API refuses to boot in production without it. |
| `ADMIN_PHONE` / `ADMIN_PASSWORD` | Bootstrap admin. Change the password after first sign-in. |

Compose fails immediately with a named error if any of these is missing, rather
than starting with an insecure default.

### About `server_name`

`docker/nginx/default.conf.template` sets an explicit `server_name
${SERVER_NAME}` and adds a `default_server` block that answers **444** (close
the connection, no response) for every other Host header.

This is deliberate. `server_name _;` accepts any hostname, so anyone who points
their own domain at your server's IP gets your storefront served under their
name — and search engines may index it there. Verified behaviour:

```
Host: shop.example.com  → 200
Host: attacker.com      → connection closed, no response
```

To also serve `www.`, or to reach the site by bare IP before DNS is set up, list
them space-separated: `SERVER_NAME=shop.example.com www.shop.example.com 203.0.113.9`.

### Containers

| Service    | Image                                    | Port                    |
| ---------- | ---------------------------------------- | ----------------------- |
| `db`       | `postgres:16-alpine`                     | none (compose network)  |
| `backend`  | built from `docker/Dockerfile.backend`   | none (compose network)  |
| `frontend` | built from `docker/Dockerfile.frontend`  | none (compose network)  |
| `nginx`    | built from `docker/Dockerfile.nginx`     | `${APP_PORT}` → 80      |

Only `nginx` is published. It routes `/api` and `/uploads` to `backend` and
everything else to `frontend`. Postgres is never exposed to the host.

**TLS** is not configured — the edge nginx listens on port 80 only. Terminate
HTTPS in front of it (a host nginx, Caddy, or a cloud load balancer), or add a
`listen 443 ssl` block plus certificate volumes to
`docker/nginx/default.conf.template`.

---

## Design

Light, neutral, one restrained accent; no gradients, no decorative animation.
Every colour, radius and font is a token in `src/styles.css` — change the
`:root` block and the whole app follows. A dark palette is defined under
`.dark`; add the class to `<html>` to use it.

Vazirmatn is **self-hosted** (`public/fonts/`), not loaded from a CDN, because
the deployment target has no internet.

### RTL

`<html dir="rtl">` in `src/routes/__root.tsx` is the single switch. Layout uses
logical properties throughout (`ps-*`/`pe-*`, `ms-*`/`me-*`, `start-*`/`end-*`),
so flipping that one attribute gives a correct LTR build.

Text copy is **English placeholder** as requested. One thing to know while it
stays that way: `styles.css` sets `unicode-bidi: plaintext` on text elements, so
each block picks its own direction from its first strong character. That is what
keeps "35 products found" from rendering as "products found 35" and a `−14%`
badge from becoming `14%-`. The side effect is that English prose currently
aligns **left** while the structure (nav order, sidebars, grids, drawers) stays
RTL. Translate the copy to Persian and every block right-aligns by itself — no
CSS change needed.

---

## What is stubbed

**Payment** — `server/src/lib/payment.ts`. `initiatePayment()` returns a mock
reference and an in-app redirect URL; the order is created with
`paymentStatus: "unpaid"`. Replace the body with a real gateway call (Zarinpal,
IDPay, Mellat, …) and return its `redirectUrl`. The checkout page already
handles both cases: an in-app URL routes client-side, an external `https://` URL
triggers a full-page redirect. Nothing else has to change.

**SMS / OTP** — `server/src/lib/sms.ts` logs to stdout. The `otp_codes` table
already exists, so phone-OTP login can be added without a migration.

**Product images** — the seed writes locally generated SVG placeholders into the
uploads volume rather than pointing at a placeholder service, because a remote
service would render as broken images on an air-gapped server. Real uploads go
through `sharp` (resize, strip EXIF, re-encode to webp, plus a thumbnail).

---

## Extending the catalog

`products.attributes` and `product_variants.attributes` are JSON columns
surfaced by the admin spec editor and rendered as the product page's spec table.
Store-specific fields belong there, not in new columns:

```jsonc
{ "compatibleModels": ["iPhone 15", "iPhone 15 Pro"], "thickness": "0.33mm" }
```

For anything structural, edit `server/src/db/schema.ts`, then:

```bash
cd server
npm run db:generate    # writes a new SQL file into drizzle/
npm run db:migrate
```

Commit the generated migration — the backend container applies it on next start.

---

## Known issue

On a production build, React occasionally logs a hydration warning
(`Minified React error #418`) when the **same route is re-visited with a full
page load**. It comes from nginx serving one static SPA shell for every route
while React expects the shell it hydrates to match that route. It is a console
warning only: React regenerates the subtree, and the rendered page is byte-for-
byte the content it should be (verified — identical DOM with and without the
warning). It does not reproduce in `npm run dev`.
