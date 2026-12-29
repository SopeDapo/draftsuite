import {safeDocxContainer} from '../security/docxContainer';
import {quarantinedStorage} from '../security/uploadQuarantine';
import { allocatedStorage } from "../services/storageAllocation";
import crypto from "node:crypto";
import { mkdir, readFile, rm, stat, writeFile, readdir } from "node:fs/promises";
import path from "node:path";
import { R2FileStorage, r2ConfigFromEnv } from "./r2FileStorage";

export const MAX_REQUEST_FILE_BYTES = 8 * 1024 * 1024;
export type StorageScope = { accountId: string; requestId: string; objectId?: string };
export type StoredObject = { provider: string; key: string; size: number };
export interface FileStorage { readonly provider: string; put(data: Buffer, scope?: StorageScope): Promise<StoredObject>; get(key: string): Promise<Buffer>; delete(key: string): Promise<void>; exists(key: string): Promise<boolean>; keys(): Promise<string[]>; healthCheck?(): Promise<void>; }
const keyOk = (key: string) => /^[0-9a-f-]{36}$/i.test(key);
export class LocalPrivateFileStorage implements FileStorage {
  readonly provider = "local-private";
  constructor(private readonly root = path.resolve(process.env.PRIVATE_UPLOAD_DIR || path.join(process.cwd(), "private_uploads"))) {}
  async put(data: Buffer, scope?:StorageScope) { await mkdir(this.root, { recursive: true }); const key=scope?.objectId || crypto.randomUUID(); if(!keyOk(key))throw new Error("Invalid reserved object ID"); await writeFile(path.join(this.root,key),data,{flag:"wx"}); return {provider:this.provider,key,size:data.length}; }
  async get(key:string) { if(!keyOk(key)) throw new Error("Invalid storage reference"); return readFile(path.join(this.root,key)); }
  async delete(key:string) { if(keyOk(key)) await rm(path.join(this.root,key),{force:true}); }
  async exists(key:string) { if(!keyOk(key)) return false; try { await stat(path.join(this.root,key)); return true; } catch { return false; } }
  async keys() { try { return (await readdir(this.root)).filter(keyOk); } catch { return []; } }
}
const localPrivateFileStorage = new LocalPrivateFileStorage();
const r2Config = r2ConfigFromEnv();
const r2FileStorage = r2Config ? new R2FileStorage(r2Config) : null;
export function selectDefaultFileStorage(env: NodeJS.ProcessEnv, localStorage: FileStorage, configuredR2: FileStorage | null) {
  if (env.NODE_ENV === "production") {
    if (!configuredR2) throw new Error("Production requires complete private R2 configuration; local file fallback is disabled");
    return configuredR2;
  }
  if (env.FILE_STORAGE_PROVIDER === "r2") {
    if (!configuredR2) throw new Error("FILE_STORAGE_PROVIDER=r2 requires complete R2 configuration");
    return configuredR2;
  }
  return localStorage;
}
const rawDefaultFileStorage: FileStorage = selectDefaultFileStorage(process.env, localPrivateFileStorage, r2FileStorage);
export const privateFileStorage: FileStorage = quarantinedStorage(allocatedStorage(rawDefaultFileStorage));
const storageProviders = new Map<string, FileStorage>([["local-private", quarantinedStorage(allocatedStorage(localPrivateFileStorage))], ["local", quarantinedStorage(allocatedStorage(localPrivateFileStorage))]]);
if (r2FileStorage) storageProviders.set(r2FileStorage.provider, quarantinedStorage(allocatedStorage(r2FileStorage)));
export function registerFileStorage(storage: FileStorage) { storageProviders.set(storage.provider, quarantinedStorage(storage)); }
export function storageFor(provider?: string | null) { const resolved = storageProviders.get(provider || privateFileStorage.provider); if (!resolved) throw new Error(`Storage provider ${provider} is not configured`); return resolved; }
export async function assertDurablePrivateStorage() { if (process.env.NODE_ENV === "production" && privateFileStorage.provider !== "r2") throw new Error("Production requires complete private R2 configuration; local file fallback is disabled"); await privateFileStorage.healthCheck?.(); }
const allowed = new Map([["application/pdf", [".pdf"]], ["image/png", [".png"]], ["image/jpeg", [".jpg", ".jpeg"]], ["image/webp", [".webp"]], ["text/plain", [".txt"]], ["text/csv", [".csv"]], ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", [".docx"]]]);
export function validateRequestFile(buffer: Buffer, originalName: string, mimeType: string) { if (!buffer.length || buffer.length > MAX_REQUEST_FILE_BYTES) return {ok:false as const,error:"File must be between 1 byte and 8 MB"}; const ext=path.extname(originalName).toLowerCase(); if(!allowed.get(mimeType)?.includes(ext)) return {ok:false as const,error:"File type is not allowed"}; const ok=mimeType==="application/pdf"?buffer.subarray(0,5).toString()==="%PDF-":mimeType==="image/png"?buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):mimeType==="image/jpeg"?buffer[0]===255&&buffer[1]===216:mimeType==="image/webp"?buffer.subarray(0,4).toString()==="RIFF"&&buffer.subarray(8,12).toString()==="WEBP":mimeType.includes("officedocument")?safeDocxContainer(buffer):true; return ok?{ok:true as const}:{ok:false as const,error:"File content does not match its declared type"}; }
export async function replaceStoredFile(storage: FileStorage, data: Buffer, commit: (object: StoredObject) => Promise<void>, oldKey?: string|null, oldProvider?: string|null, scope?: StorageScope) { const object=await storage.put(data, scope); try { await commit(object); } catch(error) { await storage.delete(object.key); throw error; } if(oldKey) await (oldProvider ? storageFor(oldProvider) : storage).delete(oldKey); return object; }
export async function reconcileOrphanFiles(storage: FileStorage, referencedKeys: Set<string>, dryRun=true) { const orphaned=(await storage.keys()).filter(key=>!referencedKeys.has(key)); if(!dryRun) for(const key of orphaned) await storage.delete(key); return orphaned; }
export const storePrivateFile=async(buffer:Buffer,scope?:StorageScope)=>(await privateFileStorage.put(buffer,scope)).key;
export const loadPrivateFile=(key:string,provider?:string|null)=>storageFor(provider).get(key);
export const deletePrivateFile=(key:string|null,provider?:string|null)=>key?storageFor(provider).delete(key):Promise.resolve();
