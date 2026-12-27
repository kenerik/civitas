import {Guide} from './Guide'
import {t as tr,locale,display,category} from './language'
import {useEffect,useState} from 'react'
import {ComposedChart,Line,BarChart,Bar,ReferenceLine,ResponsiveContainer,XAxis,YAxis,Tooltip,CartesianGrid} from 'recharts'
import './compare.css'
const titles=[tr("Aktiv ADA"),tr("Unike delegerte adresser"),tr("Bytte av DRep"),'Gini','Nakamoto',tr("DRep-begrunnelser"),tr("Netto DReps"),tr("SPO-deltakelse"),tr("SPO-lojalitet"),tr("CC-responstid"),tr("CC-begrunnelser"),tr("CC-avhold")]
const ids=['1-1','1-2','1-3','2-1','2-2','2-3','2-4','3-1','3-2','4-1','4-2','4-3']
function parseAudit(s){
 let quoted=false,cell='',row=[],rows=[]
 for(let i=0;i<s.length;i++){
  const c=s[i]
  if(c==='"'){if(quoted&&s[i+1]==='"'){cell+='"';i++}else quoted=!quoted}
  else if(!quoted&&(c===';'||c==='\n')){row.push(cell);cell='';if(c==='\n'){if(row.length!==7)throw Error();rows.push(row);row=[]}}
  else if(c!=='\r')cell+=c
 }
 if(quoted||row.length||cell.length)throw Error()
 return rows.slice(1)
}

