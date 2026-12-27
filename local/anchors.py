#!/usr/bin/python3
import concurrent.futures as cf, hashlib,json,os,re,subprocess,urllib.request,urllib.parse,socket,ipaddress,time,fcntl
from pathlib import Path
os.umask(0o077)
root=Path.home()/'civitas-private'/'anchors'
root.mkdir(exist_ok=True)
lock=(root/'lock').open('w')
fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
safe=root/'text'
safe.mkdir(exist_ok=True)
fields='title abstract summary motivation rationale comment rationaleStatement precedentDiscussion counterargumentDiscussion conclusion'.split()
def project(h,b):
 if len(b)>2097152 or hashlib.blake2b(b,digest_size=32).hexdigest()!=h:return False
 try:
  obj=json.loads(b.decode('utf-8-sig'))
  body=obj.get('body',obj)
  if not isinstance(body,dict):return False
  out={}
  for k in fields:
   x=body.get(k)
   if isinstance(x,dict):x=x.get('@value')
   if isinstance(x,str) and x.strip():
    x=re.sub(r'[\x00-\x08\x0b-\x1f\u202a-\u202e\u2066-\u2069\u200b\ufeff]','',x)
    out[k]=x[:512] if k=='title' else x[:79999]+('…' if len(x)>79999 else '')
  data=json.dumps(dict(body=out),ensure_ascii=False).encode()
  if not out or len(data)>262144:return False
  tmp=safe/(h+'.tmp')
  tmp.write_bytes(data);tmp.replace(safe/h)
  return True
 except (ValueError,TypeError,AttributeError,RecursionError):return False
def save(h,b):
 if not project(h,b):return False
 tmp=root/(h+'.tmp')
 tmp.write_bytes(b)
 tmp.replace(root/h)
 return True
def links(url):
 m=re.fullmatch(r'(?:ipfs://(?:ipfs/)?|https://[^/]+/ipfs/)(Qm[1-9A-HJ-NP-Za-km-z]{44}|b[a-z2-7]{45,100})(/[a-zA-Z0-9_.-]+)?',url)
 if m and m[2] not in ('/.','/..'):
  for host in ('ipfs.filebase.io','gateway.pinata.cloud','ipfs.io'):
   yield 'https://'+host+'/ipfs/'+m[1]+(m[2] or '')
 elif re.fullmatch(r'https://(?:raw\.githubusercontent\.com|dreptalk\.com|drep\.sulkta\.com)/[a-zA-Z0-9._/%~-]+',url):yield url
def download(url):
 u=urllib.parse.urlsplit(url)
 host=u.hostname
 if host not in ("ipfs.filebase.io","gateway.pinata.cloud","ipfs.io","raw.githubusercontent.com","dreptalk.com","drep.sulkta.com") or not re.fullmatch('[a-z0-9.-]+',host) or u.username!=None or u.port not in (443,None) or '\\' in url:return
 for a in socket.getaddrinfo(host,443,socket.AF_INET,socket.SOCK_STREAM):
  ip=ipaddress.ip_address(a[4][0])
  if not ip.is_global or ip.is_multicast or ip.is_reserved:continue
  # Only pinned public IPv4 over HTTPS. No redirects, proxies, or curl config.
  safe='https://'+host+(u.path or '/')+('?'+u.query if u.query else '')
  result=subprocess.check_output(['curl','-q','-g','--noproxy','*','--proto','=https','--resolve',host+':443:'+str(ip),'--max-filesize','2097152','-fs','--connect-timeout','4','--max-time','10','-w','%{http_code}','--',safe],timeout=13)
  return result[:-3] if result[-3:]==b'200' else None
def job(item):
 h,url=item
 for link in links(url):
  try:
   b=download(link)
   if b and save(h,b):return 1
  except Exception:pass
 return 0
for f in root.iterdir():
 if re.fullmatch('[a-f0-9]{64}',f.name) and not (safe/f.name).exists() and f.stat().st_size<=2097152:project(f.name,f.read_bytes())
todo={}
env=dict(os.environ,PGPASSFILE=str(root.parent/'pgpass'),PGOPTIONS='-c statement_timeout=60000 -c default_transaction_read_only=on')
sql="select json_build_array(hash,url) from (select hash,url,ts,0 pr from civitas.actions union all select hash,url,ts,1 pr from civitas.votes) z where hash is not null and url is not null order by pr,ts desc"
for line in subprocess.check_output(['psql','-XAtw','-h','127.0.0.1','-U','civitas_ro','-d','mvg_mainnet','-c',sql],env=env,timeout=75).splitlines():
 h,url=json.loads(line)
 if isinstance(h,str) and isinstance(url,str) and re.fullmatch('[a-f0-9]{64}',h) and not (root/h).exists():todo[h]=url
if sum(x.stat().st_size for x in root.iterdir() if x.is_file())>536870912:raise SystemExit('cache limit')
print('pending',len(todo),flush=True)
if todo:
 proc=subprocess.Popen(['psql','-XAtw','-h','127.0.0.1','-U','civitas_ro','-d','mvg_mainnet','-c',"select h,encode(bytes,'hex') from civitas.anchor_content"],stdout=subprocess.PIPE,env=env)
 for line in proc.stdout:
  h,b=line.decode().strip().split('|')
  if b and h in todo and save(h,bytes.fromhex(b)):del todo[h]
 proc.wait()
print('after db',len(todo),flush=True)
stats=root/'retry.json'
retry=json.loads(stats.read_text()) if stats.exists() else {}
items=[x for x in todo.items() if retry.get(x[0],0)<time.time() and next(links(x[1]),None)][:100]
with cf.ThreadPoolExecutor(3) as pool:
 for (h,url),ok in zip(items,pool.map(job,items)):
  if not ok:retry[h]=time.time()+86400
tmp=root/'retry.tmp'
tmp.write_text(json.dumps({h:t for h,t in retry.items() if t>time.time()}))
tmp.replace(stats)
print('cached',sum(1 for x in root.iterdir() if len(x.name)==64),flush=True)
