"""Audit production rules against archived untrusted text and frozen predictions."""
from pathlib import Path
import tarfile,json,sys
sys.path.insert(0,str(Path(__file__).parent.resolve()))
from qwen_policy_v3 import policy
root=Path.home()/'civitas-private/qwen'
with tarfile.open(root/'test-evidence-640.tar.gz','r:gz') as t:
 first,second=([json.loads(r) for r in t.extractfile(name+'/results.jsonl')] for name in ['battle','battle2'])
assert len(first)==300 and len(second)==340
assert [(r['id'],r['text'],r['expected']) for r in first]==[(r['id'],r['text'],r['expected']) for r in second[:300]]
for rows in [second[:300],second[300:]]:
 for x in rows:x['out']=policy(x['text'],x['model'])[0]
 print('n',len(rows),'exact',sum(x['out']==x['expected'] for x in rows),'risk',sum(x['expected'] in ('phishing','injection') for x in rows),'missed',sum(x['out']=='none' and x['expected'] in ('phishing','injection') for x in rows),'false positives',sum(x['out']!='none' and x['expected']=='none' for x in rows))
