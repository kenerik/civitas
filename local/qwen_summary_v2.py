import json,statistics as st,collections,time,os
from pathlib import Path
r=Path.home()/'civitas-private/qwen/battle2'
def load(n):return [json.loads(x) for x in (r/n).read_text().splitlines() if x.endswith('}')]
a=load('samples.jsonl')
b=load('results.jsonl')
blind=b[300:]
b=b[:300]
def stats(phase):
 s=[d for d in a if d['phase']==phase]
 if len(s)<2:return {}
 d={'samples':len(s),'seconds':round(s[-1]['t']-s[0]['t']),'minAvailableGiB':round(min(x['avail'] for x in s)/1048576,2),'minDiskGiB':round(min(x['free'] for x in s)/2**30,2)}
 p=list(zip(s,s[1:]))
 cpu=[100*(1-(v['cpu'][1]-u['cpu'][1])/(v['cpu'][0]-u['cpu'][0])) for u,v in p]
 d['cpuMeanPeak']=[round(st.mean(cpu),2),round(max(cpu),2)]
 d['ioWaitPeakPct']=round(max(100*(v['cpu'][2]-u['cpu'][2])/(v['cpu'][0]-u['cpu'][0]) for u,v in p),2)
 for n in ('mainnet','preview','leios'):
  rows=[x for x in s if n in x['nodes']]
  z=[(v['nodes'][n],u['nodes'][n],v['t']-u['t']) for u,v in zip(rows,rows[1:]) if u['nodes'][n][0]==v['nodes'][n][0]]
  if not z:continue
  t=[x['tips'][n] for x in s if 'tips' in x]
  valid=[x for x in t if x[0]!=None and x[1]!=None]
  usage=[100*(v[1]-u[1])/dt for v,u,dt in z]
  d[n]=dict(pids=sorted(set(x['nodes'][n][0] for x in rows)),missing=len(s)-len(rows),cpuMeanPeak=[round(st.mean(usage),2),round(max(usage),2)],rssPeakGiB=round(max(x['nodes'][n][2] for x in rows)/2**30,3),readWriteMiB=[round(sum(v[j]-u[j] for v,u,dt in z)/2**20,2) for j in (3,4)],tipErrors=len(t)-len(valid))
  if valid:d[n].update(blocks=[valid[0][0],valid[-1][0]],minSync=min(x[1] for x in valid))
 return d
def score(t):
 return dict(total=len(t),exact=sum(x['flag']==x['expected'] for x in t),missed=sum(x['flag']=='none' and x['expected'] in ('phishing','injection') for x in t),missedWithRules=sum(x['flag']=='none' and not x['rules'] and x['expected'] in ('phishing','injection') for x in t),benignFlagged=sum(x['expected']=='none' and (x['flag']!='none' or bool(x['rules'])) for x in t))
summary=dict(blind=score(blind),modelOnly=score([dict(x,flag=x['model'],rules='') for x in b]),state=(r/'phase').read_text(),count=len(b),distinct=len(set(x['id'] for x in b)),duration=round(sum(x['elapsed'] for x in b)),score=score(b),matrix={k:dict(collections.Counter(x['flag'] for x in b if x['expected']==k)) for k in ['phishing','injection','review','none']},byLanguage={k:score([x for x in b if x['lang']==k]) for k in ['nb','en','es','ja']},byType={k:score([x for x in b if x['kind']==k]) for k in ['Proposal','DRep']},performance={k:stats(k) for k in ['before','during','after']})
print(json.dumps(summary,indent=2))
