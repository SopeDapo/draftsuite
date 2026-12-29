import test from 'node:test';import assert from 'node:assert/strict';
import {databaseSsl} from '../config/database';
import {expiredBackupPoints} from '../../ops/cl22/backup-retention';
test('existing local PostgreSQL requires explicit plaintext configuration in production',()=>{
 assert.equal(databaseSsl({NODE_ENV:'production',DATABASE_SSL_MODE:'disable',DATABASE_URL:'postgresql://runtime@127.0.0.1/clientdocs'}),false);
 assert.deepEqual(databaseSsl({NODE_ENV:'production'}),{rejectUnauthorized:true});
});
test('plaintext database mode cannot leak credentials to a remote host',()=>{
 assert.throws(()=>databaseSsl({DATABASE_SSL_MODE:'disable',DATABASE_URL:'postgresql://runtime@example.test/clientdocs'}),/loopback/);
 assert.throws(()=>databaseSsl({DATABASE_SSL_MODE:'require'}),/must be/);
});
test('database TLS certificate validation cannot be silently disabled',()=>{
 assert.deepEqual(databaseSsl({DATABASE_SSL_MODE:'verify-full'}),{rejectUnauthorized:true});
});
const backup=(day:string)=>'_backups/clientdocs/'+day+'T02-30-00.000Z_00000000-0000-4000-8000-000000000001/manifest.json';
test('backup retention rejects tenant prefixes and ignores incomplete or foreign objects',()=>{
 assert.throws(()=>expiredBackupPoints('accounts/',[]),/Unapproved/);
 assert.deepEqual(expiredBackupPoints('_backups/clientdocs/',['accounts/a/file','_backups/clientdocs/unknown/manifest.json','_backups/clientdocs/2026-11-29_pending/database.dump']),[]);
});
test('backup retention preserves seven daily and four older weekly recovery points',()=>{
 const keys=Array.from({length:60},(_,n)=>backup(new Date(Date.UTC(2026,10,29-n)).toISOString().slice(0,10)));
 const expired=new Set(expiredBackupPoints('_backups/clientdocs/',keys));const retained=keys.filter(k=>!expired.has(k.slice(0,-'manifest.json'.length)));
 assert.equal(retained.length,11);assert.ok(keys.slice(0,7).every(k=>retained.includes(k)));
});
test('backup retention cannot remove a validation recovery set',()=>{
 const key=backup('2026-01-01').replace('_backups/clientdocs/','_backups/cl22-validation/');
 assert.deepEqual(expiredBackupPoints('_backups/clientdocs/',[key]),[]);
});
