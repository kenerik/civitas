import json,urllib.request as u,urllib.error as e,sys
def get(path,status=200):
 try:r=u.urlopen('http://127.0.0.1:'+sys.argv[1]+path,timeout=12)
 except e.HTTPError as ex:r=ex
 assert r.status==status,(path,r.status)
 return json.load(r)
for net in ('mainnet','preview'):
 d=get('/api/ledger?network='+net)
 assert d['network']==net and not d.get('error')
 print(net,d['node']['epoch'],d['node']['syncProgress'],d['active'],len(d['proposals']),d['proposals'][0]['drep'])
for x in ['/api/local','/api/accountability','/audit.csv','/api/events']:get(x+'?network=preview',409)
get('/api/ledger?network=unknown',400)
get('/api/ledger?network=mainnet&network=preview',400)
m=get('/api/local');assert not m['error'] and 0<m['top10']<=100
d=get('/api/accountability')
assert sum(len(a['votes']) for k in ('dreps','spos','committeeMembers') for a in d[k])==m['ballots']
print('OK',m['top10'],m['ballots'])