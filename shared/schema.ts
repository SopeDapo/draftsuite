import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, boolean, jsonb, index, uniqueIndex, primaryKey, bigint, bigserial, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username"),
  password: text("password"),
  email: text("email").notNull().unique(),
  googleId: text("google_id").unique(),
  avatar: text("avatar"),
  displayName: text("display_name"),
  subscriptionTier: text("subscription_tier").default("free").notNull(), // 'free' or 'pro'
  subscriptionStatus: text("subscription_status").default("active").notNull(), // 'active', 'cancelled', 'expired'
  role: text("role").default("user").notNull(), // 'user' or 'admin'
  authVersion: integer("auth_version").notNull().default(0),
  resetPasswordToken: text("reset_password_token"),
  resetPasswordExpires: timestamp("reset_password_expires"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});


export const accounts = pgTable("accounts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ownerUserId: varchar("owner_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull().default("My Business"),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({ ownerUnique: uniqueIndex("accounts_owner_user_unique").on(table.ownerUserId) }));
export const subscriptions = pgTable("subscriptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tier: text("tier").notNull(), // 'pro_monthly' or 'pro_yearly'
  status: text("status").notNull(), // 'active', 'cancelled', 'expired'
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  currentPeriodStart: timestamp("current_period_start"),
  currentPeriodEnd: timestamp("current_period_end"),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({ userUnique: uniqueIndex("cl2_subscription_user_unique").on(table.userId) }));

export const exportLogs = pgTable("export_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  templateType: text("template_type").notNull(),
  exportDate: timestamp("export_date").defaultNow().notNull(),
});

