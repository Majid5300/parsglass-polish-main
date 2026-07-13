-- Polish fixes: persistent login lockout, historical order data preservation.

-- 1) Persistent login-attempt counters (survive server restarts).
CREATE TABLE IF NOT EXISTS "login_attempts" (
  "identifier" text PRIMARY KEY,
  "attempt_count" integer DEFAULT 0 NOT NULL,
  "last_attempt_at" timestamp with time zone DEFAULT now() NOT NULL
);

-- 2) Snapshot product/model names on each order line so deleting a product
--    doesn't erase past order details.
ALTER TABLE "order_items"
  ADD COLUMN IF NOT EXISTS "product_name" text DEFAULT '' NOT NULL;
ALTER TABLE "order_items"
  ADD COLUMN IF NOT EXISTS "model_name" text DEFAULT '' NOT NULL;

-- 3) Change order_items.product_id FK to ON DELETE SET NULL and allow NULL.
DO $$
DECLARE
  fk_name text;
BEGIN
  SELECT tc.constraint_name INTO fk_name
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON tc.constraint_name = kcu.constraint_name
     AND tc.table_schema = kcu.table_schema
   WHERE tc.table_name = 'order_items'
     AND tc.constraint_type = 'FOREIGN KEY'
     AND kcu.column_name = 'product_id'
   LIMIT 1;
  IF fk_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE "order_items" DROP CONSTRAINT %I', fk_name);
  END IF;
END$$;

ALTER TABLE "order_items" ALTER COLUMN "product_id" DROP NOT NULL;

ALTER TABLE "order_items"
  ADD CONSTRAINT "order_items_product_id_fkey"
  FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL;
