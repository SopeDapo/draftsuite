ALTER TABLE "tracked_documents" ADD COLUMN IF NOT EXISTS "document_number" text;
ALTER TABLE "tracked_documents" ADD COLUMN IF NOT EXISTS "source_document_id" varchar;
ALTER TABLE "tracked_documents" ADD COLUMN IF NOT EXISTS "finalized_at" timestamp;

CREATE UNIQUE INDEX IF NOT EXISTS "tracked_documents_user_type_number_unique"
  ON "tracked_documents" ("user_id", "template_type", "document_number");
CREATE UNIQUE INDEX IF NOT EXISTS "tracked_documents_source_type_unique"
  ON "tracked_documents" ("user_id", "source_document_id", "template_type")
  WHERE "source_document_id" IS NOT NULL;

CREATE TABLE IF NOT EXISTS "billing_number_counters" (
  "user_id" varchar NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "document_type" text NOT NULL,
  "last_number" integer NOT NULL DEFAULT 0,
  "updated_at" timestamp NOT NULL DEFAULT now(),
  PRIMARY KEY ("user_id", "document_type")
);