const fields=['active_voting_pct','total_unique_stake_addresses','churn_pct','gini_coefficient','nakamoto_coefficient','pct_votes_with_rationale','net_change','avg_overall_engagement_pct','sticky_stake_pct','median_first_response_days','pct_with_rationale','abstain_rate_pct']
const labels=[tr("Aktiv andel av ADA"),tr("Unike stake-adresser"),tr("Andel som byttet DRep"),tr("Gini-koeffisient"),tr("Nakamoto-koeffisient"),tr("Stemmer med begrunnelse"),tr("Nettoendring per periode"),tr("Gjennomsnittlig deltakelse"),tr("ADA hos samme pool"),tr("Median til første svar"),tr("Stemmer med begrunnelse"),tr("Andel som avstår")]
const groups=[tr("ADA-eiere"),'DReps',tr("Stake pools"),tr("Konstitusjonskomité")]
const nfmt=x=>x==null?'–':x.toLocaleString(locale,{maximumFractionDigits:4})
const num=x=>x===''?null:Number(x.replace(',','.'))
const saved=new URLSearchParams(location.search)
export default function Audit(){
 const [rows,set]=useState([]),[err,fail]=useState(false),[idx,pick]=useState(ids.includes(saved.get('metric'))?ids.indexOf(saved.get('metric')):7)
 useEffect(()=>{fetch('/audit.csv').then(r=>r.ok?r.text():Promise.reject()).then(t=>set(parseAudit(t.trim()+'\n'))).catch(()=>fail(true))},[])
 if(!rows.length)return <section className="kl">{err?tr("Kontrollfilen kunne ikke leses."):tr("Henter målingene …")}</section>
 const metrics=ids.map((k,i)=>{const a=rows.filter(r=>r[0].endsWith('3-'+k));return {k,i,a,bad:a.filter(r=>r[6]==='AVVIK').length}})
 const bad=metrics.reduce((s,m)=>s+m.bad,0),ok=rows.length-bad
 return <section className="kl audit"><div className="mhead"><div><small>{tr("MAINNET　 /　 HISTORISK KONTROLL　 /　 EPOKE 537–609")}</small><h1>Beyond MVG</h1></div><a href="/audit.csv" download>{tr("Last ned alle verdier ↓")}</a></div>
 <div className="mstats"><div><strong>{metrics.filter(m=>!m.bad).length} / 12</strong>{tr("målinger med fullt samsvar")}</div><div><strong>{nfmt(ok)}</strong>{tr("like verdier")}</div><div><strong className="warm">{nfmt(bad)}</strong>{tr("avvikende verdier")}</div><div><b>{nfmt(Math.round(ok*1000/rows.length)/10)}{tr(" % samsvar")}</b><div className="track"><div style={{width:ok*100/rows.length+'%'}}/></div>{nfmt(rows.length)}{tr(" verdier · begge SPO-versjoner")}</div></div>
 <div className="mlayout"><aside aria-label={tr("Alle målinger")}>{groups.map((g,j)=><div key={g}><h3>{g}</h3>{metrics.filter(m=>m.k.startsWith(String(j+1))).map(m=><button key={m.k} aria-pressed={idx===m.i} onClick={()=>pick(m.i)}><span>{titles[m.i]}</span><b className={m.bad?'warm':'mint'} aria-label={m.bad?m.bad+tr(" avvik"):tr("Fullt samsvar")}>{m.bad?nfmt(m.bad):'✓'}</b></button>)}</div>)}<p>{tr("✓ Fullt samsvar　")}<span className="warm">{tr("Tall = avvik")}</span></p></aside>
 <Compare key={idx} m={metrics[idx]}/></div></section>
}
function Compare({m:{i,k,a}}){
 const [field,change]=useState(fields[i]),[v2,version]=useState(true),[slice,group]=useState(({4:'51',8:'3',10:'Action',11:'Epoch'})[i]||''),[diff,toggle]=useState(false),[limit,more]=useState(40)
 const source=a.filter(r=>i!==7||r[0].startsWith(v2?'V2':'M3'))
 const cuts=({4:{51:'51 %',60:'60 %',67:'67 %',75:'75 %'},8:{3:tr("3 epoker"),6:tr("6 epoker"),12:tr("12 epoker")},10:{Action:tr("Forslagstype"),Member:tr("Medlem"),other:tr("Samlet og valg")},11:{Epoch:tr("Epoke"),Action:tr("Forslagstype"),Member:tr("Medlem"),other:tr("Samlet")}})[i]
 useEffect(()=>{
  if(saved.get('metric')!==k)return
  const second=saved.get('version')!=='V1'
  if(i===7)version(second)
  if(cuts&&Object.hasOwn(cuts,saved.get('group')))group(saved.get('group'))
  if(a.some(r=>r[2]===saved.get('field')&&(i!==7||r[0].startsWith(second?'V2':'M3'))))change(saved.get('field'))
 },[k])
 useEffect(()=>{
  const url=new URL(location.href)
  url.searchParams.set('metric',k)
  url.searchParams.set('field',field)
  if(cuts)url.searchParams.set('group',slice)
  else url.searchParams.delete('group')
  if(i===7)url.searchParams.set('version',v2?'V2':'V1')
  else url.searchParams.delete('version')
  history.replaceState(history.state,'',url)
 },[field,slice,v2,k])
 const pts=source.filter(r=>r[2]===field).filter(r=>{
  if(i===4)return r[1].split(' / ')[1]===slice
  if(i===8)return r[1].split(' / ')[4]===slice
  if(i>=10)return (r[1].includes(':')?r[1].split(':')[0]:'other')===slice
  return true
 }).map(r=>{
  const [key]=r[1].split(' / '),label=key.replace(/^(Action|Member|Epoch): /,'').replace(' -> ','–').replace(/^ALL_ACTIONS$|^OVERALL$|^ALL_VOTES$/,tr("Samlet"))
  return {label:label.length>24?label.slice(0,7)+'…'+label.slice(-4):display(label),full:category(r[1]),report:num(r[3]),db:num(r[4]),delta:num(r[5]),ok:r[6]==='OK'}
 })
 const trend=i<9||slice==='Epoch'
 if(trend)pts.sort((a,b)=>parseInt(a.label)-parseInt(b.label))
 const wrong=pts.filter(p=>!p.ok),peak=wrong.slice().sort((x,y)=>Math.abs(y.delta)-Math.abs(x.delta))[0]
 const unit=field.includes('pct')?' %':field.endsWith('_ada')?' ADA':field.endsWith('days')?tr(" dager"):''
 const du=unit===' %'?tr(" pp"):unit, signed=x=>(x>0?'+':'')+nfmt(x)+du
 const tick=x=>x.toLocaleString(locale,{notation:'compact',maximumFractionDigits:3})
 const tip=({active,payload})=>{const p=payload?.[0]?.payload;return active&&p?<div className="mtip">{p.full}<br/>{tr("Rapport　")}{nfmt(p.report)}{unit}<br/>DB Sync　{nfmt(p.db)}{unit}<br/>{tr("Differanse　")}{signed(p.delta)}</div>:null}
 const visible=diff?wrong:pts
 const axis=<XAxis dataKey="label" stroke="#92aca9" minTickGap={22} tick={{fontSize:11}}/>
 const colors=['#73adff','#54e4bc']
 return <div className="mchart"><small>3.{k.replace('-','.')}　 /　 {groups[Number(k[0])-1]}</small><h2>{field===fields[i]?labels[i]:tr(field)}</h2>
 <div className="tools">{i===7&&<select aria-label={tr("Versjon")} value={v2?'V2':'V1'} onChange={e=>{version(e.target.value==='V2');change(fields[i]);toggle(false)}}><option>V2</option><option>V1</option></select>}
 {cuts&&<select aria-label={tr("Utvalg")} value={slice} onChange={e=>{group(e.target.value);toggle(false)}}>{Object.entries(cuts).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>}
 <select aria-label={tr("Målefelt")} value={field} onChange={e=>{change(e.target.value);toggle(false)}}>{[...new Set(source.map(r=>r[2]))].map(f=><option key={f} value={f}>{f===fields[i]?labels[i]:tr(f)}</option>)}</select></div>
 <Guide i={i} k={k} field={field} slice={cuts?.[slice]||''} v2={v2}/>
 <div className="mlegend"><span>{tr("┄ Rapport")}</span><span className="mint">● DB Sync</span><b>{pts.length-wrong.length}{tr(" av ")}{pts.length}{tr(" like")}</b></div>
 {pts.length>0&&<ResponsiveContainer width="100%" height={265}><ComposedChart data={pts} margin={{top:12,right:18,bottom:4,left:8}}><CartesianGrid stroke="#284344" vertical={false}/>{axis}<YAxis width={72} tickFormatter={tick} stroke="#99b8b2" tick={{fontSize:11}} unit={unit===' %'?'%':''} domain={trend?['auto','auto']:[a=>Math.min(a,0),'auto']}/><Tooltip content={tip} cursor={{fill:'#ffffff09',stroke:'#507371'}}/>
 {['db','report'].map((key,j)=>trend?<Line isAnimationActive={false} key={key} dataKey={key} stroke={colors[1-j]} strokeDasharray={j?'6 5':undefined} strokeWidth={j?2:3} dot={pts.length<26?{r:j?2:4}:false}/>:<Bar isAnimationActive={false} key={key} dataKey={key} maxBarSize={38} fill={colors[1-j]} radius={[4,4,0,0]}/>)}</ComposedChart></ResponsiveContainer>}
 <p>{trend?tr("X-aksen viser rapporterte epoker eller intervaller."):tr("Sammenligning per kategori.")} {unit===' ADA'?tr("Verdier i ADA. "):''}{tr("Når tallene er like, overlapper kurvene i tidsserien.")}</p>
 {peak?<><div className="mnote"><strong>{tr("Største avvik · ")}{peak.label}　{signed(peak.delta)}</strong><br/>{tr("Rapport ")}{nfmt(peak.report)}{unit}　 /　 DB Sync {nfmt(peak.db)}{unit}</div>
 <h4>{tr("DB Sync minus rapporten ")}{unit===' %'?tr("· prosentpoeng (pp)"):''}</h4>
 <ResponsiveContainer width="100%" height={145}><BarChart data={pts} margin={{right:18,left:8}}>{axis}<YAxis width={72} tickFormatter={tick} stroke="#99b8b2" tick={{fontSize:11}}/><ReferenceLine y={0} stroke="#76958f"/><Tooltip content={tip} cursor={{fill:'#ffffff09'}}/><Bar dataKey="delta" maxBarSize={48} fill="#ffc766" isAnimationActive={false}/></BarChart></ResponsiveContainer></>:<div className="mnote mint">{tr("✓ Alle verdiene i dette utvalget samsvarer med rapportens presisjon.")}</div>}
 <div className="tools"><h4>{tr("Datagrunnlag · ")}{visible.length}</h4><label><input type="checkbox" checked={diff} onChange={()=>toggle(!diff)}/>{tr(" Kun avvik")}</label></div>
 <div className="mtable"><table><thead><tr>{[tr("Epoke / gruppe"),tr("Rapport"),'DB Sync',tr("Differanse")].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{visible.slice(0,limit).map(p=><tr key={p.full}><td>{p.full}</td><td>{nfmt(p.report)}{unit}</td><td>{nfmt(p.db)}{unit}</td><td className={p.ok?'mint':'warm'}>{signed(p.delta)}</td></tr>)}</tbody></table></div>
 {limit<visible.length&&<button onClick={()=>more(limit+60)}>{tr("Vis flere")}</button>}</div>
}