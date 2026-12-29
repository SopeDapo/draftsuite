"""Approved daily UTC backup schedule without changing shared VPS timezone."""
import os,subprocess,json
root='/root/clientdocs-cl22-operations'
wrapper=root+'/run-managed-backup.sh'
text=open(wrapper).read()
if 'CL22_UTC_SCHEDULE_GUARD' not in text:
 text=text.replace('umask 077','umask 077\n# CL22_UTC_SCHEDULE_GUARD: Berlin DST must not shift the 02:30 UTC run.\n[ "$(date -u +%H%M)" = "0230" ] || exit 0')
 with open(wrapper,'w',newline='\n') as f:f.write(text)
os.chmod(wrapper,0o700)
r=subprocess.run(['crontab','-l'],capture_output=True,text=True)
if r.returncode not in (0,1):raise RuntimeError('Cannot read cron')
existing=r.stdout
if '# clientdocs-cl22-managed-backup' in existing:raise RuntimeError('Existing schedule requires review')
with open(root+'/crontab-before-stage-c','w') as f:f.write(existing)
os.chmod(root+'/crontab-before-stage-c',0o600)
cron=existing.rstrip()+'\n30 * * * * '+wrapper+' >> '+root+'/backup-cron.log 2>&1 # clientdocs-cl22-managed-backup\n'
subprocess.run(['crontab','-'],input=cron,text=True,check=True)
e={'scheduled':True,'effectiveTimeUTC':'02:30','effectiveTimeAfricaLagos':'03:30','serverTimezone':'Europe/Berlin','utcGuard':True,'sharedTimezoneChanged':False,'retention':'7 daily and 4 older weekly completed points','firstUnattendedRunVerified':False}
with open(root+'/schedule-evidence.json','w') as f:json.dump(e,f)
os.chmod(root+'/schedule-evidence.json',0o600)
print(json.dumps(e))
