import test from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { runOperation } from "../../client/src/workers/pdfWorker";
import { PdfWorkerClient } from "../../client/src/lib/pdfWorkerClient";

async function fixture(sizes: [number, number][]) {
  const pdf = await PDFDocument.create(); sizes.forEach(size => pdf.addPage(size));
  return (await pdf.save()).buffer as ArrayBuffer;
}
test("merge preserves page count, ordering and mixed dimensions", async () => {
  const bytes = await runOperation({ type: "merge", files: [await fixture([[200, 300], [600, 200]]), await fixture([[350, 450]])] });
  const pdf = await PDFDocument.load(bytes);
  assert.deepEqual(pdf.getPages().map(page => [page.getWidth(), page.getHeight()]), [[200, 300], [600, 200], [350, 450]]);
});
test("extract produces one PDF in requested order and rejects invalid ranges", async () => {
  const file = await fixture([[200, 300], [600, 200], [350, 450]]);
  const result = await PDFDocument.load(await runOperation({ type: "extract", file, ranges: "3, 1" }));
  assert.deepEqual(result.getPages().map(page => page.getWidth()), [350, 200]);
  await assert.rejects(() => runOperation({ type: "extract", file, ranges: "4" }));
});
test("watermark transforms all portrait, landscape and small pages without resizing", async () => {
  const sizes: [number, number][] = [[200, 300], [600, 200], [80, 90]];
  const file = await fixture(sizes);
  const result = await runOperation({ type: "watermark", file, text: "CONFIDENTIAL" });
  const pdf = await PDFDocument.load(result);
  assert.deepEqual(pdf.getPages().map(page => [page.getWidth(), page.getHeight()]), sizes);
  assert.ok(result.byteLength > file.byteLength);
  assert.ok(pdf.getPages().every(page => page.node.Contents()));
});
test("malformed, encrypted and over-page-limit PDFs are rejected", async () => {
  await assert.rejects(() => runOperation({ type: "watermark", file: new TextEncoder().encode("not a PDF").buffer, text: "TEST" }));
  const encrypted = await PDFDocument.create(); encrypted.addPage();
  // An Encrypt trailer is sufficient to exercise pdf-lib's encrypted-document rejection.
  const { PDFName, PDFDict } = await import("pdf-lib");
  encrypted.context.trailerInfo.Encrypt = encrypted.context.register(PDFDict.withContext(encrypted.context));
  await assert.rejects(async () => runOperation({ type: "watermark", file: (await encrypted.save()).buffer as ArrayBuffer, text: "TEST" }), /encrypted/i);
  const huge = await fixture(Array.from({ length: 501 }, () => [100, 100] as [number, number]));
  await assert.rejects(() => runOperation({ type: "watermark", file: huge, text: "TEST" }), /500/);
});
test("worker timeout rejects pending work and a subsequent operation can recover", async () => {
  let count = 0;
  const client = new PdfWorkerClient(() => {
    const succeeds = ++count > 1;
    const fake: any = { terminate() {}, postMessage({ id }: any) { if (succeeds) queueMicrotask(() => fake.onmessage({ data: { id, success: true, result: new Uint8Array([1]) } })); } };
    return fake;
  }, 5);
  const operation = { type: "watermark" as const, file: new ArrayBuffer(1), text: "TEST" };
  const pending = client.process(operation);
  await assert.rejects(client.process(operation), /current PDF/);
  await assert.rejects(pending, /limit/);
  assert.deepEqual(await client.process(operation), new Uint8Array([1]));
});
