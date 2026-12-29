import { z } from "zod";

export const signatureFieldSchema = z.object({
  id: z.string().uuid(), recipientId: z.string().uuid(),
  type: z.enum(["signature", "initial", "text", "date", "checkbox"]),
  page: z.number().int().min(1).max(500),
  x: z.number().finite().min(0), y: z.number().finite().min(0),
  width: z.number().finite().min(8).max(2000), height: z.number().finite().min(8).max(2000),
  required: z.boolean(),
}).strict();
export type SignatureField = z.infer<typeof signatureFieldSchema>;
export const inkSchema = z.array(z.array(z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)])).min(2).max(500)).min(1).max(50);
export const signatureValueSchema = z.union([z.string().max(500), z.boolean(), z.object({ strokes: inkSchema }).strict()]);
export type SignatureValue = z.infer<typeof signatureValueSchema>;
export const submissionSchema = z.object({ consent: z.literal(true), values: z.record(z.string().uuid(), signatureValueSchema) }).strict();
export const recipientSchema = z.object({ id: z.string().uuid(), name: z.string().trim().min(1).max(120), email: z.string().email().max(254), isSender: z.boolean() }).strict();
export const draftSchema = z.object({ title: z.string().trim().min(1).max(200), clientId: z.string().uuid().nullable(), recipients: z.array(recipientSchema).min(1).max(20), fields: z.array(signatureFieldSchema).min(1).max(200) }).strict();

/** Coordinates use the visible page's top-left, in PDF points, independent of zoom. */
export function validateFields(fields: SignatureField[], recipients: { id: string }[], pages: { width: number; height: number }[], requireRecipientField = true) {
  if (new Set(fields.map(f => f.id)).size !== fields.length || new Set(recipients.map(r => r.id)).size !== recipients.length) throw new Error("Duplicate field or recipient");
  for (const field of fields) {
    signatureFieldSchema.parse(field);
    const page = pages[field.page - 1];
    if (!page || field.x + field.width > page.width + 0.01 || field.y + field.height > page.height + 0.01) throw new Error("Field is outside its PDF page");
    if (!recipients.some(r => r.id === field.recipientId)) throw new Error("Field recipient is invalid");
  }
  if (requireRecipientField && recipients.some(r => !fields.some(f => f.recipientId === r.id && f.required))) throw new Error("Each recipient needs at least one required field");
}

export function validateValues(fields: SignatureField[], recipientId: string, values: Record<string, SignatureValue>) {
  const assigned = fields.filter(f => f.recipientId === recipientId);
  for (const [id, value] of Object.entries(values)) {
    const field = assigned.find(f => f.id === id);
    if (!field) throw new Error("Field does not belong to this recipient and request");
    signatureValueSchema.parse(value);
    if (field.type === "checkbox") { if (typeof value !== "boolean") throw new Error("Checkbox must be boolean"); }
    else if ((field.type === "signature" || field.type === "initial") && typeof value === "object") inkSchema.parse(value.strokes);
    else {
      if (typeof value !== "string" || /[^\x20-\x7e]/.test(value)) throw new Error("Enter basic Latin text without line breaks");
      if (field.type === "date" && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0,10) !== value)) throw new Error("Date must be YYYY-MM-DD");
      if ((field.type === "signature" || field.type === "initial") && value.length > 120) throw new Error("Signature text is too long");
    }
  }
  for (const f of assigned.filter(f => f.required)) {
    const value = values[f.id];
    if (value === undefined || value === false || typeof value === "string" && !value.trim()) throw new Error("Complete all required fields");
  }
  return values;
}
