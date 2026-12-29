import test from "node:test";
import assert from "node:assert/strict";
import { BillingDraftLifecycle, meaningfulBillingItem } from "../../client/src/lib/billingDraftLifecycle";

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
function fixture() {
  const calls = { post: 0, patch: 0, recover: 0, clear: 0 };
  const lifecycle = new BillingDraftLifecycle<{ client: string }>({
    async create(data) { calls.post++; await wait(2); return { id: "doc-1", data }; },
    async update(id, data) { calls.patch++; return { id, data }; },
    recover() { calls.recover++; }, clearRecovery() { calls.clear++; },
  }, undefined, 5);
  return { lifecycle, calls };
}

test("opening and initializing billing pages creates no server or recovery draft", async () => {
  for (const type of ["invoice", "quotation"]) {
    const { lifecycle, calls } = fixture(); lifecycle.initialize({ client: type }); await wait(12);
    assert.deepEqual(calls, { post: 0, patch: 0, recover: 0, clear: 0 }); lifecycle.dispose();
  }
});

test("profile, dates, currency and logo initialization never count as intent", async () => {
  const { lifecycle, calls } = fixture(); lifecycle.initialize({ client: "profile/date/USD/logo" }); await wait(12);
  assert.equal(calls.post, 0); assert.equal(calls.recover, 0);
});

test("rapid meaningful edits share exactly one first POST and later edits PATCH it", async () => {
  const { lifecycle, calls } = fixture();
  lifecycle.markIntent({ client: "A" }); lifecycle.markIntent({ client: "AB" }); lifecycle.markIntent({ client: "ABC" });
  await wait(60); assert.equal(calls.post, 1); assert.equal(calls.patch, 0); assert.equal(lifecycle.documentId, "doc-1");
  lifecycle.markIntent({ client: "ABCD" }); await wait(30); assert.equal(calls.post, 1); assert.equal(calls.patch, 1);
  assert(calls.recover >= 2); lifecycle.dispose();
});

test("concurrent explicit first saves use one POST", async () => {
  const { lifecycle, calls } = fixture(); lifecycle.markIntent({ client: "A" });
  await Promise.all([lifecycle.save({ client: "A" }), lifecycle.save({ client: "A" })]); assert.equal(calls.post, 1);
});

test("commercial line-item intent requires description, quantity and a valid rate", () => {
  assert.equal(meaningfulBillingItem({ description: "", quantity: 1, rate: 10 }), false);
  assert.equal(meaningfulBillingItem({ description: "Service", quantity: 0, rate: 10 }), false);
  assert.equal(meaningfulBillingItem({ description: "Service", quantity: 1, rate: 0 }), true);
});
