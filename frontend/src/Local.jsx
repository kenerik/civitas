import {Proposal,Reader} from './Documents'
import {FilterGuide,LangNote} from './Guide'
import {t as tr,locale,display,Language} from './language'
import Audit from './Compare'
import treasury from './treasury.json'
import {Suspense,useEffect,useState} from 'react'
import {NavLink,useParams,Routes,Route} from 'react-router-dom'
import {WalletContext} from './context/WalletContext'
import {ResponsiveContainer,LineChart,Line,XAxis,YAxis,Tooltip,CartesianGrid} from 'recharts'
import './local.css'
const sections={dreps:['dreps','DReps'],spos:['spos',tr("Stake pools")],committee:['committeeMembers',tr("CC-medlemmer")],actions:['proposalInfo',tr("Forslag")]}
const fmt=n=>n==null?'–':n.toLocaleString(locale,{maximumFractionDigits:0})
const short=s=>s.length>36?s.slice(0,16)+'…'+s.slice(-12):s
let cached
function Explorer({kind}){
 const {id}=useParams(),[d,set]=useState(cached),[err,fail]=useState(false)
 const [group,selectGroup]=useState('dreps'),[q,search]=useState(''),[limit,more]=useState(40),[mode,filter]=useState(tr("Alle"))
 useEffect(()=>{let mounted=true
 async function load(){try{
 const meta=await fetch('/api/local').then(r=>r.json())
 if(!cached||cached.generatedAt!==meta.generatedAt){
 const r=await fetch('/api/accountability')
 if(!r.ok)throw Error()
 cached=await r.json()
 for(const p of Object.values(cached.proposalInfo)){
  const meta=treasury[p.txHash+'#'+p.certIndex]
  if(meta&&meta.hash===p.metadataHash)p.actionName=meta.title
 }
 }
 if(mounted){set(cached);fail(meta.error)}
 }catch{if(mounted)fail(true)}}
 load();const timer=setInterval(load,60000);return()=>{mounted=false;clearInterval(timer)}},[])
 if(!d)return <section className="kl">{err?tr("Ingen data ennå. Prøver igjen automatisk."):tr("Henter stemmer fra DB Sync …")}</section>
 const [field,title]=sections[kind],actions=kind==='actions',proposals=d.proposalInfo
 const status=p=>p.enactedEpoch?tr("Iverksatt"):p.ratifiedEpoch?tr("Vedtatt"):p.expiredEpoch?tr("Utløpt"):p.droppedEpoch?tr("Fjernet"):tr("Åpent")
 const rows=actions?Object.entries(proposals).map(([id,p])=>({...p,id})):d[field]
 const selected=id&&rows.find(x=>x.id===id)
 if(id&&!selected)return <section className="kl">{tr("Fant ingen match. ")}<NavLink to={'/'+kind}>{tr("Tilbake til ")}{title}</NavLink></section>
 const votes=selected?(actions?[group].flatMap(k=>d[sections[k][0]].flatMap(a=>a.votes.filter(v=>v.proposalId===id).map(v=>({...v,actor:a.id,actorName:a.name,k})))):selected.votes).slice().sort((a,b)=>b.votedAtUnix-a.votedAtUnix):[]
 const data=(selected?votes:rows).filter(v=>{
 const type=selected?v.vote:actions?status(v):v.status
 if(mode!==tr("Alle")&&mode!==type)return false
 return [v.name,v.actorName,v.id,v.txHash,v.actionName,v.actor,v.proposalId,proposals[v.proposalId]?.actionName,v.voteTxHash,v.epoch,v.submittedEpoch,v.k].join(' ').toLowerCase().includes(q.trim().toLowerCase())})
 const opts=selected?['Yes','No','Abstain']:actions?[...new Set(rows.map(status))]:kind==='dreps'?['registered','retired']:[]
 const head=selected?[tr("Epoke"),actions?tr("Velger"):tr("Forslag"),tr("Stemme"),tr("Begrunnelse"),tr("Transaksjon")]:actions?[tr("Epoke"),tr("Forslag"),tr("Status"),tr("Ja"),tr("Nei"),tr("Avstår")]:['ID',tr("Stemmehandlinger"),tr("Unike forslag"),tr("Med anker"),kind==='committee'?tr("Siste stemme"):tr("ADA ved epokestart")]
 return <section className="kl"><small>{tr("MAINNET　/　EPOKE ")}{d.latestEpoch}　·　{new Date(d.generatedAt).toLocaleString(locale)}{err?tr(" · SISTE OPPDATERING FEILET"):''}</small>
 <h1>{selected?<NavLink to={'/'+kind}>← {title}</NavLink>:title}</h1>
 {actions&&<div className="tools"><b>{tr("Vis stemmer fra")}</b>{[['dreps','DReps'],['spos','SPO'],['committee','CC']].map(([key,l])=><button key={key} aria-pressed={group===key} onClick={()=>{selectGroup(key);filter(tr("Alle"));search('')}}>{l}</button>)}</div>}
 {selected?<><h2 style={{overflowWrap:'anywhere'}}>{selected.actionName||selected.name||selected.id}</h2>
 {!actions&&<p style={{overflowWrap:"anywhere"}}>{id} {selected.historicalName?tr(" · Tidligere registrert navn"):""}</p>}{actions&&<Proposal p={selected} status={status(selected)} group={group}/>}
 <div className="kgrid">{['Yes','No','Abstain'].map((m,i)=><div key={m}>{[tr("Ja"),tr("Nei"),tr("Avstår")][i]}{tr(" · siste stemme")}<strong>{votes.filter(v=>v.latest&&v.vote===m).length}</strong></div>)}</div><p>{tr("Stemmehandlinger for valgt gruppe vises nedenfor. Tidligere stemmer på samme forslag er merket.")}</p></>:<p>{actions?tr("Siste stemme per velger i valgt gruppe, uten vekting."):tr("Historisk oversikt inkludert tidligere medlemmer. Velg en ID for å se stemmene.")}</p>}
 <div className="tools"><input aria-label={tr("Søk i listen")} type="search" value={q} placeholder={tr("Søk på navn, ID eller epoke")} onChange={e=>{search(e.target.value);more(40)}}/>{opts.length>0&&<select aria-label={selected?tr("Stemme"):tr("Status")} value={mode} onChange={e=>filter(e.target.value)}>{[tr("Alle"),...opts].map(o=><option key={o} value={o}>{display(o)}</option>)}</select>}<b>{fmt(data.length)}{tr(" treff")}</b></div>
 {opts.length>0&&<FilterGuide type={selected?'vote':actions?'status':'drep'} value={mode}/>}
 <div className="pane"><table><thead><tr>{head.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{data.slice(0,limit).map(v=>{
 const tally=k=>v.voteStats[{dreps:'drep',spos:'stake_pool',committee:'constitutional_committee'}[group]][k]
 if(selected)return <tr key={v.voteTxHash+v.actor+v.proposalId}><td>{v.epoch}</td><td><NavLink to={actions?'/'+v.k+'/'+v.actor:'/actions/'+v.proposalId}>{actions?({dreps:'DRep',spos:'SPO',committee:'CC'})[v.k]+' · '+(v.actorName||short(v.actor)):proposals[v.proposalId]?.actionName}</NavLink></td><td>{display(v.vote)}{!v.latest?tr(" (tidligere)"):''}</td><td>{v.hasRationale?<Reader v={v} title={actions?(v.actorName||short(v.actor)):(proposals[v.proposalId]?.actionName||v.proposalId)}/>:'–'}</td><td><details><summary>{v.voteTxHash.slice(0,10)}…</summary>{v.voteTxHash}</details></td></tr>
 return <tr key={v.id}>{actions?<><td>{v.submittedEpoch}</td><td><NavLink style={{whiteSpace:'pre-wrap'}} to={'/actions/'+v.id}>{v.actionName}</NavLink></td><td>{status(v)}</td><td>{tally('yes')}</td><td>{tally('no')}</td><td>{tally('abstain')}</td></>:<><td><NavLink to={'/'+kind+'/'+v.id}>{v.name&&<><strong>{v.name}{v.historicalName?tr(" (tidligere)"):""}</strong><br/></>}{short(v.id)}</NavLink>{kind==='dreps'&&<div>{v.retired?tr("Avregistrert"):v.status==='registered'?tr("Registrert"):tr("Ukjent")}{v.hasScript?tr(" · Script"):''}</div>}</td><td>{v.votes.length}</td><td>{v.votes.filter(x=>x.latest).length}</td><td>{v.votes.filter(x=>x.hasRationale).length}</td><td>{kind==='committee'?v.votes[0]?.epoch:fmt(v.votingPowerAda)}</td></>}</tr>
 })}</tbody></table>{data.length>limit&&<button onClick={()=>more(limit+80)}>{tr("Vis flere")}</button>}</div></section>
}
function Current({kind}){const {id}=useParams();return <Explorer key={kind+id} kind={kind}/>}
const links={'/':tr("Oversikt"),'/node':tr("Nodestatus"),'/actions':tr("Forslag"),'/dreps':'DReps','/spos':'SPO','/committee':'CC','/beyond':'Beyond MVG'}
function Ledger({network}){
 const [d,set]=useState(null),[error,fail]=useState(false),[filter,pick]=useState('')
 const preview=network==='preview'
 useEffect(()=>{
  let alive=true
  async function load(){try{
   const r=await fetch('/api/ledger?network='+network)
   const result=await r.json()
   if(!r.ok||result.network!==network||!result.node)throw Error()
   if(alive){set(result);fail(!!result.error)}
  }catch{if(alive)fail(true)}}
  load();const timer=setInterval(load,30000)
  return()=>{alive=false;clearInterval(timer)}
 },[network])
 if(!d)return <section className="kl">{error?tr("Ingen kontakt med ")+network+tr(". Nytt forsøk om 30 sekunder."):tr("Leser noden …")}</section>
 const n=d.node,pct=100*n.slotInEpoch/(n.slotInEpoch+n.slotsToEpochEnd)
 const list=d.proposals.filter(p=>!filter||p.kind===filter)
 const stale=error||Date.now()-Date.parse(d.generatedAt)>210000
 return <section className={'kl ledger '+(preview?'testnet':'')}>
 <small>{preview?tr("PREVIEW　/　TESTNET · MAGIC 2"):tr("MAINNET　/　LEDGER")}　 ·　{new Date(d.generatedAt).toLocaleString(locale)}</small>
 <h1>{preview?'Preview':tr("Nodestatus")}</h1>
 {preview&&<p>{tr("Testnett fra lokal Cardano-node. Historikk, metadata og Beyond MVG krever egne datakilder og vises bare på Mainnet.")}</p>}
 {stale&&<strong role="alert">{tr("Oppdatering feilet eller data er eldre enn 3,5 minutter.")}</strong>}
 <div className="pane"><div className="tools"><h2>{tr("Epoke ")}{n.epoch}</h2><b>{pct.toLocaleString(locale,{minimumFractionDigits:1,maximumFractionDigits:1})}{tr(" % fullført")}</b><span>{fmt(n.slotsToEpochEnd)}{tr(" slots igjen")}</span></div>
 <div className="track"><div style={{width:pct+'%'}}/></div></div>
 <div className="kgrid">{[[tr("Blokk"),fmt(n.block)],[tr("Synkronisering"),Number(n.syncProgress).toLocaleString(locale,{minimumFractionDigits:2})+' %'],[tr("Registrerte DReps"),fmt(d.registered)],[tr("Protokollaktive"),fmt(d.active)],[tr("Forslag i noden"),d.proposals.length],[tr("Utløper etter epoken"),d.proposals.filter(p=>p.end===n.epoch).length]].map(([l,v])=><div key={l}>{l}<strong>{v}</strong></div>)}</div>
 <div className="tools"><h2>{tr("Forslag i noden")}</h2><select aria-label={tr("Forslagstype")} value={filter} onChange={e=>pick(e.target.value)}><option value="">{tr("Alle typer")}</option>{[...new Set(d.proposals.map(p=>p.kind))].map(k=><option key={k} value={k}>{display(k)}</option>)}</select><span>{list.length}{tr(" treff")}</span></div>
 <FilterGuide type="kind" value={filter}/>
 <p>{tr("Hver kolonne viser ja / nei / avstår i nodens nåværende stemmekart. Tallene er uvektet. Utløp er siste epoke for forslaget.")}</p>
 <div className="pane"><table><thead><tr>{[tr("Type og transaksjon"),tr("Innlevert"),tr("Utløp"),'DReps','SPO','CC'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{list.map(p=><tr key={p.id}><td><details><summary>{(!preview&&treasury[p.id]?.title)||display(p.kind)} · {p.id.slice(0,8)}</summary>{p.id}</details></td><td>{p.start}</td><td style={{color:p.end===n.epoch?'var(--amber)':undefined}}>{p.end}</td>{['drep','spo','cc'].map(r=><td key={r}>{p[r].join(' / ')}</td>)}</tr>)}</tbody></table></div></section>
}
function Home(){
 const [d,set]=useState(),[err,fail]=useState(false),[range,choose]=useState(6),[start,from]=useState(''),[end,to]=useState('')
 useEffect(()=>{async function load(){try{const r=await fetch('/api/local');if(!r.ok)throw Error();set(await r.json());fail(false)}catch{fail(true)}}load();const id=setInterval(load,30000);return()=>clearInterval(id)},[])
 if(!d)return <section className="kl">{err?tr("Venter på DB Sync. Prøver igjen automatisk."):tr("Henter Mainnet …")}</section>
 const age=Math.floor((Date.now()-Date.parse(d.tip.time+'Z'))/60000)
 const o=d.obs, data=d.history.filter(r=>range?r.epoch>d.latestEpoch-range:r.epoch>=Number(start)&&r.epoch<=Number(end)).map(r=>({...r,ada:d.ada.find(a=>a.epoch===r.epoch)?.pct??null}))
 return <section className="kl"><small>{tr("KRYPTOLABS　/　CARDANO MAINNET　·　EPOKE ")}{d.latestEpoch}</small>
 <h1>{tr("Governance")}</h1><div className="tools"><NavLink to="/node">{tr("Se forslag og frister i noden →")}</NavLink><span style={{color:age>10?'var(--amber)':undefined}}>{tr("DB-blokk ved uttrekk · ")}{age}{tr(" min siden · ")}{d.node.block-d.tip.block_no}{tr(" blokker bak noden ved måling")}</span></div><p>{d.error||err?tr("⚠ Oppdatering feilet · "):''}{tr("Node ")}{d.node.block}　 /　 DB Sync {d.tip.block_no}{tr("　 ·　 Hentet ")}{new Date(d.generatedAt).toLocaleString(locale)}</p>
 <div className="kgrid">{[[tr("Registrerte DReps"),o?.registered],[tr("Protokollaktive"),o?.protocol_active],[tr("Stemte siste 20 epoker"),o?.voting_active],[tr("Aktive CC-medlemmer"),o?.cc_active],[tr("Forslag totalt"),d.proposals],[tr("Stemmer totalt"),d.ballots]].map(([label,n])=><div key={label}>{label}<strong>{n?.toLocaleString(locale)??'–'}</strong></div>)}</div>
 <p>{tr("Medlemsstatus målt ")}{new Date(o?.ts).toLocaleString(locale)}{tr(" · Perioden under gjelder grafen.")}</p>
 <div className="concentration"><b>{tr("Topp 10 · ")}{d.top10==null?tr("Ukjent"):d.top10.toLocaleString(locale,{maximumFractionDigits:2})+' %'}</b><div className="track"><div style={{width:(d.top10||0)+'%'}}/></div><span>{tr("Andel av delegert ADA hos gyldige DReps ved epokestart. Faste valg er utelatt.")}</span></div>
 <div className="pane"><div className="tools"><h2>{tr("DRep-aktivitet")}</h2>{[[6,tr("6 epoker")],[18,tr("18 epoker")],[999,tr("Alle")],[0,tr("Egendefinert")]].map(([n,t])=><button key={n} aria-pressed={range===n} onClick={()=>{choose(n);from(d.latestEpoch-12);to(d.latestEpoch)}}>{t}</button>)}
 {!range&&<><input aria-label={tr("Fra epoke")} type="number" value={start} onChange={e=>from(e.target.value)}/><input aria-label={tr("Til epoke")} type="number" value={end} onChange={e=>to(e.target.value)}/></>}</div>
 <p style={{color:'#54e4bc'}}>{tr("● Oppfyller stemmekravet　")}<span style={{color:'#88bfff'}}>{tr("● Stemte i epoken")}</span>　<span style={{color:'#ffc766'}}>{tr("● Aktiv ADA (%)")}</span></p>
 {data.length?<ResponsiveContainer width="100%" height={290}><LineChart data={data}><CartesianGrid stroke="#274241" vertical={false}/><XAxis dataKey="epoch" stroke="#92aca9"/><YAxis stroke="#92aca9"/><YAxis yAxisId="ada" orientation="right" unit="%" stroke="#ffc766"/><Tooltip contentStyle={{background:'#102321',border:'none'}}/><Line dataKey="active" name={tr("Stemmekrav")} stroke="#54e4bc" strokeWidth={3}/><Line dataKey="voted" name={tr("Stemte")} stroke="#88bfff" strokeWidth={2}/><Line yAxisId="ada" dataKey="ada" name={tr("Aktiv ADA %")} stroke="#ffc766"/></LineChart></ResponsiveContainer>:<p>{tr("Ingen epoker i intervallet.")}</p>}</div>
 <p>{tr("Aktiv ADA inkluderer alltid mistillit. Pågående epoke er foreløpig. ")}<a href="/beyond">{tr("Kontroller mot Beyond MVG →")}</a></p></section>
}
export default function Local(){
 const preview=location.pathname==='/preview'
 const toggle=<div className="choices"><div className="switch" aria-label={tr("Nettverk")}><a aria-current={!preview?'page':undefined} href="/">Mainnet</a><a aria-current={preview?'page':undefined} href="/preview">Preview</a></div><Language/></div>
 if(preview)return <><nav className="kbar"><b>CIVITAS</b><strong>{tr("TESTNET")}</strong><a href="/map">{{'nb-NO':'Nodekart','en-GB':'Node map','es-ES':'Mapa de nodos','ja-JP':'ノードマップ'}[locale]}</a>{toggle}</nav><LangNote/><Ledger network="preview"/></>
 return <WalletContext.Provider value={{wallets:[],loggedIn:false}}><nav className="kbar"><b>CIVITAS</b>{Object.entries(links).map(([p,t])=><NavLink key={p} to={p}>{t}</NavLink>)}<a href="/map">{{'nb-NO':'Nodekart','en-GB':'Node map','es-ES':'Mapa de nodos','ja-JP':'ノードマップ'}[locale]}</a><a href="http://localhost:3000/d/mvg-mainnet-live/beyond-mvg-c2b7-mainnet">Grafana ↗</a>{toggle}</nav><LangNote/>
 <div className="klhint">{tr("MAINNET · Kun lesing · Navn fra lokal DB Sync der de finnes. Stemmetall er uvektet. Eksterne metadata og signering er utilgjengelige.")}</div>
 <Suspense fallback={<p>{tr("Henter …")}</p>}><Routes><Route path="/node" element={<Ledger network="mainnet"/>}/><Route path="/" element={<Home/>}/><Route path="/beyond" element={<Audit/>}/>{Object.keys(sections).map(k=><Route key={k} path={'/'+k+'/:id?'} element={<Current kind={k}/>}/>)}<Route path="*" element={<p>{tr("Ikke tilgjengelig i lokal modus.")}</p>}/></Routes></Suspense></WalletContext.Provider>
}