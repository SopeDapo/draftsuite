import crypto from "node:crypto";
import { getRequestTokenEncryptionKey } from "../config/security";
import { z } from "zod";

export const REQUEST_STATUSES = ["draft", "sent", "in_progress", "complete", "overdue", "cancelled"] as const;
export const RESPONSE_TYPES = ["file", "text", "url"] as const;
export const requestItemInputSchema = z.object({ label: z.string().trim().min(1).max(200), instructions: z.string().trim().max(1000).optional().nullable(), required: z.boolean().default(true), responseType: z.enum(RESPONSE_TYPES) }).strict();
export const createRequestSchema = z.object({ clientId: z.string().uuid(), title: z.string().trim().min(1).max(200), instructions: z.string().trim().max(3000).optional().nullable(), dueDate: z.string().datetime().optional().nullable(), items: z.array(requestItemInputSchema).min(1).max(30) }).strict();
export const guestResponseSchema = z.object({ value: z.string().trim().min(1).max(10_000) }).strict();

export type ProgressItem = { required: boolean; status: string };
export function calculateRequestProgress(items: ProgressItem[]) {
  const completed = items.filter((item) => item.status === "complete").length;
  const requiredComplete = items.filter((item) => item.required).every((item) => item.status === "complete");
  return { completed, total: items.length, percent: items.length ? Math.round(completed / items.length * 100) : 0, requiredComplete };
}
export function effectiveRequestStatus(status: string, dueDate: Date | string | null, now = new Date()) {
  return ["sent", "in_progress"].includes(status) && dueDate && new Date(dueDate) < now ? "overdue" : status;
}
export function guestCanSubmit(request: { status: string; tokenExpiresAt: Date | null }, now = new Date()) {
  return !["draft", "complete", "cancelled"].includes(request.status) && !!request.tokenExpiresAt && request.tokenExpiresAt > now;
}
export function reminderEligibility(request: { status: string; nextReminderAt: Date | null; reminderCount: number }, now = new Date()) {
  return ["sent", "in_progress"].includes(request.status) && request.reminderCount < 3 && !!request.nextReminderAt && request.nextReminderAt <= now;
}
export function createGuestToken() { const token = crypto.randomBytes(32).toString("base64url"); return { token, hash: hashGuestToken(token) }; }
export function hashGuestToken(token: string) { return crypto.createHash("sha256").update(token).digest("hex"); }
function activeTokenKeyVersion(){const value=process.env.REQUEST_TOKEN_KEY_VERSION||'v1';if(!/^v[1-9][0-9]?$/.test(value))throw Error('Invalid active request-token key version');return value;}
function configuredTokenKeys(){const keys=new Map<string,string>([[activeTokenKeyVersion(),getRequestTokenEncryptionKey()]]);for(const entry of (process.env.REQUEST_TOKEN_PREVIOUS_KEYS||'').split(',').map(v=>v.trim()).filter(Boolean)){const at=entry.indexOf(':'),version=entry.slice(0,at),secret=entry.slice(at+1);if(at<1||!/^v[1-9][0-9]?$/.test(version)||secret.length<32||keys.has(version))throw Error('Invalid or duplicate previous request-token key configuration');keys.set(version,secret);}return keys;}
function tokenKey(secret:string) { return crypto.createHash("sha256").update(secret).digest(); }
function decryptPacked(packedValue:string,secret:string) { const packed=Buffer.from(packedValue,"base64url"); const decipher=crypto.createDecipheriv("aes-256-gcm",tokenKey(secret),packed.subarray(0,12)); decipher.setAuthTag(packed.subarray(12,28)); return Buffer.concat([decipher.update(packed.subarray(28)),decipher.final()]).toString("utf8"); }
export function encryptGuestToken(token:string) { const version=activeTokenKeyVersion(),secret=configuredTokenKeys().get(version)!; const iv=crypto.randomBytes(12); const cipher=crypto.createCipheriv("aes-256-gcm",tokenKey(secret),iv); const encrypted=Buffer.concat([cipher.update(token,"utf8"),cipher.final()]); return `${version}.${Buffer.concat([iv,cipher.getAuthTag(),encrypted]).toString("base64url")}`; }
export function decryptGuestToken(value:string) { const split=value.indexOf("."); if(split>0){const version=value.slice(0,split); const secret=configuredTokenKeys().get(version); if(!secret) throw new Error(`Unknown request-token key version: ${version}`); return decryptPacked(value.slice(split+1),secret);} return decryptPacked(value,process.env.SESSION_SECRET || "clientdocs-local-development-only"); }
export function isValidHttpUrl(value: string) { try { const url = new URL(value); return url.protocol === "https:" || url.protocol === "http:"; } catch { return false; } }
export function itemBelongsToRequest(item: { requestId: string } | null | undefined, requestId: string) { return !!item && item.requestId === requestId; }

export const REQUEST_STARTERS = {
  onboarding: { title: "General Client Onboarding", items: [{ label: "Company registration document", responseType: "file", required: true }, { label: "Company website", responseType: "url", required: false }, { label: "Primary contact details", responseType: "text", required: true }] },
  business: { title: "Business Documents", items: [{ label: "Tax certificate", responseType: "file", required: true }, { label: "Proof of address", responseType: "file", required: true }] },
  project: { title: "Project Onboarding", items: [{ label: "Project brief", responseType: "file", required: true }, { label: "Brand or reference links", responseType: "url", required: false }, { label: "Additional requirements", responseType: "text", required: false }] },
} as const;


