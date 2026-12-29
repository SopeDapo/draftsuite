"""Independent normal curl client; no user-agent spoofing, challenge solving or TLS bypass."""
import subprocess,json,re,hashlib,os,datetime,urllib.parse
def get(url):
 p=subprocess.run(['curl','--silent','--show-error','--max-time','20','--dump-header','-',url],capture_output=True,timeout=25)
 if p.returncode:return {'url':url,'curlExit':p.returncode},b''
 head,body=p.stdout.split(b'\r\n\r\n',1);lines=head.decode(errors='replace').splitlines();status=int(lines[0].split()[1]);headers=dict(l.lower().split(': ',1) for l in lines[1:] if ': ' in l)
 item={'url':url,'status':status,'server':headers.get('server'),'contentType':headers.get('content-type')}
 if 'location' in headers:
  u=urllib.parse.urlparse(headers['location']);item['redirectHost']=u.hostname;item['redirectScheme']=u.scheme
  if 'redirect_uri' in urllib.parse.parse_qs(u.query):item['oauthCallback']=urllib.parse.parse_qs(u.query)['redirect_uri'][0]
 return item,body
out={'checkedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'network':'VPS public Cloudflare','client':'ordinary curl defaults','tlsVerification':True,'checks':[]};home=''
for url in ['https://clientdocs.app/','http://clientdocs.app/','https://www.clientdocs.app/','https://clientdocs.app/pricing','https://clientdocs.app/terms','https://clientdocs.app/privacy','https://clientdocs.app/contact','https://clientdocs.app/api/auth/user','https://clientdocs.app/api/auth/google']:
 item,body=get(url);out['checks'].append(item)
 if url=='https://clientdocs.app/' and item.get('status')==200:home=body.decode()
for asset in re.findall(r'(?:src|href)="(/assets/[^\"]+)"',home):
 item,body=get('https://clientdocs.app'+asset);local='/www/wwwroot/clientdocs/dist/public'+asset;item['matchesDeployedBytes']=os.path.isfile(local) and hashlib.sha256(body).digest()==hashlib.sha256(open(local,'rb').read()).digest();out['checks'].append(item)
out['browserInspection']=False
print(json.dumps(out))
