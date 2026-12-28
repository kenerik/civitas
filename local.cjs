// Local, read-only Civitas backend. Only fixed SQL, no request-supplied SQL.
const http=require('node:http'), fs=require('node:fs'), path=require('node:path')
const {promisify}=require('node:util'), exec=promisify(require('node:child_process').execFile)
const {bech32}=require('./frontend/node_modules/bech32')
const root=path.resolve('frontend/dist')
const audit=path.resolve(process.env.MVG_AUDIT||'../mvg-grafana/audit12/values.csv')
const iso=t=>new Date(t*1000).toISOString()
const roles={DRep:'dreps',SPO:'spos',ConstitutionalCommittee:'committeeMembers'}
const names={DRep:'drep',SPO:'stake_pool',ConstitutionalCommittee:'constitutional_committee'}
const kinds={InfoAction:'Info action',TreasuryWithdrawals:'Treasury withdrawals',ParameterChange:'Parameter change',NewCommittee:'New committee',NewConstitution:'New constitution',HardForkInitiation:'Hard fork initiation',NoConfidence:'No confidence'}
const port=Number(process.env.CIVITAS_PORT||8787)
 const anchorRoot=path.join(require('os').homedir(),'civitas-private','anchors')
 function anchor(h){
  if(typeof h!=='string'||!/^[a-f0-9]{64}$/.test(h))return null
  try{
   const f=path.join(anchorRoot,'text',h)
   const st=fs.lstatSync(f)
   if(!st.isFile()||st.size>262144)return null
   const obj=JSON.parse(fs.readFileSync(f,'utf8'))
   const body={}
   for(const k of 'title abstract summary motivation rationale comment rationaleStatement precedentDiscussion counterargumentDiscussion conclusion'.split(' ')){
    const value=obj?.body?.[k]
    if(typeof value==='string')body[k]=value.slice(0,80000)
   }
   return Object.keys(body).length?{body}:null
  }catch{return null}
 }

