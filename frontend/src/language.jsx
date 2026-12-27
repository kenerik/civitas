import strings from './languages.json'
const choices=['nb','es','en','ja']
export const names=['Norsk','Español','English','日本語']
const tags=['nb-NO','es-ES','en-GB','ja-JP']
const key='civitas.language'
function read(){
 try{return localStorage.getItem(key)}catch{return null}
}
export const lang=choices.includes(read())?read():'nb'
const index=choices.indexOf(lang)
export const locale=tags[index]
document.documentElement.lang=lang
document.title='Civitas · '+['Cardano-styring','Gobernanza de Cardano','Cardano governance','Cardanoガバナンス'][index]
export function t(s){
 if(typeof s!=='string')return s
 const a=strings[s.trim()]
 return Array.isArray(a)?s.replace(s.trim(),()=>a[index]):s
}
export function display(s){
 const a={Yes:'Ja',No:'Nei',Abstain:'Avstår',registered:'Registrert',retired:'Avregistrert',NewCommittee:'UpdateCommittee',ALL_VOTES:'Samlet',ALL_ACTIONS:'Samlet',OVERALL:'Samlet','Yes (Constitutional)':'Ja','No (Unconstitutional)':'Nei'}
 return t(a[s]||s)
}
export function category(s){
 return s.replace(/^(Action|Member|Epoch): /,(_,k)=>t({Action:'Forslagstype',Member:'Medlem',Epoch:'Epoke'}[k])+' · ').replace(/\b(InfoAction|NewConstitution|ParameterChange|TreasuryWithdrawals|ALL_VOTES|ALL_ACTIONS|OVERALL|Abstain)\b/g,display).replace(/(3|6|12) epochs/g,(_,n)=>t(n+' epoker')).replace(/Yes \(Constitutional\)|No \(Unconstitutional\)/g,display)
}
export function Language(){
 const label=['Språk','Idioma','Language','言語'][index]
 return <label className="lang"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20"/></svg>
 <select aria-label={label} title={label} value={lang} onChange={e=>{localStorage.setItem(key,e.target.value);try{sessionStorage.setItem('cv-note','1')}catch{};location.reload()}}>{choices.map((code,i)=><option value={code} key={code} lang={code}>{names[i]}</option>)}</select></label>
}