"""Read-only public acceptance from VPS network, with ordinary TLS verification."""
import urllib.request,urllib.error,urllib.parse,ssl,json,re,hashlib,os,datetime
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*args,**kwargs):return None
opener=urllib.request.build_opener(NoRedirect,urllib.request.HTTPSHandler(context=ssl.create_default_context()))
out={'checkedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'network':'authorized VPS to public Cloudflare','tlsVerification':True,'checks':[]}
html=''
for path in ['https://clientdocs.app/','http://clientdocs.app/','https://www.clientdocs.app/','https://clientdocs.app/pricing','https://clientdocs.app/terms','https://clientdocs.app/privacy','https://clientdocs.app/contact','https://clientdocs.app/api/auth/user','https://clientdocs.app/api/auth/google','https://clientdocs.app/api/request-link/not-a-valid-token']:
 try:r=opener.open(path,timeout=15)
 except urllib.error.HTTPError as e:r=e
 body=r.read();item={'url':path,'status':r.code,'server':r.headers.get('server'),'contentType':r.headers.get('content-type')}
 location=r.headers.get('location')
 if location:
  u=urllib.parse.urlparse(location);item['redirectHost']=u.hostname;item['redirectScheme']=u.scheme
  callback=urllib.parse.parse_qs(u.query).get('redirect_uri');
  if callback:item['oauthCallback']=callback[0]
 if path=='https://clientdocs.app/':html=body.decode()
 out['checks'].append(item)
assets=re.findall(r'(?:src|href)="(/assets/[^\"]+)"',html)
for asset in assets:
 with opener.open('https://clientdocs.app'+asset,timeout=20) as r:
  content=r.read();local='/www/wwwroot/clientdocs/dist/public'+asset
  out['checks'].append({'asset':asset,'status':r.code,'matchesDeployedBytes':os.path.isfile(local) and hashlib.sha256(content).digest()==hashlib.sha256(open(local,'rb').read()).digest()})
out['browserInspection']=False
print(json.dumps(out))