export const clients = pgTable("clients", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accountId: varchar("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  address: text("address"),
  company: text("company"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const trackedDocuments = pgTable("tracked_documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accountId: varchar("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  clientId: varchar("client_id").references(() => clients.id, { onDelete: "set null" }), // Link to client record
  templateType: text("template_type").notNull(), // 'proposal', 'invoice', 'nda', etc.
  title: text("title").notNull(),
  clientName: text("client_name"), // Keep for backward compatibility and display
  amount: text("amount"), // stored as text to handle currency formatting
  status: text("status").notNull().default("draft"), // 'draft', 'sent', 'completed', 'overdue', 'sent_for_signature', 'signed', 'paid'
  dueDate: timestamp("due_date"),
  completedAt: timestamp("completed_at"),
  paidAt: timestamp("paid_at"), // When invoice was marked as paid
  paymentMethod: text("payment_method"), // e.g., 'Bank Transfer', 'Cash', 'Card', 'PayPal', etc.
  paymentReference: text("payment_reference"), // Payment reference/receipt number
  paymentNotes: text("payment_notes"), // Additional payment notes
  metadata: text("metadata"), // JSON string for additional data (document number, etc.)
  content: jsonb("content").$type<Record<string, unknown>>(), // Canonical editable template data; never a generated PDF blob
  contentSchemaVersion: integer("content_schema_version").notNull().default(1),
  amountMinor: bigint("amount_minor", { mode: "number" }),
  currency: text("currency"),
  documentNumber: text("document_number"),
  sourceDocumentId: varchar("source_document_id"),
  finalizedAt: timestamp("finalized_at"),
  // Client view tracking
  trackingToken: text("tracking_token").unique(),
  viewCount: integer("view_count").default(0).notNull(),
  firstViewedAt: timestamp("first_viewed_at"),
  lastViewedAt: timestamp("last_viewed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  accountUpdatedIdx: index('tracked_documents_account_updated_idx').on(table.accountId, table.updatedAt),
  accountTypeNumberUnique: uniqueIndex('tracked_documents_account_type_number_unique').on(table.accountId, table.templateType, table.documentNumber),
  sourceTypeUnique: uniqueIndex('tracked_documents_source_type_unique').on(table.accountId, table.sourceDocumentId, table.templateType).where(sql`${table.sourceDocumentId} IS NOT NULL`),
}));

export const billingNumberCounters = pgTable("billing_number_counters", {
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accountId: varchar("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  documentType: text("document_type").notNull(),
  lastNumber: integer("last_number").notNull().default(0),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({ pk: primaryKey({ columns: [table.accountId, table.documentType] }) }));

export const documentRequests = pgTable("document_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accountId: varchar("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  clientId: varchar("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  title: text("title").notNull(), instructions: text("instructions"), status: text("status").notNull().default("draft"),
  dueDate: timestamp("due_date"), tokenHash: text("token_hash").unique(), tokenEncrypted: text("token_encrypted"), tokenExpiresAt: timestamp("token_expires_at"),
  sentAt: timestamp("sent_at"), completedAt: timestamp("completed_at"), cancelledAt: timestamp("cancelled_at"),
  reminderCount: integer("reminder_count").notNull().default(0), lastReminderAt: timestamp("last_reminder_at"), nextReminderAt: timestamp("next_reminder_at"),
  deliveryVersion: integer("delivery_version").notNull().default(0), lastDeliveryQueuedAt: timestamp("last_delivery_queued_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(), updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({ accountUpdatedIdx: index("document_requests_account_updated_idx").on(table.accountId, table.updatedAt), reminderIdx: index("document_requests_reminder_idx").on(table.status, table.nextReminderAt) }));

export const documentRequestItems = pgTable("document_request_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  requestId: varchar("request_id").notNull().references(() => documentRequests.id, { onDelete: "cascade" }),
  position: integer("position").notNull().default(0), label: text("label").notNull(), instructions: text("instructions"), required: boolean("required").notNull().default(true),
  responseType: text("response_type").notNull(), status: text("status").notNull().default("missing"),
  textResponse: text("text_response"), urlResponse: text("url_response"), storageKey: text("storage_key"), storageProvider: text("storage_provider"), storageDeletedAt: timestamp("storage_deleted_at"), originalFilename: text("original_filename"), mimeType: text("mime_type"), fileSize: integer("file_size"), submittedAt: timestamp("submitted_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(), updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({ requestIdx: index("document_request_items_request_idx").on(table.requestId, table.position) }));

export const businessProfiles = pgTable("business_profiles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accountId: varchar("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  businessName: text("business_name").notNull().default(""),
  logo: text("logo"),
  email: text("email"),
  phone: text("phone"),
  website: text("website"),
  address: text("address"),
  defaultCurrency: text("default_currency").notNull().default("USD"),
  taxIdentifier: text("tax_identifier"),
  defaultPaymentTerms: text("default_payment_terms"),
  accentColor: text("accent_color"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({ accountUnique: uniqueIndex('business_profiles_account_unique').on(table.accountId) }));

export const reminders = pgTable("reminders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accountId: varchar("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  documentId: varchar("document_id").notNull().references(() => trackedDocuments.id, { onDelete: "cascade" }),
  reminderDate: timestamp("reminder_date").notNull(),
  message: text("message"),
  isCompleted: boolean("is_completed").default(false).notNull(),
  completedAt: timestamp("completed_at"),
  sentAt: timestamp("sent_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});


export const backgroundJobs = pgTable("background_jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`), accountId: varchar("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  jobType: text("job_type").notNull(), entityType: text("entity_type").notNull(), entityId: varchar("entity_id").notNull(), payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  status: text("status").notNull().default("pending"), runAt: timestamp("run_at").notNull().defaultNow(), attempts: integer("attempts").notNull().default(0), lockedAt: timestamp("locked_at"), leaseExpiresAt: timestamp("lease_expires_at"),
  idempotencyKey: text("idempotency_key").notNull().unique(), lastError: text("last_error"), completedAt: timestamp("completed_at"), createdAt: timestamp("created_at").defaultNow().notNull(), updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({ dueIdx: index("background_jobs_due_idx").on(table.status, table.runAt) }));

// No account FK: deleting an account must not delete its physical-object cleanup work.
export const privateObjectCleanup = pgTable("private_object_cleanup", {
  id: uuid("id").primaryKey().defaultRandom(), accountId: varchar("account_id").notNull(),
  provider: text("provider").notNull(), storageKey: text("storage_key").notNull(),
  status: text("status").notNull().default("pending"), attempts: integer("attempts").notNull().default(0),
  runAt: timestamp("run_at", {withTimezone:true}).notNull().defaultNow(), leaseToken: uuid("lease_token"),
  leaseExpiresAt: timestamp("lease_expires_at", {withTimezone:true}), lastError: text("last_error"),
  createdAt: timestamp("created_at", {withTimezone:true}).notNull().defaultNow(), completedAt: timestamp("completed_at", {withTimezone:true}),
}, table=>({dueIdx:index("private_object_cleanup_due_idx").on(table.status,table.runAt), objectUnique:uniqueIndex("private_object_cleanup_object_unique").on(table.provider,table.storageKey)}));
export const requestEmailDeliveries = pgTable("request_email_deliveries", {
  idempotencyKey: text("idempotency_key").primaryKey(), status: text("status").notNull(),
  updatedAt: timestamp("updated_at", {withTimezone:true}).notNull().defaultNow(),
});

export const businessEvents = pgTable("business_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`), accountId: varchar("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }), actorType: text("actor_type").notNull(), actorId: varchar("actor_id"),
  entityType: text("entity_type").notNull(), entityId: varchar("entity_id").notNull(), eventName: text("event_name").notNull(), metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}), correlationId: varchar("correlation_id"), occurredAt: timestamp("occurred_at").defaultNow().notNull(),
}, (table) => ({ entityIdx: index("business_events_entity_idx").on(table.accountId, table.entityType, table.entityId, table.occurredAt) }));
export const signatureRequests = pgTable("signature_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  documentId: varchar("document_id").notNull().references(() => trackedDocuments.id, { onDelete: "cascade" }),
  recipientName: text("recipient_name").notNull(),
  recipientEmail: text("recipient_email").notNull(),
  signingToken: text("signing_token").notNull().unique(), // Unique token for the signing link
  status: text("status").notNull().default("pending"), // 'pending', 'signed', 'expired'
  signedAt: timestamp("signed_at"),
  signatureData: text("signature_data"), // Base64 signature image
  documentData: text("document_data"), // Base64 PDF for recipient to view
  createdAt: timestamp("created_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at"), // Optional expiration
});

export const pendingPayments = pgTable("pending_payments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  paymentReference: text("payment_reference").notNull().unique(),
  transactionHash: text("transaction_hash"),
  method: text("method"),
  recipient: text("recipient"),
  expiresAt: timestamp("expires_at"),
  verification: jsonb("verification"),
  history: jsonb("history").notNull().default([]),
  plan: text("plan").notNull(), // 'monthly' or 'yearly'
  amount: integer("amount").notNull(), // Amount in USDT
  status: text("status").notNull().default("pending"), // 'pending', 'approved', 'rejected'
  approvedBy: varchar("approved_by").references(() => users.id),
  approvedAt: timestamp("approved_at"),
  rejectionReason: text("rejection_reason"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({ transactionUnique: uniqueIndex("cl2_transaction_unique").on(sql`lower(${table.transactionHash})`).where(sql`${table.transactionHash} IS NOT NULL`) }));

export const subscriptionPaymentClaims = pgTable("subscription_payment_claims", { reference: text("reference").primaryKey() });

export const accountStorageObjects = pgTable("account_storage_objects", {
 id:varchar("id").primaryKey().default(sql`gen_random_uuid()`),accountId:varchar("account_id").notNull().references(()=>accounts.id,{onDelete:"cascade"}),
 provider:text("provider").notNull(),storageKey:text("storage_key").notNull(),bytes:bigint("bytes",{mode:"number"}),state:text("state").notNull().default("stored"),
 expiresAt:timestamp("expires_at",{withTimezone:true}),createdAt:timestamp("created_at",{withTimezone:true}).notNull().defaultNow(),
},table=>({objectUnique:uniqueIndex("account_storage_objects_provider_storage_key_key").on(table.provider,table.storageKey),accountIdx:index("account_storage_account_idx").on(table.accountId)}));
export const subscriptionNotificationPreferences = pgTable("subscription_notification_preferences",{
 userId:varchar("user_id").primaryKey().references(()=>users.id,{onDelete:"cascade"}),enabled:boolean("enabled").notNull().default(true),updatedAt:timestamp("updated_at",{withTimezone:true}).notNull().defaultNow(),
});
export const subscriptionNoticeDeliveries = pgTable("subscription_notice_deliveries",{
 idempotencyKey:text("idempotency_key").primaryKey(),status:text("status").notNull(),sentAt:timestamp("sent_at",{withTimezone:true}),lastError:text("last_error"),updatedAt:timestamp("updated_at",{withTimezone:true}).notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
  email: true,
  googleId: true,
  avatar: true,
  displayName: true,
  subscriptionTier: true,
  subscriptionStatus: true,
});

export const insertSubscriptionSchema = createInsertSchema(subscriptions);
export const insertExportLogSchema = createInsertSchema(exportLogs);
export const insertClientSchema = createInsertSchema(clients);
export const insertTrackedDocumentSchema = createInsertSchema(trackedDocuments);
export const insertReminderSchema = createInsertSchema(reminders);
export const insertSignatureRequestSchema = createInsertSchema(signatureRequests);
export const insertPendingPaymentSchema = createInsertSchema(pendingPayments);
export const insertBusinessProfileSchema = createInsertSchema(businessProfiles);
export const insertDocumentRequestSchema = createInsertSchema(documentRequests);
export const insertDocumentRequestItemSchema = createInsertSchema(documentRequestItems);

export type InsertUser = z.infer<typeof insertUserSchema>;

/** Electronic signatures V1. Legacy signatureRequests is intentionally separate and disabled. */
export const electronicSignatureRequests = pgTable("esign_requests", {
 id:varchar("id").primaryKey(),accountId:varchar("account_id").notNull().references(()=>accounts.id,{onDelete:"cascade"}),
 createdBy:varchar("created_by").notNull().references(()=>users.id,{onDelete:"cascade"}),clientId:varchar("client_id").references(()=>clients.id,{onDelete:"set null"}),
 title:varchar("title",{length:200}).notNull(),status:varchar("status").notNull().default("draft"),
 createdAt:timestamp("created_at",{withTimezone:true}).notNull().defaultNow(),sentAt:timestamp("sent_at",{withTimezone:true}),completedAt:timestamp("completed_at",{withTimezone:true}),expiresAt:timestamp("expires_at",{withTimezone:true}).notNull().default(sql`now()+interval '30 days'`)
},t=>({accountIdx:index("esign_account_idx").on(t.accountId,t.createdAt)}));
export const electronicSignatureSources = pgTable("esign_sources",{
 id:varchar("id").primaryKey(),requestId:varchar("request_id").notNull().unique().references(()=>electronicSignatureRequests.id,{onDelete:"cascade"}),
 provider:varchar("provider").notNull(),storageKey:varchar("storage_key").notNull(),sourceHash:varchar("source_hash",{length:64}).notNull(),pages:jsonb("pages").notNull()
});
export const electronicSignatureRecipients = pgTable("esign_recipients",{
 id:varchar("id").primaryKey(),requestId:varchar("request_id").notNull().references(()=>electronicSignatureRequests.id,{onDelete:"cascade"}),
 name:varchar("name",{length:120}).notNull(),email:varchar("email",{length:254}).notNull(),isSender:boolean("is_sender").notNull().default(false),status:varchar("status").notNull().default("pending"),
 tokenHash:varchar("token_hash",{length:64}).unique(),tokenEncrypted:text("token_encrypted"),tokenExpiresAt:timestamp("token_expires_at",{withTimezone:true}),deliveryVersion:integer("delivery_version").notNull().default(0),
 queuedAt:timestamp("queued_at",{withTimezone:true}),viewedAt:timestamp("viewed_at",{withTimezone:true}),consentedAt:timestamp("consented_at",{withTimezone:true}),completedAt:timestamp("completed_at",{withTimezone:true})
});
export const electronicSignatureFields = pgTable("esign_fields",{
 id:varchar("id").primaryKey(),requestId:varchar("request_id").notNull().references(()=>electronicSignatureRequests.id,{onDelete:"cascade"}),recipientId:varchar("recipient_id").notNull(),
 definition:jsonb("definition").notNull()
});
export const electronicSignatureValues = pgTable("esign_values",{
 requestId:varchar("request_id").notNull(),recipientId:varchar("recipient_id").notNull(),fieldId:varchar("field_id").primaryKey(),value:jsonb("value").notNull(),createdAt:timestamp("created_at",{withTimezone:true}).notNull().defaultNow()
});
export const electronicSignatureCompleted = pgTable("esign_completed",{
 requestId:varchar("request_id").primaryKey().references(()=>electronicSignatureRequests.id,{onDelete:"cascade"}),provider:varchar("provider").notNull(),storageKey:varchar("storage_key").notNull(),
 certificateProvider:varchar("certificate_provider").notNull(),certificateKey:varchar("certificate_key").notNull(),sourceHash:varchar("source_hash",{length:64}).notNull(),finalHash:varchar("final_hash",{length:64}).notNull(),finalizedAt:timestamp("finalized_at",{withTimezone:true}).notNull()
});
export const electronicSignatureEvents = pgTable("esign_events",{
 id:bigserial("id",{mode:"number"}).primaryKey(),requestId:varchar("request_id").notNull().references(()=>electronicSignatureRequests.id,{onDelete:"cascade"}),recipientId:varchar("recipient_id"),eventName:varchar("event_name").notNull(),evidence:jsonb("evidence").notNull().default({}),occurredAt:timestamp("occurred_at",{withTimezone:true}).notNull().defaultNow()
});

export type User = typeof users.$inferSelect;
export type Account = typeof accounts.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;
export type ExportLog = typeof exportLogs.$inferSelect;
export type Client = typeof clients.$inferSelect;
export type TrackedDocument = typeof trackedDocuments.$inferSelect;
export type Reminder = typeof reminders.$inferSelect;
export type SignatureRequest = typeof signatureRequests.$inferSelect;
export type PendingPayment = typeof pendingPayments.$inferSelect;
export type BusinessProfile = typeof businessProfiles.$inferSelect;
export type DocumentRequest = typeof documentRequests.$inferSelect;
export type DocumentRequestItem = typeof documentRequestItems.$inferSelect;

// R2 security state is deliberately separate from the public user DTO.
export const userMfa=pgTable('user_mfa',{userId:varchar('user_id').primaryKey().references(()=>users.id,{onDelete:'cascade'}),secretEncrypted:text('secret_encrypted'),pendingEncrypted:text('pending_encrypted'),pendingExpires:timestamp('pending_expires',{withTimezone:true}),enabled:boolean('enabled').notNull().default(false),lastCounter:bigint('last_counter',{mode:'number'}).notNull().default(-1),recoveryHashes:jsonb('recovery_hashes').notNull().default([]),failedAttempts:integer('failed_attempts').notNull().default(0),blockedUntil:timestamp('blocked_until',{withTimezone:true}),updatedAt:timestamp('updated_at',{withTimezone:true}).notNull().defaultNow()});
export const privateUploadScans=pgTable('private_upload_scans',{provider:text('provider').notNull(),storageKey:text('storage_key').notNull(),accountId:varchar('account_id').notNull(),sha256:text('sha256').notNull(),bytes:bigint('bytes',{mode:'number'}).notNull(),status:text('status').notNull(),attempts:integer('attempts').notNull().default(0),nextAttemptAt:timestamp('next_attempt_at',{withTimezone:true}).notNull().defaultNow(),leaseToken:uuid('lease_token'),leaseUntil:timestamp('lease_until',{withTimezone:true}),lastError:text('last_error'),createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow(),scannedAt:timestamp('scanned_at',{withTimezone:true})},t=>[primaryKey({columns:[t.provider,t.storageKey]}),index('private_upload_scans_due_idx').on(t.status,t.nextAttemptAt),index('private_upload_scans_account_idx').on(t.accountId,t.createdAt)]);
export const securityEvents=pgTable('security_events',{id:uuid('id').defaultRandom().primaryKey(),userId:varchar('user_id').references(()=>users.id,{onDelete:'set null'}),eventName:text('event_name').notNull(),createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow()});
