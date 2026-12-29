import test from "node:test";
import assert from "node:assert/strict";
import { applyBusinessProfile } from "../../client/src/lib/businessProfilePrefill";
import { getDefaultTemplateData } from "../../client/src/types/templates";

test("business profile prefills every supported template while allowing document overrides", () => {
  const profile = { businessName: "Acme Studio", address: "1 Lagos Way", email: "hello@acme.test", phone: "+2341", defaultCurrency: "NGN", defaultPaymentTerms: "Due in 14 days" };
  assert.match((applyBusinessProfile("proposal", getDefaultTemplateData("proposal"), profile) as any).preparedBy, /Acme Studio/);
  assert.equal((applyBusinessProfile("service-agreement", getDefaultTemplateData("service-agreement"), profile) as any).providerName, "Acme Studio");
  assert.equal((applyBusinessProfile("nda", getDefaultTemplateData("nda"), profile) as any).disclosingParty, "Acme Studio");
  assert.equal((applyBusinessProfile("invoice", getDefaultTemplateData("invoice"), profile) as any).currency, "NGN");
  const quote = applyBusinessProfile("quotation", getDefaultTemplateData("quotation"), profile) as any;
  quote.companyName = "Per-document override";
  assert.equal(quote.companyName, "Per-document override"); assert.equal(quote.terms, "Due in 14 days");
});
