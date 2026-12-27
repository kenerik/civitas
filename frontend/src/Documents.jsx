import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {lang,locale,t,display} from './language'
import './documents.css'
const l=s=>s.split('|')[['nb','es','en','ja'].indexOf(lang)]
const rationale=l('Begrunnelse|Justificación|Rationale|投票理由')
const loading=l('Henter lokal kopi …|Buscando copia local…|Looking up local copy…|ローカルコピーを取得中…')
const absent=l('Ingen verifisert kopi ennå. Serveren prøver igjen.|Aún no hay copia verificada. Se volverá a intentar.|No verified copy yet. The server will retry.|検証済みのコピーはまだありません。再試行します。')
const verified=l('Lokal kopi · hash bekreftet|Copia local · hash verificado|Local copy · hash verified|ローカル保存済み · ハッシュ確認済み')
const mapping={
 abstract:l('Sammendrag|Resumen|Abstract|概要'),summary:l('Kortversjon|Resumen|Summary|要約'),
 motivation:l('Bakgrunn|Motivación|Motivation|背景'),rationale,comment:rationale,rationaleStatement:rationale,
 precedentDiscussion:l('Presedens|Precedentes|Precedents|前例'),counterargumentDiscussion:l('Motargumenter|Contraargumentos|Counterarguments|反論'),conclusion:l('Konklusjon|Conclusión|Conclusion|結論')
}
function text(x,depth=0){
 if(depth>3||!x)return ''
 if(typeof x==='string')return x.slice(0,80000).replace(/[\u202a-\u202e\u2066-\u2069\u200b\ufeff]/g,'').trim()
 if(typeof x!=='object')return ''
 if(x['@value'])return text(x['@value'],depth+1)
 return Object.entries(x).slice(0,30).filter(([k])=>!k.startsWith('@')).map(([,v])=>text(v,depth+1)).filter(Boolean).join('\n\n')
}
const memory=new Map()
function useDoc(hash,active){
 const [doc,set]=useState()
 useEffect(()=>{
  if(!active||!hash)return
  let alive=true
  if(!memory.has(hash))memory.set(hash,fetch('/api/anchor?hash='+encodeURIComponent(hash)).then(r=>r.ok?r.json():null).then(x=>x?.data||null).catch(()=>null))
  memory.get(hash).then(data=>{
   if(!data)memory.delete(hash)
   if(alive)set({hash,data})
  })
  return ()=>{alive=false}
 },[hash,active])
 return doc?.hash===hash?doc.data:undefined
}
function Content({data}){
 if(!data)return <p>{data===null?absent:loading}</p>
 const b=data.body??data
 const parts=Object.keys(mapping).filter(k=>text(b[k]))
 return <><small>{verified}</small>
 <p className="cvwarning">{l('Ekstern tekst. Lenker og vedlegg er deaktivert. Hashen bekrefter kun samsvar med kjeden.|Texto externo. Enlaces y adjuntos desactivados. El hash solo confirma la coincidencia con la cadena.|External text. Links and attachments are disabled. The hash only confirms a match with the chain.|外部の文章です。リンクと添付を無効化しています。ハッシュはチェーンとの一致のみを示します。')}</p>
 {parts.length?parts.map(k=><section key={k}><h3>{mapping[k]}</h3><p dir="auto">{text(b[k])}</p></section>):<p>{l('Ingen lesbar tekst|Sin texto legible|No readable text|表示できる文章がありません')}</p>}</>
}
function excerpt(data){
 const b=data?.body??data
 return data?text(b.summary||b.comment||b.abstract||b.rationaleStatement||b.motivation||b.rationale).replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/[*#`>]/g,'').replace(/\s+/g,' '):data===null?absent:loading
}
export function Reader({v,title,proposal=false}){
 const hash=proposal?v.metadataHash:v.rationaleHash
 const [box,hover]=useState(null),[open,show]=useState(false)
 const ref=useRef(null)
 const data=useDoc(hash,open||!!box||proposal)
 function preview(e){
  const r=e.currentTarget.getBoundingClientRect()
  hover({left:Math.max(8,Math.min(innerWidth-402,r.left)),...(r.top>265?{bottom:innerHeight-r.top+6}:{top:r.bottom+6})})
 }
 const snippet=excerpt(data)
 return <>{proposal&&<p className="cvabstract">{snippet.slice(0,420)}{snippet.length>420?'…':''}</p>}
 <button type="button" className="cvread" onFocus={preview} onMouseEnter={preview} onMouseLeave={()=>hover(null)} onBlur={()=>hover(null)} onKeyDown={e=>{if(e.key==='Escape')hover(null)}} onClick={()=>{hover(null);show(true);ref.current.showModal()}}>{proposal?l('Les forslaget|Leer propuesta|Read proposal|提案を読む'):rationale} ↗</button>
 {box&&!open&&createPortal(<div role="tooltip" className="cvtip" style={box}><strong>{title}</strong>{snippet.slice(0,300)}{snippet.length>300?'…':''}</div>,document.body)}
 {createPortal(<dialog className="cvdoc" ref={ref} aria-label={title} onClose={()=>{show(false);hover(null)}}>{open&&<><header><b>{proposal?t('Forslag'):rationale+' · '+display(v.vote)}</b><button autoFocus onClick={()=>ref.current.close()}>{l('Lukk|Cerrar|Close|閉じる')} ×</button></header><article><h2>{title}</h2><Content data={data} proposal={proposal}/><hr/><small>BLAKE2b-256 · {hash}</small></article></>}</dialog>,document.body)}</>
}
export function Proposal({p,status,group}){
 const info=p.governanceDescription
 const amount=info?.tag==='TreasuryWithdrawals'&&Array.isArray(info.contents?.[0])?info.contents[0].reduce((n,x)=>n+Number(x[1])/1e6,0):null
 const s=p.voteStats[{dreps:'drep',spos:'stake_pool',committee:'constitutional_committee'}[group]]
 return <div className="cvproposal"><div className="cvfacts">
 <div>{display(info?.tag)||p.governanceType}<b>{status}</b></div>
 {amount!=null&&<div>{l('Uttak|Retiro|Withdrawal|引き出し')}<b>₳ {amount.toLocaleString(locale)}</b></div>}
 <div>{l('Depositum|Depósito|Deposit|預託金')}<b>₳ {Number(p.depositAda).toLocaleString(locale)}</b></div>
 <div>{l('Innlevert|Presentación|Submitted|提出')}<b>{new Date(p.submittedAt).toLocaleDateString(locale)} · {p.submittedEpoch}</b></div>
 <div>{l('Utløpsepoke|Época de vencimiento|Expiry epoch|失効エポック')}<b>{p.expirationEpoch??'–'}</b></div></div>
 <Reader key={p.metadataHash} v={p} title={p.actionName} proposal/>
 <details><summary>{t('Forslagsdata fra kjeden')}</summary><small>{p.id}</small><pre>{JSON.stringify(info,null,2)}</pre></details>
 <div className="cvstrip">{['yes','no','abstain'].map((k,i)=><i key={k} style={{flexGrow:s[k],background:['#53ddbb','#ff827d','#e9ba62'][i]}}/>)}</div>
 </div>
}
