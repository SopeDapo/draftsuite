import assert from "node:assert/strict";
import path from "node:path";
import express from "express";
import { serveStatic } from "../server/static";

async function main() {
const app = express();
serveStatic(app, path.resolve("dist/public"));
const server = app.listen(0, "127.0.0.1");

try {
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const address = server.address();
  assert(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;

  for (const route of ["/pdf-tools", "/pdf-tools/merge", "/pdf-tools/extract", "/pdf-tools/watermark"]) {
    const response = await fetch(`${base}${route}`);
    const html = await response.text();
    assert.equal(response.status, 200, route);
    assert(html.includes(`<link rel="canonical" href="https://clientdocs.app${route}">`), route);
    assert.match(html, /<meta name="robots" content="index,follow">/);
    assert.match(html, /<meta name="description" content="[^"]+">/);
  }

  const split = await fetch(`${base}/pdf-tools/split`, { redirect: "manual" });
  assert.equal(split.status, 301);
  assert.equal(split.headers.get("location"), "/pdf-tools/extract");

  const sign = await fetch(`${base}/pdf-tools/sign`);
  assert.equal(sign.status, 410);
  assert.equal(sign.headers.get("x-robots-tag"), "noindex");
  console.log("PDF Phase 1 static-route check: PASS");
} finally {
  server.close();
}
}

void main();