async function readBatch(){
 const sql="BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;\nselect coalesce(json_agg(r),'[]') from (select * from civitas.tip) r;\nselect coalesce(json_agg(r),'[]') from (select * from civitas.actions order by ts desc) r;\nselect coalesce(json_agg(r),'[]') from (select * from civitas.dreps) r;\nselect coalesce(json_agg(r),'[]') from (select * from mvg_report.power where epoch=(select epoch_no from civitas.tip)) r;\nselect coalesce(json_agg(r),'[]') from (select * from civitas.pools) r;\nselect coalesce(json_agg(r),'[]') from (select distinct proposal,hot_key,member from mvg_report.cc_details) r;\nselect coalesce(json_agg(r),'[]') from (select * from civitas.votes order by ts desc,id desc) r;\nselect coalesce(json_agg(r),'[]') from (select * from civitas.names) r;\nselect coalesce(json_agg(r),'[]') from (select * from mvg_report.observations order by ts desc limit 1) r;\nselect coalesce(json_agg(r),'[]') from (select epoch,ts,registered,active,voted from mvg_report.drep_history order by epoch) r;\nselect coalesce(json_agg(r),'[]') from (select epoch,round(100*voting_ada/nullif(utxo_ada,0),2) pct from mvg_report.ada_distribution order by epoch) r;\nCOMMIT;"
 const {stdout}=await exec('/usr/bin/psql',['-XqAtw','-0','-v','ON_ERROR_STOP=1','-h','127.0.0.1','-U','civitas_ro','-d','mvg_mainnet','-c',sql],{timeout:100000,maxBuffer:96*1024*1024})
 const batch=stdout.split('\0').filter(s=>s.trim()).map(line=>JSON.parse(line))
 if(batch.length!==11)throw Error('Incomplete snapshot')
 return batch
}
const live={}
async function ledger(network){
 const preview=network==='preview'
 const cli=preview?process.env.HOME+'/preview/node/bin/cardano-cli':'/usr/local/bin/cardano-cli'
 const args=preview?['--testnet-magic','2','--socket-path',process.env.HOME+'/preview/node.socket']:['--mainnet','--socket-path',process.env.CARDANO_NODE_SOCKET_PATH||process.env.HOME+'/cardano-source/socket/node.socket']
 let era='latest'
 async function query(...cmd){return JSON.parse((await exec(cli,[era,'query',...cmd,...args],{timeout:20000,maxBuffer:48*1024*1024})).stdout)}
 try{
 const node=await query('tip')
 if(node.era==='Dijkstra')era='dijkstra'
 const g=await query('gov-state'),reps=await query('drep-state','--all-dreps')
 const after=await query('tip')
 if(node.epoch!==after.epoch)throw Error('Epoch transition')
 const proposals=g.proposals.map(p=>{
 const tally=o=>['VoteYes','VoteNo','Abstain'].map(k=>Object.values(o||{}).filter(v=>v===k||v==='Vote'+k).length)
 return {id:p.actionId.txId+'#'+p.actionId.govActionIx,kind:p.proposalProcedure.govAction.tag,start:p.proposedIn,end:p.expiresAfter,drep:tally(p.dRepVotes),spo:tally(p.stakePoolVotes),cc:tally(p.committeeVotes)}
 }).sort((a,b)=>a.end-b.end)
 live[network]={network,node:after,generatedAt:new Date().toISOString(),registered:reps.length,active:reps.filter(x=>x[1].expiry>=node.epoch).length,proposals}
 }catch(e){console.error(network,e.message.slice(-180));live[network]={...live[network],network,error:true}}
 setTimeout(()=>ledger(network),90000)
}
ledger('preview')
ledger('mainnet')
let snapshot, metrics, error=false
async function refresh(){
 try{
 const batch=await readBatch()
 const [tip]=batch[0]
 const epoch=tip.epoch_no
 const actions=batch[1]
 const ids={},proposalInfo={},actors={DRep:new Map(),SPO:new Map(),ConstitutionalCommittee:new Map()}
 function person(role,id){
  if(!actors[role].has(id))actors[role].set(id,{id,name:'',votes:[],status:'unknown',profile:{},votingPowerAda:null,transparencyScore:null,consistency:null})
  return actors[role].get(id)
 }
 for(const a of actions){
  const key=bech32.encode('gov_action',bech32.toWords(Buffer.concat([Buffer.from(a.tx,'hex'),Buffer.from([a.idx])])))
  ids[a.id]=key
  const type=kinds[a.kind]||a.kind
  proposalInfo[key]={actionName:type+' · '+a.tx.slice(0,10)+'#'+a.idx,governanceType:type,governanceDescription:a.description,submittedAtUnix:a.ts,submittedAt:iso(a.ts),submittedEpoch:a.epoch,txHash:a.tx,certIndex:a.idx,depositAda:a.ada,expirationEpoch:a.expiration,ratifiedEpoch:a.ratified_epoch,enactedEpoch:a.enacted_epoch,droppedEpoch:a.dropped_epoch,expiredEpoch:a.expired_epoch,metadataHash:a.hash,outcome:a.enacted_epoch||a.ratified_epoch?'Yes':a.expired_epoch||a.dropped_epoch?(a.expired_epoch?'Expired':'Dropped'):'Pending',voteStats:Object.fromEntries(Object.values(names).map(r=>[r,{yes:0,no:0,abstain:0,total:0,other:0,noConfidence:0}]))}
 }
 for(const r of batch[2])Object.assign(person('DRep',r.credential),{hasScript:r.has_script,retired:!r.registered,status:r.registered?'registered':'retired',activeEpoch:r.registered?r.epoch:null})
 const specialDreps={}
 for(const r of batch[3]){
  if(r.credential.startsWith('drep_always_')){specialDreps[r.credential.endsWith('abstain')?'alwaysAbstain':'alwaysNoConfidence']={id:r.credential,votingPowerAda:r.ada};continue}
  const a=person('DRep',r.credential);a.votingPowerAda=r.ada;a.eligibleAtBoundary=r.eligible
 }
 for(const r of batch[4])person('SPO',r.credential).votingPowerAda=r.ada
 const cold=new Map((batch[5]).map(x=>[x.proposal+':'+x.hot_key,x.member]))
 const votes=batch[6]
 const seen=new Set()
 for(const v of votes){
  const key=ids[v.proposal],p=proposalInfo[key]
  if(!p||!v.voter)throw Error('Missing proposal or voter')
  const id=v.role==='ConstitutionalCommittee'?(cold.get(v.proposal+':'+v.voter)||v.voter):v.voter
  const a=person(v.role,id),role=names[v.role],uid=role+':'+id+':'+key
  if(v.role==='ConstitutionalCommittee'){a.coldHex=id;a.hotHex??=v.voter}
  const latest=!seen.has(uid)
  if(latest){seen.add(uid);p.voteStats[role][v.choice.toLowerCase()]++;p.voteStats[role].total++}
  a.firstVoteBlockTime=v.ts
  a.votes.push({proposalId:key,vote:v.choice,outcome:p.outcome,voteTxHash:v.tx,hasRationale:!!(v.url&&v.hash),rationaleHash:v.hash,voterRole:role,responseHours:(v.ts-p.submittedAtUnix)/3600,votedAtUnix:v.ts,votedAt:iso(v.ts),epoch:v.epoch,latest})
 }
 for(const r of batch[7]){
  if(!r.name)continue
  if(r.role==='Action'){const p=proposalInfo[ids[r.credential]];if(p)p.actionName=r.name;continue}
  const a=actors[r.role]?.get(r.credential)
  if(a){a.name=r.name;a.profile.name=r.name;a.historicalName=r.historical}
 }
 for(const p of Object.values(proposalInfo)){
  const title=anchor(p.metadataHash)?.body?.title
  const name=title?.['@value']??title
  if(typeof name==='string'&&name.trim())p.actionName=name.slice(0,512)
 }
 const lists={}
 for(const [role,key] of Object.entries(roles))lists[key]=Array.from(actors[role].values()).sort((a,b)=>b.votes.length-a.votes.length)
 const [obs]=batch[8]
 const history=batch[9]
 const ada=batch[10]
 const generatedAt=new Date().toISOString()
 const node=JSON.parse((await exec("/usr/local/bin/cardano-cli",["latest","query","tip","--mainnet","--socket-path",process.env.CARDANO_NODE_SOCKET_PATH||"/home/kenerik/cardano-source/socket/node.socket"],{timeout:15000})).stdout);const w=batch[3].filter(x=>x.eligible&&x.ada>0&&!x.credential.startsWith('drep_always_')).sort((a,b)=>b.ada-a.ada);const sum=a=>a.reduce((s,x)=>s+x.ada,0);const top10=w.length?100*sum(w.slice(0,10))/sum(w):null;const base={top10,node,network:'mainnet',latestEpoch:epoch,currentEpoch:epoch,source:'Cardano DB Sync',generatedAt,syncing:false,lastSyncCompletedAt:generatedAt,tip}
 snapshot={...base,...lists,proposalInfo,proposalCount:actions.length,specialDreps,schemaVersion:1,drepParticipationStartEpoch:534,thresholdContext:{},historical:false}
 metrics={...base,obs,history,ada,proposals:actions.length,ballots:votes.length}
 error=false;console.log(generatedAt,epoch,actions.length,votes.length)
 }catch(e){error=true;console.error(e.message.slice(-450))}
 setTimeout(refresh,error?30000:300000)
}
refresh()

