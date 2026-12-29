"""PREPARED ONLY: explicit approval required before --execute on the VPS.
Replace exact approved closed log files with verified compressed equivalents.
No PostgreSQL data, WAL, active logs or unrelated paths are eligible.
"""
import os,sys,json,gzip,hashlib,shutil,tempfile,stat
if len(sys.argv)!=3 or sys.argv[1]!='--execute':raise SystemExit('Explicit approval and --execute PLAN are required')
plan=json.load(open(sys.argv[2]));root='/www/server/pgsql/logs'
def opened(path):
 for proc in os.scandir('/proc'):
  if not proc.name.isdigit():continue
  try:
   for fd in os.scandir(proc.path+'/fd'):
    try:
     if os.readlink(fd.path)==path:return True
    except OSError:pass
  except OSError:pass
 return False
def digest(stream):
 h=hashlib.sha256()
 for b in iter(lambda:stream.read(1024*1024),b''):h.update(b)
 return h.digest()
results=[]
for f in plan['files']:
 p=f['path'];resolved=os.path.realpath(p)
 if os.path.dirname(resolved)!=root or resolved!=p or not os.path.basename(p).startswith('postgresql-') or not p.endswith('.log'):raise RuntimeError('Path outside approved log scope')
 s=os.stat(p,follow_symlinks=False)
 if not stat.S_ISREG(s.st_mode) or s.st_size!=f['bytes'] or abs(s.st_mtime-f['mtime'])>0.001 or opened(p):raise RuntimeError('Approved log changed or open; stop and reassess')
 if shutil.disk_usage(root).free<5*1024**3:raise RuntimeError('Insufficient compression workspace')
 target=p+'.gz'
 if os.path.exists(target):raise RuntimeError('Compressed target already exists; never overwrite')
 fd,tmp=tempfile.mkstemp(prefix='.cl22-log-',dir=root);os.close(fd)
 try:
  with open(p,'rb') as source,gzip.open(tmp,'wb',compresslevel=6) as dest:shutil.copyfileobj(source,dest,1024*1024)
  with open(p,'rb') as source,gzip.open(tmp,'rb') as dest:
   if digest(source)!=digest(dest):raise RuntimeError('Compressed log hash mismatch')
  latest=os.stat(p)
  if (s.st_ino,s.st_size,s.st_mtime_ns)!=(latest.st_ino,latest.st_size,latest.st_mtime_ns) or opened(p):raise RuntimeError('Log changed during compression')
  os.chown(tmp,s.st_uid,s.st_gid);os.chmod(tmp,stat.S_IMODE(s.st_mode));os.utime(tmp,(s.st_atime,s.st_mtime))
  with open(tmp,'rb') as verified:os.fsync(verified.fileno())
  os.link(tmp,target);os.unlink(tmp) # Fail rather than overwrite a concurrent target.
  os.unlink(p) # Owner-approved replacement only after verified compressed copy exists.
  results.append({'path':p,'beforeBytes':s.st_size,'afterBytes':os.path.getsize(target),'verified':True})
  print(json.dumps(results[-1]),flush=True)
 finally:
  if os.path.exists(tmp):os.unlink(tmp)
print(json.dumps({'completed':len(results),'bytesRecovered':sum(r['beforeBytes']-r['afterBytes'] for r in results)}))
