# Backend API Specification

The frontend talks **only** to a REST backend at `VITE_API_BASE_URL` (fallback: `/api` on the same origin). No database, secrets, or business logic live in the browser. Any language / framework / database is fine — only the contract below matters.

## Conventions

- **Format**: JSON for everything except `POST /uploads` (multipart). UTF-8.
- **Auth**: JWT bearer token in `Authorization: Bearer <token>`. Issued by `POST /auth/login`. Stored client-side in `localStorage` under `parsglass_jwt`.
- **Roles**: `admin` (write everything), `user` (read public, write own profile / orders), unauthenticated (read public).
- **IDs**: server-generated strings (UUID, ULID, or numeric — opaque to the client).
- **Timestamps**: ISO-8601 strings (`"2026-06-22T10:00:00.000Z"`).
- **Errors**: non-2xx responses should return `{ "message": "human readable" }`. Status codes: `400` validation, `401` missing/invalid token, `403` not allowed, `404` not found, `409` conflict, `5xx` server error.
- **Images**: every image field in a response is a **public URL** the browser can put in `<img src>`. Relative URLs are resolved against `VITE_API_BASE_URL`. No base64 anywhere.
- **CORS**: backend must allow the frontend's origin with `Authorization` and `Content-Type` headers and methods `GET, POST, PUT, PATCH, DELETE, OPTIONS`.

## Auth

| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| POST | `/auth/login` | none | `{ phone, password }` | `{ token, user: { phone, name, role } }` |
| GET  | `/auth/me`    | bearer | — | `{ phone, name, role }` |

## Uploads (replaces the base64 image library)

All images (logo, banners, product photos, why-us icons, contact icons, trust badge) are uploaded via this single endpoint. Backend stores the binary on disk / S3 / wherever and returns a public URL.

| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| POST | `/uploads` | admin | `multipart/form-data` — `file` (binary, required), `folder` (string, optional: `logos\|banners\|products\|why-us\|contact\|trust`) | `{ id, url, name?, size?, mime? }` |
| DELETE | `/uploads/:id` | admin | — | `204` |

Backend should enforce: max ~5 MB, accept `image/png`, `image/jpeg`, `image/webp`, `image/svg+xml`, reject everything else. Return `url` as an absolute or app-root-relative URL.

## Models (Glass / Lens database — used by Glass Finder and Products)

`Model` shape:
```json
{
  "id": "string",
  "name": "string",
  "brand": "string",
  "category": "iphone | samsung_xiaomi | curved",
  "kind": "glass | lens",
  "similar": ["other model names"],
  "sortIndex": 0,
  "createdAt": "ISO",
  "updatedAt": "ISO"
}
```

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET    | `/models?kind=&category=` | none  | Returns array ordered by `sortIndex` ascending. |
| POST   | `/models`                 | admin | Body: model without `id`/`sortIndex`/timestamps. `sortIndex` defaults to `max+1`. |
| PUT    | `/models/:id`             | admin | Partial allowed. |
| DELETE | `/models/:id`             | admin | — |
| POST   | `/models/reorder`         | admin | Body: `{ orderedIds: string[] }`. Persists new `sortIndex` for each. |

## Products

`Product` shape:
```json
{
  "id": "string",
  "group": "شفاف",
  "name": "string",
  "purchasePrice": 0,
  "salePrice": 0,
  "description": "string",
  "displayImage": "https://.../a.jpg",
  "images": ["https://.../b.jpg"],
  "models": [{ "modelId": "m1", "inventory": 10 }],
  "minOrder": 1,
  "displayOn": true,
  "sortIndex": 0,
  "priceAdjustments": [{ "modelId": "m1", "amount": 5000 }],
  "createdAt": "ISO",
  "updatedAt": "ISO"
}
```

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET    | `/products`      | none  | All products. Frontend filters by `displayOn`/`sortIndex`. |
| GET    | `/products/:id`  | none  | — |
| POST   | `/products`      | admin | — |
| PUT    | `/products/:id`  | admin | Partial allowed. |
| DELETE | `/products/:id`  | admin | — |

Image URLs in `displayImage` / `images` are produced by `POST /uploads` first; the frontend sends back the URLs (not the binary) when creating/updating a product.

## Site Settings (singleton)

