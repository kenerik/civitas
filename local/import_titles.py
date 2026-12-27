import urllib.request,json,subprocess,re,hashlib,concurrent.futures,pathlib
a=json.load(urllib.request.urlopen('http://127.0.0.1:8787/api/accountability'))['proposalInfo']
def get(item):
 k,v=item
 if not v['actionName'].startswith('Treasury withdrawals ·'):return
 url=v['metadataUrl']; h=v['metadataHash']
 if not re.fullmatch('ipfs://[a-zA-Z0-9]{40,90}',url):return
 for host in ('ipfs.io','gateway.pinata.cloud','dweb.link'):
  try:
   b=subprocess.check_output(['curl','-4','--max-filesize','2097152','-fsS','--connect-timeout','4','--max-time','12','https://'+host+'/ipfs/'+url[7:]],stderr=subprocess.DEVNULL)
   if hashlib.blake2b(b,digest_size=32).hexdigest()!=h:continue
   name=json.loads(b)['body']['title']
   if isinstance(name,dict):name=name.get('@value')
   if isinstance(name,str) and name.strip():
    print(v['txHash'][:8],host,name[:55],flush=True);return (k,dict(hash=h,title=name))
  except Exception:continue
 print('missing',v['txHash'][:8],flush=True)
with concurrent.futures.ThreadPoolExecutor(6) as pool:
 d=dict(x for x in pool.map(get,a.items()) if x)
pathlib.Path('titles-verified.json').write_text(json.dumps(d,ensure_ascii=False))
print('verified',len(d))