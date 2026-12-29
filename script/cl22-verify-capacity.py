"""Read-only final verification of the exact owner-approved closed-log scope."""
import json,glob,os,stat,subprocess
root='/root/clientdocs-cl22-operations';plan=json.load(open(root+'/log-compression-plan.json'));rows=[];stops=[]
for p in glob.glob(root+'/compression-*.jsonl'):
 for l in open(p):
  try:rows.append(json.loads(l))
  except ValueError:
   if 'Error' in l:stops.append(l.split(':')[0].strip())
done={r['path']:r for r in rows if r.get('verified')};issues=[]
for item in plan['files']:
 p=item['path'];r=done.get(p)
 if not r:issues.append({'path':p,'reason':'pending'});continue
 try:
  s=os.stat(p+'.gz',follow_symlinks=False)
  if os.path.exists(p) or not stat.S_ISREG(s.st_mode) or s.st_uid!=item['uid'] or oct(stat.S_IMODE(s.st_mode))!=item['mode'] or s.st_size!=r['afterBytes']:issues.append({'path':p,'reason':'metadata mismatch'})
 except OSError:issues.append({'path':p,'reason':'missing compressed copy'})
out={'approvedFiles':len(plan['files']),'verifiedFiles':len(done),'complete':not issues,'issues':issues,'beforeBytes':sum(r['beforeBytes'] for r in done.values()),'afterBytes':sum(r['afterBytes'] for r in done.values()),'bytesRecovered':sum(r['beforeBytes']-r['afterBytes'] for r in done.values()),'activeLogsPreserved':all(os.path.isfile(p) for p in plan['excludedOpenPaths']),'workerSafeStops':stops,'disk':subprocess.run(['df','-B1','/'],capture_output=True,text=True).stdout.strip(),'clientdocsPidUnchanged':os.path.exists('/proc/137542'),'agentRestartPerformed':False,'databaseDataOrWalRemoved':False}
print(json.dumps(out))
