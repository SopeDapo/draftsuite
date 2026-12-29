import { z } from "zod";

export const DOCUMENT_TYPES = ["proposal", "service-agreement", "nda", "invoice", "quotation", "receipt"] as const;
export const CREATABLE_DOCUMENT_TYPES = ["invoice", "quotation"] as const;
export function isCreatableDocumentType(value: string): value is typeof CREATABLE_DOCUMENT_TYPES[number] { return (CREATABLE_DOCUMENT_TYPES as readonly string[]).includes(value); }
export const DOCUMENT_STATUSES = ["draft", "sent", "unpaid", "paid", "overdue", "cancelled", "finalized", "completed", "sent_for_signature", "signed"] as const;
export const MAX_DOCUMENT_CONTENT_BYTES = 256 * 1024;

const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();

function containsPdfBlob(value: unknown, key = ""): boolean {
  if (/pdf(data|blob)?/i.test(key)) return true;
  if (typeof value === "string") return /^data:application\/pdf(?:;|,)/i.test(value);
  if (Array.isArray(value)) return value.some((item) => containsPdfBlob(item));
  if (value && typeof value === "object") return Object.entries(value).some(([childKey, child]) => containsPdfBlob(child, childKey));
  return false;
}

export const documentContentSchema = z.record(z.string(), z.unknown()).superRefine((content, context) => {
  const serialized = JSON.stringify(content);
  if (Buffer.byteLength(serialized, "utf8") > MAX_DOCUMENT_CONTENT_BYTES) context.addIssue({ code: z.ZodIssueCode.custom, message: "Document content is too large" });
  if (containsPdfBlob(content)) context.addIssue({ code: z.ZodIssueCode.custom, message: "Generated PDF blobs cannot be stored as editable content" });
});

export const createDocumentSchema = z.object({
  templateType: z.enum(CREATABLE_DOCUMENT_TYPES),
  title: z.string().trim().min(1).max(200),
  clientName: optionalText(200),
  amount: optionalText(80),
  status: z.enum(DOCUMENT_STATUSES).default("draft"),
  dueDate: z.string().datetime().nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
  content: documentContentSchema.default({}),
}).strict();

export const updateDocumentSchema = createDocumentSchema.extend({ templateType: z.enum(DOCUMENT_TYPES), status:z.enum(DOCUMENT_STATUSES).optional(), content:documentContentSchema.optional() }).partial().refine((value) => Object.keys(value).length > 0, "At least one document field is required");

const logoSchema = z.string().max(700_000).refine((value) => /^data:image\/(?:png|jpe?g|webp);base64,/i.test(value), "Logo must be a PNG, JPEG, or WebP image");

export const businessProfileInputSchema = z.object({
  businessName: z.string().trim().max(200).default(""),
  logo: logoSchema.nullable().optional(),
  email: optionalText(254), phone: optionalText(50), website: optionalText(300), address: optionalText(1000),
  defaultCurrency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/).default("USD"),
  taxIdentifier: optionalText(100), defaultPaymentTerms: optionalText(1000),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
}).strict();

export function isDocumentId(value: string): boolean { return z.string().uuid().safeParse(value).success; }
