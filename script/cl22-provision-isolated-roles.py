"""Owner-approved Stage B2. No production grants/schema/config changes."""
import os,json,subprocess,secrets,hashlib,hmac,base64,urllib.parse
e={}
for l in open('/www/wwwroot/clientdocs/.env.production'):
 if '=' in l and not l.lstrip().startswith('#'):
  k,v=l.strip().split('=',1);e[k]=v.strip('"\'')
u=urllib.parse.urlparse(e['DATABASE_URL']);env=os.environ.copy();env.update(PGHOST='127.0.0.1',PGPORT='5432',PGUSER=urllib.parse.unquote(u.username),PGPASSWORD=urllib.parse.unquote(u.password),PGDATABASE='clientdocs_cl21_validation_20261128')
def run(sql):
 p=subprocess.run(['psql','-X','-v','ON_ERROR_STOP=1','-At'],input=sql,env=env,text=True,capture_output=True)
 if p.returncode:raise RuntimeError('Isolated role preparation failed; SQL details withheld')
 return p.stdout.strip()
if run('SELECT value FROM cl21_validation_marker')!='synthetic-only':raise RuntimeError('Missing synthetic database marker')
if run("SELECT count(*) FROM pg_roles WHERE rolname IN('clientdocs_owner','clientdocs_migrator','clientdocs_runtime','clientdocs_backup')")!='0':raise RuntimeError('Proposed role names already exist; never overwrite')
folder='/root/clientdocs-cl22-operations';os.makedirs(folder,mode=0o700,exist_ok=True);os.chmod(folder,0o700)
run(open(folder+'/role-provision.sql').read())
credentials={}
for role in ['clientdocs_runtime','clientdocs_migrator','clientdocs_backup']:
 password=secrets.token_urlsafe(48);salt=secrets.token_bytes(16);salted=hashlib.pbkdf2_hmac('sha256',password.encode(),salt,4096)
 stored=hashlib.sha256(hmac.new(salted,b'Client Key',hashlib.sha256).digest()).digest();server=hmac.new(salted,b'Server Key',hashlib.sha256).digest()
 enc=lambda b:base64.b64encode(b).decode();verifier='SCRAM-SHA-256$4096:'+enc(salt)+'$'+enc(stored)+':'+enc(server)
 run("ALTER ROLE "+role+" PASSWORD '"+verifier+"'; GRANT CONNECT ON DATABASE clientdocs_cl21_validation_20261128 TO "+role)
 credentials[role]={'username':role,'password':password,'database':'clientdocs_cl21_validation_20261128'}
p=folder+'/isolated-role-credentials.json';fd=os.open(p,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
with os.fdopen(fd,'w') as f:json.dump(credentials,f)
run(open(folder+'/transfer-ownership.sql').read())
for f in ['0007_electronic_signatures.sql','0008_cl2_subscription_integrity.sql','0009_cl21_operational_integrity.sql']:
 run('SET ROLE clientdocs_owner;\n'+open(folder+'/'+f).read())
run(open(folder+'/runtime-role-grants.sql').read())
print(json.dumps({'rolesCreated':4,'database':'isolated synthetic only','productionGrantsChanged':False,'sharedCredentialsChanged':False,'ownerMigrationRehearsal':True,'privateCredentialsSaved':True}))