```json
{
  "logoUrl": "https://.../logo.png",
  "card": "6037-...",
  "iban": "IR...",
  "groups": ["شفاف", "مات", ...],
  "newModelsHeading": "string",
  "newModelsUpdatedAt": "ISO",
  "productOrder": ["productId", ...],
  "productHidden": ["productId", ...],
  "lowStockThreshold": 5,
  "contact": {
    "telegram":  { "link": "...", "imageUrl": "..." },
    "whatsapp":  { "link": "...", "imageUrl": "..." },
    "instagram": { "link": "...", "imageUrl": "..." },
    "rubika":    { "link": "...", "imageUrl": "..." },
    "phones": ["0935..."]
  },
  "trustBadge": { "enabled": false, "imageUrl": "", "link": "" }
}
```

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/settings` | none  | Always returns one object (create defaults if missing). |
| PUT | `/settings` | admin | Partial merge. |

## Banners

`{ id, imageUrl, link, sortIndex }`

| Method | Path | Auth |
|---|---|---|
| GET | `/banners` | none |
| POST | `/banners` | admin |
| PUT | `/banners/:id` | admin |
| DELETE | `/banners/:id` | admin |

## "Why Us", FAQ, "New Models" rows

Same pattern — collections fully replaced at once by admin via `PUT`:

- `GET /why-us`, `PUT /why-us` body `{ items: WhyUsItem[] }` → `WhyUsItem = { id, imageUrl, title?, text, sortIndex }`
- `GET /faq`, `PUT /faq` body `{ items: FaqItem[] }` → `FaqItem = { id, q, a, sortIndex }`
- `GET /new-models-rows`, `PUT /new-models-rows` body `{ rows: NewModelsRow[] }` → `NewModelsRow = { id, groups: string[], models: string[] }`

## Discounts

```json
{
  "id": "string",
  "code": "SUMMER",
  "kind": "percent | fixed | percent_by_amount",
  "amount": 10,
  "expiry": "ISO",
  "limit": 100,
  "used": 0,
  "targetGroup": "all | active | new",
  "active": true,
  "tiers": [{ "minAmount": 100000, "percent": 5 }],
  "createdAt": "ISO",
  "updatedAt": "ISO"
}
```

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET    | `/discounts`             | admin | — |
| POST   | `/discounts`             | admin | — |
| PUT    | `/discounts/:id`         | admin | — |
| DELETE | `/discounts/:id`         | admin | — |
| POST   | `/discounts/validate`    | none  | `{ code, cartTotal }` → `{ valid, amount, code?, reason? }`. Server checks active/expiry/limit. **Does not** increment `used`. |
| GET    | `/discounts/redemptions?code=` | admin | List of `DiscountRedemption`. Backend writes one on successful order. |

## Users

```json
{ "phone": "0935...", "name": "", "family": "", "address": "", "blocked": false, "joinedAt": "ISO" }
```

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET   | `/users`                  | admin | — |
| PUT   | `/users/:phone`           | admin or self | Upsert. |
| PATCH | `/users/:phone`           | admin | Partial — used for `{ blocked }`. |

## Orders

```json
{
  "id": "string",
  "userPhone": "0935...",
  "items": [{ "productId": "p1", "modelId": "m1", "quantity": 2, "unitPrice": 100000 }],
  "total": 200000,
  "discountCode": "SUMMER",
  "discountAmount": 10000,
  "status": "pending | paid | shipped | delivered | cancelled",
  "trackingCode": "",
  "createdAt": "ISO",
  "updatedAt": "ISO"
}
```

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET   | `/orders?userPhone=&status=` | admin or self (filter enforced server-side) | — |
| GET   | `/orders/:id`                | admin or owner | — |
| POST  | `/orders`                    | user | Server validates inventory, computes total, increments discount `used`. |
| PATCH | `/orders/:id`                | admin | `{ status?, trackingCode? }` |

## Notifications

```json
{ "id": "string", "userPhone": "0935... | null", "title": "", "body": "", "read": false, "createdAt": "ISO" }
```

`userPhone: null` = broadcast (shown to all users).

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET   | `/notifications?userPhone=` | admin (all) or user (own + broadcasts) | — |
| POST  | `/notifications`            | admin | — |
| PATCH | `/notifications/:id`        | owner | `{ read: true }` |
| DELETE| `/notifications/:id`        | admin | — |

## Articles

```json
{ "id": "string", "slug": "string", "title": "", "excerpt": "", "body": "", "coverUrl": "", "publishedAt": "ISO" }
```

| Method | Path | Auth |
|---|---|---|
| GET | `/articles`        | none |
| GET | `/articles/:slug`  | none |

(POST/PUT/DELETE optional — add when admin UI for articles is built.)

## Suggested DB tables

`users`, `models`, `products`, `product_models` (join table), `price_adjustments`, `settings` (single row), `banners`, `why_us`, `faq`, `new_models_rows`, `discounts`, `discount_redemptions`, `orders`, `order_items`, `notifications`, `articles`, `uploads`.

## Local dev tip

If you're running the backend on `http://localhost:3001` and the frontend on `http://localhost:5173`, set `.env.local`:

```
VITE_API_BASE_URL=http://localhost:3001
```

For production behind nginx, mount the backend at `/api/` and leave `VITE_API_BASE_URL` empty — the same-origin fallback takes over and avoids CORS entirely.
