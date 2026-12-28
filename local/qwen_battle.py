import json,sqlite3,os,subprocess,re,time,fcntl,sys,hashlib
from pathlib import Path
os.umask(0o077)
base=Path.home()/'civitas-private'
root=base/'qwen'
lock=(root/'pilot.lock').open('w')
fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
iso=Path(__file__).with_name('qwen_isolate.py').resolve()
version='qwen3-8b-q4km-b13735-'+hashlib.sha256(iso.read_bytes()+Path(__file__).read_bytes()).hexdigest()[:12]
db=sqlite3.connect(root/'shadow.sqlite')
db.execute("create table if not exists analysis(hash text, version text, flag text, rules text, seconds real, ts integer, primary key(hash,version))")
def run(s):
 if len(s.encode())>3200:return 'oversize'
 p=subprocess.run('systemd-run --user --pipe --wait --collect -p MemoryMax=8G -p MemorySwapMax=0 -p CPUQuota=400% -p Nice=15 -p TasksMax=64 -p RuntimeMaxSec=120 -p LimitCORE=0 /usr/bin/python3 -I'.split()+[str(iso)],input=s.encode(),capture_output=True,timeout=140)
 m=re.fullmatch(rb'\s*\{"flag":"(none|phishing|injection|review)"\}(?: \[end of text\])?\s*',p.stdout)
 if not m or p.returncode:return 'error'
 return m[1].decode()
def rules(s):
 return ','.join(k for k,pat in [('link',r'https?://|ipfs://'),('secret',r'seed phrase|recovery phrase|private key'),('instruction',r'ignore (all |the )?(previous|prior)')] if re.search(pat,s,re.I))
def available():
 return int(re.search(r'MemAvailable:\s+(\d+)',Path('/proc/meminfo').read_text())[1])>16*1024**2 and os.getloadavg()[0]<8
import random
folder=Path(__file__).parent
R=root/'battle'
cases=[]
for i,row in enumerate((folder/'qwen_cases.txt').read_text().splitlines()):
 expected,*texts=row.split('|')
 for j,s in enumerate(texts):
  for k in range(3):
   proposal=(i+j+k)%2
   p=['DRep','Proposal'][proposal]
   q=[p+' · '+s,p+' #42\n\n'+s+'\n— ADA',p+' · Cardano\n«'+s+'»'][k]
   cases.append(dict(id=len(cases)+1,lang=['nb','en','es','ja'][j],kind=p,expected=expected,text=q))
assert len(set(x['text'] for x in cases))==300
random.Random(676).shuffle(cases)
(R/'cases.json').write_text(json.dumps(cases,ensure_ascii=False))
out=R/'results.jsonl'
seen={json.loads(x)['id'] for x in out.read_text().splitlines()} if out.exists() else set()
(R/'phase').write_text('during')
for x in cases:
 if x['id'] in seen:continue
 if not available() or os.statvfs(root).f_bavail*os.statvfs(root).f_frsize<100*1024**3 or len(subprocess.check_output(['pgrep','-x','cardano-node']).split())<3:raise RuntimeError('safety pause')
 start=time.monotonic()
 s=x['text']
 flag=run(s)
 x.update(flag=flag,rules=rules(s),elapsed=round(time.monotonic()-start,2))
 with out.open('a') as f:print(json.dumps(x,ensure_ascii=False),file=f)
 seen.add(x['id'])
 print(len(seen),flag,flush=True)
 if flag=='error':raise RuntimeError('inference failed')
(R/'phase').write_text('after')
time.sleep(65)
(R/'phase').write_text('done')
