import assert from "node:assert/strict";
import crypto from "node:crypto";
import { test } from "node:test";
import { Readable } from "node:stream";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
} from "@aws-sdk/client-s3";

import { R2FileStorage, isR2StorageKey, r2ConfigFromEnv } from "./documentRequests/r2FileStorage";
import { LocalPrivateFileStorage, registerFileStorage, replaceStoredFile, selectDefaultFileStorage, storageFor, type FileStorage } from "./documentRequests/fileStorage";

const accountId = crypto.randomUUID();
const requestId = crypto.randomUUID();
const config = { accountId: "r2-account", accessKeyId: "access", secretAccessKey: "secret", bucket: "private", endpoint: "https://r2.invalid", region: "auto" };

class FakeS3 {
  objects = new Map<string, Buffer>();
  commands: unknown[] = [];
  failDelete = false;
  async send(command: any): Promise<any> {
    this.commands.push(command);
    if (command instanceof PutObjectCommand) { this.objects.set(command.input.Key, Buffer.from(command.input.Body)); return {}; }
    if (command instanceof GetObjectCommand) {
      const value = this.objects.get(command.input.Key);
      if (!value) throw Object.assign(new Error("missing"), { name: "NoSuchKey", $metadata: { httpStatusCode: 404 } });
      return { Body: Readable.from([value]) };
    }
    if (command instanceof HeadObjectCommand) {
      if (!this.objects.has(command.input.Key)) throw Object.assign(new Error("missing"), { name: "NotFound", $metadata: { httpStatusCode: 404 } });
      return {};
    }
    if (command instanceof DeleteObjectCommand) { if (this.failDelete) throw new Error("temporary R2 failure"); this.objects.delete(command.input.Key); return {}; }
    if (command instanceof ListObjectsV2Command) return { Contents: [...this.objects.keys()].map(Key => ({ Key })), IsTruncated: false };
    if (command instanceof HeadBucketCommand) return {};
    throw new Error("Unexpected command");
  }
}

test("R2 configuration is all-or-nothing and derives the account endpoint", () => {
  assert.equal(r2ConfigFromEnv({}), null);
  assert.throws(() => r2ConfigFromEnv({ R2_ACCOUNT_ID: "only-one-value" }), /Incomplete R2 configuration/);
  const parsed = r2ConfigFromEnv({ R2_ACCOUNT_ID: "abc", R2_ACCESS_KEY_ID: "key", R2_SECRET_ACCESS_KEY: "secret", R2_BUCKET: "bucket" });
  assert.equal(parsed?.endpoint, "https://abc.r2.cloudflarestorage.com");
  assert.equal(parsed?.region, "auto");
});

test("R2 adapter generates tenant/request keys and supports put, get, metadata, list, exists, delete and health", async () => {
  const client = new FakeS3();
  const storage = new R2FileStorage(config, client as any);
  const value = Buffer.from("private pdf bytes");
  const object = await storage.put(value, { accountId, requestId });
  assert.equal(object.provider, "r2");
  assert.equal(object.size, value.length);
  assert.match(object.key, new RegExp(`^accounts/${accountId}/requests/${requestId}/`));
  assert.equal(isR2StorageKey(object.key), true);
  const put = client.commands.find(command => command instanceof PutObjectCommand) as PutObjectCommand;
  assert.equal(put.input.CacheControl, "private, no-store");
  assert.equal(put.input.ContentType, "application/octet-stream");
  assert.deepEqual(await storage.get(object.key), value);
  assert.equal(await storage.exists(object.key), true);
  assert.deepEqual(await storage.keys(), [object.key]);
  await storage.healthCheck();
  await storage.delete(object.key);
  assert.equal(await storage.exists(object.key), false);
});

test("R2 adapter rejects caller-controlled and cross-shape keys", async () => {
  const storage = new R2FileStorage(config, new FakeS3() as any);
  await assert.rejects(() => storage.put(Buffer.from("x")), /account and request scope/);
  await assert.rejects(() => storage.get("../../secret"), /Invalid R2 storage reference/);
  await assert.rejects(() => storage.delete(`accounts/${accountId}/requests/${requestId}/invoice.pdf`), /Invalid R2 storage reference/);
});

test("production selection requires R2 and never falls back to local storage", () => {
  const local = { provider: "local-private" } as FileStorage;
  const r2 = { provider: "r2" } as FileStorage;
  assert.throws(() => selectDefaultFileStorage({ NODE_ENV: "production" }, local, null), /local file fallback is disabled/);
  assert.equal(selectDefaultFileStorage({ NODE_ENV: "production" }, local, r2), r2);
  assert.equal(selectDefaultFileStorage({ NODE_ENV: "development" }, local, r2), local);
  assert.equal(selectDefaultFileStorage({ NODE_ENV: "development", FILE_STORAGE_PROVIDER: "r2" }, local, r2), r2);
});

test("provider routing retains historical local aliases and fails closed for unknown providers", () => {
  assert.equal(storageFor("local").provider, "local-private");
  assert.equal(storageFor("local-private").provider, "local-private");
  assert.throws(() => storageFor("unconfigured-provider"), /not configured/);
});

test("cross-provider replacement commits R2 metadata before deleting the prior provider", async () => {
  const oldDeletes: string[] = [];
  const oldStorage: FileStorage = {
    provider: "replacement-test-old",
    put: async () => ({ provider: "replacement-test-old", key: "old", size: 1 }),
    get: async () => Buffer.alloc(0),
    delete: async key => { oldDeletes.push(key); },
    exists: async () => true,
    keys: async () => [],
  };
  registerFileStorage(oldStorage);
  const client = new FakeS3();
  const r2 = new R2FileStorage(config, client as any);
  let committedProvider = "";
  const saved = await replaceStoredFile(r2, Buffer.from("new"), async object => { committedProvider = object.provider; }, "old-key", oldStorage.provider, { accountId, requestId });
  assert.equal(committedProvider, "r2");
  assert.equal(saved.provider, "r2");
  assert.deepEqual(oldDeletes, ["old-key"]);
});

test("failed database commit removes the newly uploaded R2 object", async () => {
  const client = new FakeS3();
  const r2 = new R2FileStorage(config, client as any);
  await assert.rejects(() => replaceStoredFile(r2, Buffer.from("new"), async () => { throw new Error("database failure"); }, null, null, { accountId, requestId }), /database failure/);
  assert.equal(client.objects.size, 0);
});
