-- ParsGlass - Initial Migration
-- Auto-generated from schema.ts

CREATE TABLE IF NOT EXISTS "users" (
  "phone" text PRIMARY KEY NOT NULL,
  "name" text DEFAULT '' NOT NULL,
  "family" text DEFAULT '' NOT NULL,
  "address" text DEFAULT '' NOT NULL,
  "password_hash" text,
  "role" text DEFAULT 'user' NOT NULL,
  "blocked" boolean DEFAULT false NOT NULL,
  "joined_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "otp_codes" (
  "id" serial PRIMARY KEY NOT NULL,
  "phone" text NOT NULL,
  "code" text NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "consumed_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "uploads" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "url" text NOT NULL,
  "name" text,
  "size" integer,
  "mime" text,
  "folder" text,
  "storage_path" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "models" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "brand" text DEFAULT '' NOT NULL,
  "category" text NOT NULL,
  "kind" text DEFAULT 'glass' NOT NULL,
  "similar" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "sort_index" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "product_groups" (
  "id" serial PRIMARY KEY NOT NULL,
  "name" text NOT NULL UNIQUE,
  "sort_index" integer DEFAULT 0 NOT NULL
);

CREATE TABLE IF NOT EXISTS "products" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "group" text NOT NULL,
  "name" text NOT NULL,
  "purchase_price" integer DEFAULT 0 NOT NULL,
  "sale_price" integer DEFAULT 0 NOT NULL,
  "description" text DEFAULT '' NOT NULL,
  "display_image" text,
  "images" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "min_order" integer DEFAULT 1 NOT NULL,
  "display_on" boolean DEFAULT true NOT NULL,
  "sort_index" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "product_models" (
  "product_id" uuid NOT NULL REFERENCES "products"("id") ON DELETE CASCADE,
  "model_id" uuid NOT NULL REFERENCES "models"("id") ON DELETE CASCADE,
  "inventory" integer DEFAULT 0 NOT NULL,
  PRIMARY KEY ("product_id", "model_id")
);

CREATE TABLE IF NOT EXISTS "price_adjustments" (
  "product_id" uuid NOT NULL REFERENCES "products"("id") ON DELETE CASCADE,
  "model_id" uuid NOT NULL REFERENCES "models"("id") ON DELETE CASCADE,
  "amount" integer DEFAULT 0 NOT NULL,
  PRIMARY KEY ("product_id", "model_id")
);

CREATE TABLE IF NOT EXISTS "settings" (
  "id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
  "data" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "banners" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "image_url" text NOT NULL,
  "link" text DEFAULT '' NOT NULL,
  "sort_index" integer DEFAULT 0 NOT NULL
);

CREATE TABLE IF NOT EXISTS "why_us" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "image_url" text DEFAULT '' NOT NULL,
  "title" text,
  "text" text DEFAULT '' NOT NULL,
  "sort_index" integer DEFAULT 0 NOT NULL
);

CREATE TABLE IF NOT EXISTS "faq" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "q" text NOT NULL,
  "a" text NOT NULL,
  "sort_index" integer DEFAULT 0 NOT NULL
);

CREATE TABLE IF NOT EXISTS "new_models_rows" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "groups" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "models_list" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "sort_index" integer DEFAULT 0 NOT NULL
);

CREATE TABLE IF NOT EXISTS "discounts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "code" text NOT NULL UNIQUE,
  "kind" text NOT NULL,
  "amount" integer DEFAULT 0 NOT NULL,
  "expiry" timestamp with time zone,
  "limit" integer,
  "used" integer DEFAULT 0 NOT NULL,
  "target_group" text DEFAULT 'all' NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "tiers" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "discount_redemptions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "code" text NOT NULL,
  "user_phone" text NOT NULL,
  "order_id" uuid,
  "amount" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "orders" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_phone" text NOT NULL,
  "total" integer DEFAULT 0 NOT NULL,
  "discount_code" text,
  "discount_amount" integer DEFAULT 0 NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "tracking_code" text DEFAULT '' NOT NULL,
  "receipt_url" text,
  "user_name" text DEFAULT '' NOT NULL,
  "user_address" text DEFAULT '' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "order_items" (
  "id" serial PRIMARY KEY NOT NULL,
  "order_id" uuid NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
  "product_id" uuid NOT NULL,
  "model_id" uuid,
  "quantity" integer DEFAULT 1 NOT NULL,
  "unit_price" integer DEFAULT 0 NOT NULL
);

CREATE TABLE IF NOT EXISTS "notifications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_phone" text,
  "title" text DEFAULT '' NOT NULL,
  "body" text DEFAULT '' NOT NULL,
  "read" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "articles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" text NOT NULL UNIQUE,
  "title" text NOT NULL,
  "excerpt" text DEFAULT '' NOT NULL,
  "body" text DEFAULT '' NOT NULL,
  "cover_url" text,
  "published_at" timestamp with time zone DEFAULT now() NOT NULL
);

-- Drizzle migrations meta table
CREATE TABLE IF NOT EXISTS "__drizzle_migrations" (
  "id" serial PRIMARY KEY,
  "hash" text NOT NULL,
  "created_at" bigint
);
