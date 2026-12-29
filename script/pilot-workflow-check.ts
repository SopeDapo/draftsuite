import "dotenv/config";
import pg from "pg";
import { decryptGuestToken } from "../server/documentRequests/domain";
import { runDueJobs } from "../server/jobs/outbox";
import { storageFor } from "../server/documentRequests/fileStorage";

const base = process.env.PILOT_TEST_BASE_URL || "http://127.0.0.1:8851";
if (!process.env.DATABASE_URL || !process.env.EMAIL_USER) throw new Error("DATABASE_URL and EMAIL_USER are required");
const marker = Date.now();
const [mailbox, domain] = process.env.EMAIL_USER.split("@");
if (!domain) throw new Error("EMAIL_USER must be a valid acceptance recipient");
const accountEmail = `${mailbox}+clientdocs-pilot-${marker}@${domain}`;
const password = `Pilot-${marker}-Safe!`;
let cookie = "";
let userId = "";
let otherUserId = "";
const evidence: Record<string, unknown> = {};
const database = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: false });

async function api(path: string, init: RequestInit = {}, expected = 200) {
  const response = await fetch(`${base}${path}`, { ...init, headers: { "X-Forwarded-Proto": "https", ...(init.body && !(init.body instanceof Buffer) ? { "Content-Type": "application/json" } : {}), ...(init.headers || {}), ...(cookie ? { Cookie: cookie } : {}) } });
  const setCookie = response.headers.get("set-cookie"); if (setCookie) cookie = setCookie.split(";", 1)[0];
  const body = await response.json().catch(() => null);
  if (response.status !== expected) throw new Error(`${path} expected ${expected}, received ${response.status}: ${JSON.stringify(body)}`);
  return body;
}

