import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pdfToolHtml } from "../pdfToolSeo";
import { PdfWorkerClient } from "../../client/src/lib/pdfWorkerClient";
import { canUsePdfTools } from "../../client/src/lib/featureGating";

test("public tool HTML has unique metadata, an indexable canonical and a working anonymous entitlement", () => {
  const source = '<html><head><title>Old</title><meta name="description" content="Old"><meta name="robots" content="noindex"><link rel="canonical" href="https://old.invalid"></head></html>';
  for (const tool of ["merge", "extract", "watermark"] as const) {
    const html = pdfToolHtml(source, `/pdf-tools/${tool}`);
    assert.ok(html.includes(`href="https://clientdocs.app/pdf-tools/${tool}"`));
    assert.ok(html.includes('content="index,follow"'));
    assert.equal((html.match(/<title>/g) || []).length, 1);
    assert.equal(html.includes("Old"), false);
    assert.equal(canUsePdfTools(null, tool), true);
  }
});

test("active utility routes are anonymous and exclude the legacy signing utility", () => {
  const app = readFileSync("client/src/App.tsx", "utf8");
  for (const route of ["merge", "extract", "watermark"]) {
    const declaration = app.split("\n").find(line => line.includes(`path="/pdf-tools/${route}"`));
    assert.ok(declaration); assert.equal(declaration.includes("ProtectedRoute"), false);
  }
  assert.equal(app.includes('path="/pdf-tools/sign"'), false);
});

test("worker crashes, message errors, cancellation and unmount-style disposal reject pending work", async () => {
  for (const failure of ["crash", "message", "cancel"] as const) {
    let terminated = false;
    const fake: any = { terminate() { terminated = true; }, postMessage() {} };
    const client = new PdfWorkerClient(() => fake);
    const pending = client.process({ type: "watermark", file: new ArrayBuffer(1), text: "TEST" });
    if (failure === "crash") fake.onerror({ preventDefault() {} });
    if (failure === "message") fake.onmessageerror();
    if (failure === "cancel") client.cancel();
    await assert.rejects(pending);
    assert.equal(terminated, true);
  }
});
