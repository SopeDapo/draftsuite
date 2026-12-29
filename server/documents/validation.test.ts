import test from "node:test";
import assert from "node:assert/strict";
import { businessProfileInputSchema, createDocumentSchema, documentContentSchema, isDocumentId, updateDocumentSchema } from "./validation";

test("validates canonical document create and update payloads", () => {
  const created = createDocumentSchema.parse({ templateType: "invoice", title: "Invoice 100", content: { invoiceNumber: "100", items: [] } });
  assert.equal(created.status, "draft");
  assert.equal(created.content.invoiceNumber, "100");
  assert.equal(updateDocumentSchema.safeParse({ content: { notes: "changed" } }).success, true);
  assert.equal(updateDocumentSchema.safeParse({}).success, false);
  assert.equal(createDocumentSchema.safeParse({ templateType: "unknown", title: "Bad" }).success, false);
  for (const templateType of ["proposal", "nda", "service-agreement", "receipt"]) assert.equal(createDocumentSchema.safeParse({ templateType, title: "Legacy" }).success, false);
  assert.equal(updateDocumentSchema.safeParse({ templateType: "proposal", title: "Historical proposal" }).success, true);
  assert.equal(createDocumentSchema.safeParse({ templateType: "invoice", title: "Bad", status: "admin" }).success, false);
});

test("rejects PDF blobs and oversized canonical content", () => {
  assert.equal(documentContentSchema.safeParse({ pdfData: "data:application/pdf;base64,AAAA" }).success, false);
  assert.equal(documentContentSchema.safeParse({ value: "x".repeat(270_000) }).success, false);
});

test("validates document identifiers", () => {
  assert.equal(isDocumentId("fa7d7ef2-9af7-4d74-926d-4fcf4e986e99"), true);
  assert.equal(isDocumentId("../another-user"), false);
});

test("validates normalized business profile defaults", () => {
  const profile = businessProfileInputSchema.parse({ businessName: "Acme", defaultCurrency: "ngn" });
  assert.equal(profile.defaultCurrency, "NGN");
  assert.equal(businessProfileInputSchema.safeParse({ businessName: "Acme", defaultCurrency: "dollars" }).success, false);
  assert.equal(businessProfileInputSchema.safeParse({ businessName: "Acme", logo: "data:application/pdf;base64,AAAA" }).success, false);
});
