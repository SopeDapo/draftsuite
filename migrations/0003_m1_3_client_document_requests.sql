CREATE TABLE IF NOT EXISTS "document_requests" (
  "id" varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" varchar NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "client_id" varchar NOT NULL REFERENCES "clients"("id") ON DELETE CASCADE,
  "title" text NOT NULL,
  "instructions" text,
  "status" text NOT NULL DEFAULT 'draft',
  "due_date" timestamp,
  "token_hash" text UNIQUE,
  "token_encrypted" text,
  "token_expires_at" timestamp,
  "sent_at" timestamp,
  "completed_at" timestamp,
  "cancelled_at" timestamp,
  "reminder_count" integer NOT NULL DEFAULT 0,
  "last_reminder_at" timestamp,
  "next_reminder_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "document_requests_user_updated_idx" ON "document_requests" ("user_id", "updated_at");
CREATE INDEX IF NOT EXISTS "document_requests_reminder_idx" ON "document_requests" ("status", "next_reminder_at");

CREATE TABLE IF NOT EXISTS "document_request_items" (
  "id" varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  "request_id" varchar NOT NULL REFERENCES "document_requests"("id") ON DELETE CASCADE,
  "position" integer NOT NULL DEFAULT 0,
  "label" text NOT NULL,
  "instructions" text,
  "required" boolean NOT NULL DEFAULT true,
  "response_type" text NOT NULL,
  "status" text NOT NULL DEFAULT 'missing',
  "text_response" text,
  "url_response" text,
  "storage_key" text,
  "original_filename" text,
  "mime_type" text,
  "file_size" integer,
  "submitted_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "document_request_items_request_idx" ON "document_request_items" ("request_id", "position");
