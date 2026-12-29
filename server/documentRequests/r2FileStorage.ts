import crypto from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
  type S3ClientConfig,
} from "@aws-sdk/client-s3";

import type { FileStorage, StorageScope, StoredObject } from "./fileStorage";

export type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  endpoint: string;
  region: string;
};

type S3LikeClient = Pick<S3Client, "send">;

const uuid = "[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";
const r2KeyPattern = new RegExp(`^accounts/${uuid}/requests/${uuid}/${uuid}$`, "i");

export function r2ConfigFromEnv(env: NodeJS.ProcessEnv = process.env): R2Config | null {
  const accountId = env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = env.R2_BUCKET?.trim();
  const endpoint = env.R2_ENDPOINT?.trim() || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : "");
  const region = env.R2_REGION?.trim() || "auto";
  const values = [accountId, accessKeyId, secretAccessKey, bucket, endpoint];
  if (values.every(Boolean)) return { accountId: accountId!, accessKeyId: accessKeyId!, secretAccessKey: secretAccessKey!, bucket: bucket!, endpoint, region };
  if (values.some(Boolean)) throw new Error("Incomplete R2 configuration: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET are required together");
  return null;
}

export function isR2StorageKey(key: string) {
  return r2KeyPattern.test(key);
}

export class R2FileStorage implements FileStorage {
  readonly provider = "r2";
  private readonly client: S3LikeClient;

  constructor(private readonly config: R2Config, client?: S3LikeClient) {
    const clientConfig: S3ClientConfig = {
      region: config.region,
      endpoint: config.endpoint,
      forcePathStyle: true,
      credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
    };
    this.client = client || new S3Client(clientConfig);
  }

  private assertKey(key: string) {
    if (!isR2StorageKey(key)) throw new Error("Invalid R2 storage reference");
  }

  async put(data: Buffer, scope?: StorageScope): Promise<StoredObject> {
    if (!scope || !crypto.randomUUID || !/^[0-9a-f-]{36}$/i.test(scope.accountId) || !/^[0-9a-f-]{36}$/i.test(scope.requestId)) {
      throw new Error("R2 writes require valid account and request scope");
    }
    const key = `accounts/${scope.accountId}/requests/${scope.requestId}/${scope.objectId || crypto.randomUUID()}`;
    await this.client.send(new PutObjectCommand({ Bucket: this.config.bucket, Key: key, Body: data, ContentType: "application/octet-stream", CacheControl: "private, no-store" }));
    return { provider: this.provider, key, size: data.length };
  }

  async get(key: string): Promise<Buffer> {
    this.assertKey(key);
    const result = await this.client.send(new GetObjectCommand({ Bucket: this.config.bucket, Key: key }));
    if (!result.Body) throw new Error("R2 object has no body");
    if (typeof result.Body.transformToByteArray === "function") return Buffer.from(await result.Body.transformToByteArray());
    const chunks: Buffer[] = [];
    for await (const chunk of result.Body as AsyncIterable<Uint8Array>) chunks.push(Buffer.from(chunk));
    return Buffer.concat(chunks);
  }

  async delete(key: string): Promise<void> {
    this.assertKey(key);
    await this.client.send(new DeleteObjectCommand({ Bucket: this.config.bucket, Key: key }));
  }

  async exists(key: string): Promise<boolean> {
    if (!isR2StorageKey(key)) return false;
    try {
      await this.client.send(new HeadObjectCommand({ Bucket: this.config.bucket, Key: key }));
      return true;
    } catch (error: any) {
      if (error?.$metadata?.httpStatusCode === 404 || error?.name === "NotFound" || error?.name === "NoSuchKey") return false;
      throw error;
    }
  }

  async keys(): Promise<string[]> {
    const keys: string[] = [];
    let continuationToken: string | undefined;
    do {
      const page = await this.client.send(new ListObjectsV2Command({ Bucket: this.config.bucket, Prefix: "accounts/", ContinuationToken: continuationToken }));
      for (const object of page.Contents || []) if (object.Key && isR2StorageKey(object.Key)) keys.push(object.Key);
      continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (continuationToken);
    return keys;
  }

  async healthCheck(): Promise<void> {
    await this.client.send(new HeadBucketCommand({ Bucket: this.config.bucket }));
  }
}
