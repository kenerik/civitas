import os,time,json,subprocess,re,shutil
from pathlib import Path
H=Path.home()
R=H/'civitas-private/qwen/battle2'
R.mkdir(exist_ok=True,mode=0o700)
nodes={'leios':('leios-testnet/staging-w51a/bin/cardano-cli','leios-testnet/runtime-w49a/node.socket','--testnet-magic 164'),'mainnet':('/usr/local/bin/cardano-cli','cardano-source/socket/node.socket','--mainnet'),'preview':('preview/node/bin/cardano-cli','preview/node.socket','--testnet-magic 2')}
def tip(v):
 cli,sock,net=v
 try:
  x=json.loads(subprocess.check_output([H/cli,'latest','query','tip',*net.split(),'--socket-path',H/sock],timeout=6,stderr=subprocess.DEVNULL))
  return [x['block'],float(x['syncProgress'])]
 except Exception:return [None,None]
def sample():
 a=list(map(int,Path('/proc/stat').read_text().splitlines()[0].split()[1:9]))
 d={'t':time.time(),'phase':(R/'phase').read_text().strip() if (R/'phase').exists() else 'before','cpu':[sum(a),a[3],a[4]],'free':shutil.disk_usage('/').free,'avail':int(re.search('MemAvailable: +([0-9]+)',Path('/proc/meminfo').read_text())[1]),'nodes':{}}
 for pid in subprocess.check_output(['pgrep','-x','cardano-node']).decode().split():
  p=Path('/proc')/pid
  try:
   cmd=(p/'cmdline').read_text()
   n=next(n for n,v in nodes.items() if v[1] in cmd)
   st=(p/'stat').read_text().split()
   io=dict(x.split(': ') for x in (p/'io').read_text().splitlines())
   d['nodes'][n]=[int(pid),(int(st[13])+int(st[14]))/os.sysconf('SC_CLK_TCK'),int(st[23])*os.sysconf('SC_PAGE_SIZE'),int(io['read_bytes']),int(io['write_bytes'])]
  except Exception:continue
 return d
if __name__=='__main__':
 start=time.time()
 for i in range(2200):
  a=sample()
  if i%6==0 or a['phase']=='done':a['tips']={k:tip(v) for k,v in nodes.items()}
  with (R/'samples.jsonl').open('a') as f:print(json.dumps(a),file=f)
  if a['phase']=='done':break
  time.sleep(5)
