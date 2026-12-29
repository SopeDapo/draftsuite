import "dotenv/config";
import crypto from "node:crypto";

import { R2FileStorage, r2ConfigFromEnv } from "../server/documentRequests/r2FileStorage";

const config = r2ConfigFromEnv();
if (!config) throw new Error("Complete R2 configuration is required for the R2 storage check");

const storage = new R2FileStorage(config);
const scope = { accountId: crypto.randomUUID(), requestId: crypto.randomUUID() };
const expected = Buffer.from(`%PDF-1.4\n% ClientDocs disposable R2 check ${crypto.randomUUID()}\n%%EOF`);
const object = await storage.put(expected, scope);
const result: Record<string, unknown> = { provider: object.provider, tenantScopedKey: object.key.startsWith(`accounts/${scope.accountId}/requests/${scope.requestId}/`) };

try {
  result.existsAfterPut = await storage.exists(object.key);
  result.byteIntegrity = (await storage.get(object.key)).equals(expected);
  result.bucketReachable = true;
} finally {
  await storage.delete(object.key);
}

result.deleted = !(await storage.exists(object.key));
console.log(JSON.stringify(result, null, 2));
if (!Object.values(result).every(Boolean)) process.exitCode = 1;
