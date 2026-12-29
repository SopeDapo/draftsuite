"""Prepared release control. Explicit Stage C approval is required before execution."""
import os,sys,json,sqlite3
if len(sys.argv)!=3 or sys.argv[1]!='--execute' or sys.argv[2] not in ['stop','start','restart','enable-boot']:raise SystemExit('Approved --execute ACTION required')
os.chdir('/www/server/panel');sys.path[:0]=['/www/server/panel/class','/www/server/panel']
import public
from projectModel.nodejsModel import main
model=main();project=model.get_project_find('clientdocs')
if not project or project['path'].rstrip('/')!='/www/wwwroot/clientdocs':raise RuntimeError('Unexpected ClientDocs baseline')
action=sys.argv[2]
if action=='enable-boot':
 c=sqlite3.connect('/www/server/panel/data/default.db',timeout=5)
 try:
  c.execute('BEGIN IMMEDIATE');row=c.execute('SELECT id,path,project_config FROM sites WHERE name=?',('clientdocs',)).fetchone()
  if not row or row[1].rstrip('/')!='/www/wwwroot/clientdocs':raise RuntimeError('Unexpected project')
  cfg=json.loads(row[2]);cfg['is_power_on']=True;c.execute('UPDATE sites SET project_config=? WHERE id=? AND name=?',(json.dumps(cfg),row[0],'clientdocs'));c.commit()
 finally:c.close()
 print(json.dumps({'project':'clientdocs','bootStart':True}))
else:
 request=public.dict_obj();request.project_name='clientdocs';result=getattr(model,action+'_project')(request)
 if not result.get('status'):raise RuntimeError('ClientDocs control failed; inspect protected panel logs')
 print(json.dumps({'project':'clientdocs','action':action,'success':True}))
