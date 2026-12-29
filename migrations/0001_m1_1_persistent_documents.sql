ALTER TABLE "tracked_documents" ADD COLUMN IF NOT EXISTS "content" jsonb;
CREATE INDEX IF NOT EXISTS "tracked_documents_user_updated_idx" ON "tracked_documents" ("user_id", "updated_at");

CREATE TABLE IF NOT EXISTS "business_profiles" (
  "id" varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" varchar NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "business_name" text NOT NULL DEFAULT '',
  "logo" text,
  "email" text,
  "phone" text,
  "website" text,
  "address" text,
  "default_currency" text NOT NULL DEFAULT 'USD',
  "tax_identifier" text,
  "default_payment_terms" text,
  "accent_color" text,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "business_profiles_user_unique" ON "business_profiles" ("user_id");
