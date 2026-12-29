import '../server/config/loadEnv';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {S3Client,GetObjectCommand,DeleteObjectCommand,PutObjectCommand} from '@aws-sdk/client-s3';
const fixture=JSON.parse(await fs.readFile('.logs/cl21-private/workflow-fixture.json','utf8'));
assert.match(fixture.email,/^cl21-\d+@example\.test$/);
assert.equal(fixture.provider,'r2');
assert.ok(fixture.key.startsWith(`accounts/${fixture.accountId}/requests/${fixture.requestId}/`));
const client=new S3Client({region:'auto',endpoint:process.env.R2_ENDPOINT||`https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,forcePathStyle:true,credentials:{accessKeyId:process.env.R2_ACCESS_KEY_ID!,secretAccessKey:process.env.R2_SECRET_ACCESS_KEY!}});
try {
 const input={Bucket:process.env.R2_BUCKET!,Key:fixture.key};
 const original=await client.send(new GetObjectCommand(input));
 const bytes=Buffer.from(await original.Body!.transformToByteArray());
 assert.equal(createHash('sha256').update(bytes).digest('hex'),fixture.sha256);
 await fs.writeFile('.logs/cl21-private/paired-r2-backup.pdf',bytes,{mode:0o600});
 // Only this script-created, synthetic object is removed for the recovery drill.
 await client.send(new DeleteObjectCommand(input));
 let absent=false;try{await client.send(new GetObjectCommand(input));}catch(e:any){absent=e.$metadata?.httpStatusCode===404;}
 assert.ok(absent);
 await client.send(new PutObjectCommand({...input,Body:await fs.readFile('.logs/cl21-private/paired-r2-backup.pdf'),ContentType:'application/pdf'}));
 const restored=await client.send(new GetObjectCommand(input));
 assert.equal(createHash('sha256').update(await restored.Body!.transformToByteArray()).digest('hex'),fixture.sha256);
 const result={syntheticObjectOnly:true,backupBeforeDeletion:true,absenceConfirmed:true,restoredToOriginalKey:true,sha256Match:true,customerObjectsModified:false};
 await fs.writeFile('.logs/cl21-paired-file-restore.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{client.destroy();}