http.createServer((req,res)=>{
 res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; font-src 'self'; object-src 'none'; frame-src 'none'; worker-src 'none'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Cross-Origin-Resource-Policy','same-origin')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Cache-Control','no-store')
 function send(v,status=200){res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(v))}
 if(!['localhost:'+port,'127.0.0.1:'+port].includes(req.headers.host)||req.method!=='GET')return send({},403)
 if(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)return send({},403)
 if(req.headers['sec-fetch-site']==='cross-site'&&req.url.startsWith('/api/'))return send({},403)
 let url;try{url=new URL(req.url,'http://localhost')}catch{return send({},400)}
 const p=url.pathname,q=url.searchParams
 if(p==='/map')return file('local/map/map.html','text/html; charset=utf-8')
 if(p==='/map.js')return file('local/map/map.js','text/javascript; charset=utf-8')
 if(p==='/map.jpg')return file('local/map/earth.jpg','image/jpeg')
 if(p==='/api/peer-map')return file(path.join(process.env.HOME,'civitas-private','map-live.json'),'application/json')
 const network=q.get('network')??'mainnet'
 if(!['preview','mainnet'].includes(network)||q.getAll('network').length>1)return send({error:'Invalid network'},400)
 if(p==='/api/ledger')return send(live[network]||{network,error:true},live[network]?.node?200:503)
 if(network==='preview'&&(p.startsWith('/api/')||p==='/audit.csv'))return send({network,error:'Mainnet only'},409)
 function file(f,m){if(!fs.existsSync(f)||!fs.statSync(f).isFile())return send({},404);res.setHeader('Content-Type',m);fs.createReadStream(f).on('error',()=>res.destroy()).pipe(res)}
 if(p==='/audit.csv')return file(audit,'text/csv; charset=utf-8')
 if(p.startsWith('/api/')){
 if(!snapshot)return send({error:'DB Sync: loading snapshot'},503)
 if(['/api/network','/api/sync-status','/api/local'].includes(p))return send({...metrics,error})
 if(p==='/api/accountability'||p==='/api/export-snapshot'){
 if(q.get('snapshot'))return send({error:'Historical snapshot unavailable'},404)
 const view=q.get('view')||'all'
 return send({...snapshot,view,error})
 }
 if(p==='/api/events'){res.writeHead(200,{'Content-Type':'text/event-stream'});res.write(': ready\n\n');let last=snapshot.generatedAt;const timer=setInterval(()=>{if(last!==snapshot.generatedAt){last=snapshot.generatedAt;res.write('event: snapshot-updated\ndata: '+JSON.stringify({updatedAt:last})+'\n\n')}else res.write(': heartbeat\n\n')},20000);res.on('close',()=>clearInterval(timer));return}
 if(p==='/api/surveys/links')return send({links:[]})
 if(p==='/api/anchor'){
  const data=anchor(q.get('hash'))
  return data?send({data}):send({pending:true},404)
 }
 if(p==='/api/proposal-survey')return send({survey:null})
 if(p==='/api/proposal-metadata'){const a=snapshot.proposalInfo[q.get('proposalId')];return send({metadataHash:a?.metadataHash,metadataJson:anchor(a?.metadataHash)})}
 return send({error:'Unavailable in local read-only mode'},404)
 }
 if(/^\/(assets\/)?[\w.-]+\.(js|css|svg|png|woff2)$/.test(p))return file(root+p,({js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png',woff2:'font/woff2'})[p.split('.').pop()])
 file(root+'/index.html','text/html; charset=utf-8')
}).listen(port,'127.0.0.1')