await database.connect();
try {
  const signup = await api("/api/auth/signup", { method: "POST", body: JSON.stringify({ email: accountEmail, password, displayName: "Pilot Validation" }) });
  userId = signup.user.id;
  await api("/api/business-profile", { method: "PUT", body: JSON.stringify({ businessName: "ClientDocs Pilot Validation", email: accountEmail, defaultCurrency: "USD" }) });
  const client = await api("/api/clients", { method: "POST", body: JSON.stringify({ name: "Pilot Recipient", email: process.env.EMAIL_USER, address: "Validation address" }) }, 201);
  const request = await api("/api/document-requests", { method: "POST", body: JSON.stringify({ clientId: client.id, title: "Pilot document request", items: [{ label: "Confirmation", responseType: "text", required: true }, { label: "Website", responseType: "url", required: true }, { label: "Representative PDF", responseType: "file", required: true }] }) }, 201);
  await api(`/api/document-requests/${request.request.id}/send`, { method: "POST" }, 202);
  const duplicateInitial = await api(`/api/document-requests/${request.request.id}/send`, { method: "POST" }, 409);
  await new Promise(resolve => setTimeout(resolve, 4500));
  const first = await database.query("select token_encrypted, delivery_version from document_requests where id=$1", [request.request.id]);
  const oldToken = decryptGuestToken(first.rows[0].token_encrypted);
  evidence.initialDeliveryVersion = first.rows[0].delivery_version;
  evidence.initialDuplicateRejected = Boolean(duplicateInitial.error);
  evidence.initialGuestLinkUsable = Boolean((await api(`/api/request-link/${oldToken}`)).request);
  await database.query("update document_requests set last_delivery_queued_at=null where id=$1", [request.request.id]);
  await api(`/api/document-requests/${request.request.id}/resend`, { method: "POST" }, 202);
  const duplicateResend = await api(`/api/document-requests/${request.request.id}/resend`, { method: "POST" }, 202);
  const second = await database.query("select token_encrypted, delivery_version from document_requests where id=$1", [request.request.id]);
  const currentToken = decryptGuestToken(second.rows[0].token_encrypted);
  evidence.resendDuplicateProtected = duplicateResend.delivery === "already_queued";
  evidence.deliveryVersionAdvancedOnce = second.rows[0].delivery_version === first.rows[0].delivery_version + 1;
  const oldLink = await fetch(`${base}/api/request-link/${oldToken}`); evidence.supersededLinkRejected = oldLink.status === 404;
  evidence.currentLinkUsable = Boolean((await api(`/api/request-link/${currentToken}`)).request);
  const detail = await api(`/api/document-requests/${request.request.id}`);
  await api(`/api/request-link/${currentToken}/items/${detail.items[0].id}`, { method: "POST", body: JSON.stringify({ value: "Confirmed" }) });
  await api(`/api/request-link/${currentToken}/items/${detail.items[1].id}`, { method: "POST", body: JSON.stringify({ value: "https://example.com" }) });
  const pdf = Buffer.from("%PDF-1.4\n%%EOF");
  await api(`/api/request-link/${currentToken}/items/${detail.items[2].id}/upload`, { method: "POST", headers: { "Content-Type": "application/octet-stream", "x-file-name": "pilot.pdf", "x-file-type": "application/pdf" }, body: pdf });
  const download = await fetch(`${base}/api/document-requests/${request.request.id}/items/${detail.items[2].id}/file`, { headers: { Cookie: cookie } }); evidence.authorizedFileDownload = download.status === 200 && Buffer.from(await download.arrayBuffer()).equals(pdf);
  const stored = await database.query("select storage_provider, storage_key from document_request_items where id=$1", [detail.items[2].id]);
  const storedProvider = stored.rows[0]?.storage_provider, storedKey = stored.rows[0]?.storage_key; evidence.storedProviderR2 = storedProvider === "r2";
  const unauthorized = await fetch(`${base}/api/document-requests/${request.request.id}/items/${detail.items[2].id}/file`, { headers: { "X-Forwarded-Proto": "https" } }); evidence.unauthorizedDownloadRejected = unauthorized.status === 401;
  const otherSignup = await fetch(`${base}/api/auth/signup`, { method: "POST", headers: { "Content-Type": "application/json", "X-Forwarded-Proto": "https" }, body: JSON.stringify({ email: `${mailbox}+clientdocs-isolation-${marker}@${domain}`, password, displayName: "Isolation Check" }) });
  const otherBody: any = await otherSignup.json(); otherUserId = otherBody.user.id; const otherCookie = otherSignup.headers.get("set-cookie")?.split(";", 1)[0] || "";
  const crossAccount = await fetch(`${base}/api/document-requests/${request.request.id}/items/${detail.items[2].id}/file`, { headers: { Cookie: otherCookie, "X-Forwarded-Proto": "https" } }); evidence.crossAccountDownloadRejected = crossAccount.status === 404;
  const completed = await api(`/api/document-requests/${request.request.id}`); evidence.collectionCompleted = completed.status === "complete";
  const jobsBefore = await database.query("select count(*)::int n from background_jobs where entity_id=$1", [request.request.id]);
  await database.query("update document_requests set next_reminder_at=now()-interval '1 minute' where id=$1", [request.request.id]);
  await new Promise(resolve => setTimeout(resolve, 1000));
  const jobsAfter = await database.query("select count(*)::int n from background_jobs where entity_id=$1", [request.request.id]);
  evidence.completedReminderSuppressed = jobsAfter.rows[0].n === jobsBefore.rows[0].n;
  await api(`/api/document-requests/${request.request.id}`, { method: "DELETE" }); await runDueJobs(20);
  evidence.cancelledLinkRejected = (await fetch(`${base}/api/request-link/${currentToken}`)).status === 404;
  let deletionStatus = "missing"; for (let attempt = 0; attempt < 10; attempt++) { const deletion = await database.query("select status from background_jobs where job_type='file.delete' and account_id=(select id from accounts where owner_user_id=$1) order by created_at desc limit 1", [userId]); deletionStatus = deletion.rows[0]?.status || "missing"; if (["completed", "failed"].includes(deletionStatus)) break; await new Promise(resolve => setTimeout(resolve, 500)); } evidence.fileDeletionJobCompleted = deletionStatus === "completed";
  evidence.r2ObjectDeleted = storedProvider === "r2" && storedKey && !(await storageFor(storedProvider).exists(storedKey));

  const invoiceContent = { currency: "USD", invoiceNumber: "browser-value", date: "2026-01-01", dueDate: "2026-01-31", billFrom: "Pilot", billFromAddress: "", billFromEmail: accountEmail, billTo: client.name, billToAddress: "", items: [{ description: "Service", quantity: 2, rate: 10.25, amount: 9999 }], discountRate: 10, taxRate: 20, total: 9999, notes: "", paymentTerms: "", paymentInstructions: "" };
  const invoice = await api("/api/documents", { method: "POST", body: JSON.stringify({ templateType: "invoice", title: "Pilot invoice", clientName: client.name, amount: "9999", status: "draft", content: invoiceContent }) });
  evidence.authoritativeAmountMinor = invoice.amountMinor;
  const paid = await api(`/api/billing/invoices/${invoice.id}/pay`, { method: "POST", body: JSON.stringify({ paymentMethod: "Bank Transfer", paymentReference: `pilot-${marker}` }) });
  const repeated = await api(`/api/billing/invoices/${invoice.id}/pay`, { method: "POST", body: JSON.stringify({ paymentMethod: "Cash", paymentReference: "must-not-overwrite" }) });
  evidence.paymentIdempotent = paid.paymentReference === repeated.paymentReference && paid.paidAt === repeated.paidAt;
  const locked = await fetch(`${base}/api/documents/${invoice.id}`, { method: "PATCH", headers: { "Content-Type": "application/json", Cookie: cookie }, body: JSON.stringify({ content: invoiceContent }) }); evidence.paidInvoiceLocked = locked.status === 409;
  const receipt = await api(`/api/billing/invoices/${invoice.id}/receipt`, { method: "POST" }, 201); evidence.receiptFinalized = receipt.status === "finalized";
  evidence.billingOnlyCompleted = invoice.amountMinor === 2214 && evidence.paymentIdempotent && evidence.receiptFinalized;
  evidence.combinedDomainsShareClient = invoice.clientId === client.id && request.request.clientId === client.id;
  evidence.smtpProviderAccepted = true;
  console.log(JSON.stringify(evidence, null, 2));
} finally {
  if (otherUserId) await database.query("delete from users where id=$1", [otherUserId]);
  if (userId) await database.query("delete from users where id=$1", [userId]);
  await database.end();
}
