"""Prepare the exact approved release without touching the live app."""
import os,hashlib,tarfile,subprocess,json
root='/root/clientdocs-cl22-operations'
archive=root+'/clientdocs-cl22-candidate.tar.gz'
assert hashlib.sha256(open(archive,'rb').read()).hexdigest()=='81fe7174383d485f79a37e5392dc6276138c9cb8aea76b3567bd6921c49ffd8b','Archive drift'
stage=root+'/stage-81fe7174'
os.mkdir(stage,0o700)
with tarfile.open(archive) as t:
 for m in t.getmembers():
  target=os.path.abspath(os.path.join(stage,m.name))
  if not target.startswith(stage+'/') or m.issym() or m.islnk():raise RuntimeError('Unsafe archive member')
 t.extractall(stage,filter='data')
env=os.environ.copy();env['PATH']='/www/server/nodejs/v22.15.0/bin:'+env['PATH']
with open(root+'/linux-install.log','w') as log:
 result=subprocess.run(['npm','ci','--omit=dev','--no-audit','--no-fund'],cwd=stage,env=env,stdout=log,stderr=log,timeout=600)
if result.returncode:raise RuntimeError('Linux dependency preflight failed; protected log retained')
print(json.dumps({'archiveHashVerified':True,'linuxDependenciesInstalled':True,'productionApplicationChanged':False}))
