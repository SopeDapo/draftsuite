/** Retention never selects tenant objects, partial sets or an unapproved prefix. */
export function expiredBackupPoints(prefix:string,keys:string[]){
 if(prefix!=='_backups/clientdocs/')throw new Error('Unapproved backup retention prefix');
 const pattern=/^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}Z_[a-f0-9-]{36}\/manifest\.json$/i;
 const manifests=keys.filter(k=>k.startsWith(prefix)&&pattern.test(k.slice(prefix.length))).sort().reverse();
 const keep=new Set<string>(),days=new Set<string>(),weeks=new Set<string>();
 for(const key of manifests){const day=key.slice(prefix.length,prefix.length+10);if(days.size<7&&!days.has(day)){days.add(day);keep.add(key);}}
 const oldest=[...days].sort()[0];
 for(const key of manifests){const day=key.slice(prefix.length,prefix.length+10);if(day>=oldest)continue;const date=new Date(day+'T00:00:00Z');if(Number.isNaN(date.getTime()))continue;date.setUTCDate(date.getUTCDate()-((date.getUTCDay()+6)%7));const week=date.toISOString().slice(0,10);if(weeks.size<4&&!weeks.has(week)){weeks.add(week);keep.add(key);}}
 return manifests.filter(k=>!keep.has(k)).map(k=>k.slice(0,-'manifest.json'.length));
}
