import {lang,t,display} from './language'
import {useEffect,useState} from 'react'
import './Guide.css'
const l=s=>s.split('|')[['nb','es','en','ja'].indexOf(lang)]
const why=[
'Viser hvor stor del av ADA i omløp som har aktiv stemmevekt. Delegering alene sier ikke om en DRep faktisk stemte.|Mide qué parte del ADA en circulación tiene poder de voto activo. Delegar no garantiza que el DRep haya votado.|Shows how much circulating ADA has active voting power. Delegation alone cannot tell us whether a DRep voted.|流通ADAのうち有効な投票力を持つ割合を示します。委任だけではDRepが実際に投票したかは分かりません。',
'Viser om flere adresser deltar, uavhengig av hvor mye ADA de har. Én person kan ha flere adresser.|Muestra si se amplía la participación al margen del saldo. Una persona puede tener varias direcciones.|Shows whether participation is broadening regardless of balance. One person can hold several addresses.|保有額に左右されず参加の広がりを把握できます。1人が複数のアドレスを持つ場合もあります。',
'Viser hvor ofte eiere endrer hvem som representerer dem. Få bytter kan skyldes både tillit og passivitet.|Indica si los titulares cambian de representante. Pocos cambios pueden reflejar confianza o inercia.|Shows how often holders reconsider representation. Few switches can reflect trust or inertia.|保有者が代表を変更する頻度を示します。変更が少ない背景には信頼も無関心も考えられます。',
'Avdekker om stemmevekten samles hos noen få selv om antallet DReps øker.|Permite detectar si el poder se concentra aunque crezca el número de DReps.|Reveals whether voting power concentrates even as more DReps join.|DRepが増えても投票力が一部に集中していないかを確認できます。',
'Viser hvor liten en gruppe som kan passere den valgte terskelen sammen. Lavere tall betyr at færre må samordne seg.|Indica cuántos actores bastan para superar el umbral. Una cifra baja implica que se requiere menos coordinación.|Shows how small a group could cross the selected threshold together. A lower count means fewer actors need to coordinate.|選択したしきい値を超えるのに必要な最小規模を示します。小さいほど少数の連携で到達できます。',
'Viser hvor ofte eiere kan undersøke begrunnelsen for en DRep-stemme. Et anker sier ingenting om kvaliteten.|Indica si los titulares pueden consultar los motivos del voto. El ancla no mide su calidad.|Shows how often holders can look up a DRep’s reasoning. An anchor does not measure quality.|保有者がDRepの投票理由を確認できる頻度を示します。アンカーだけでは内容の質は分かりません。',
'Viser om nye representanter veier opp for dem som slutter eller blir inaktive.|Permite ver si las altas compensan las bajas y la inactividad.|Shows whether new representatives offset retirements and inactivity.|新規登録が引退や非アクティブ化を補っているかを示します。',
'Viser om poolene bruker stemmevekten sin, særlig når nettverkets sikkerhet avhenger av SPO-godkjenning.|Muestra si los pools ejercen su voto, sobre todo cuando la seguridad de la red requiere aprobación de los SPO.|Shows whether pools exercise their voting power, especially where network security depends on SPO approval.|特にネットワークの安全性にSPOの承認が必要な場面で、プールが投票力を行使しているかを示します。',
'Viser hvor stabilt eiere delegerer til poolene over tid. Stabil staking innebærer ikke nødvendigvis aktiv deltakelse i styringen.|Mide la estabilidad de la delegación a los pools. Una delegación estable no implica participar en la gobernanza.|Tracks how stable pool delegations are over time. Stable staking does not imply active governance.|プールへの委任の安定性を測ります。委任が安定していてもガバナンスへの参加が活発とは限りません。',
'Viser hvor raskt CC behandler forslag og hvilke typer som kan forsinke den konstitusjonelle vurderingen.|Ayuda a detectar demoras en la revisión constitucional según el tipo de propuesta.|Helps identify which proposal types may slow down constitutional review.|提案の種類ごとに憲法審査の遅れが生じていないかを確認できます。',
'Gjør det mulig å ettergå CCs vurderinger, særlig når et forslag anses grunnlovsstridig. Her telles ankere uten ny kontroll av innholdet.|Permite revisar las decisiones del CC, sobre todo los votos de inconstitucionalidad. Se cuentan anclas sin volver a validar su contenido.|Helps scrutinise CC decisions, especially findings of unconstitutionality. Anchors are counted here without revalidating their content.|特に違憲と判断した場合にCCの根拠を検証できるかを示します。ここでは内容を再検証せずアンカーを数えます。',
'Viser hvor ofte CC avstår fra en klar ja- eller nei-vurdering. Tallene alene forklarer ikke årsaken.|Muestra con qué frecuencia el CC evita un sí o un no. La tasa por sí sola no explica el motivo.|Shows how often the CC stops short of a yes or no determination. The rate alone cannot explain why.|CCが賛否の判断を保留する頻度を示します。棄権率だけでは理由は分かりません。'
]
const calc=[
'Ved epokestart summeres ADA per delegasjonsvalg. «Avstår» er utelatt fra aktiv stemmevekt.|Al inicio de la época se suma el ADA por opción. La abstención permanente queda fuera del poder activo.|Sum ADA by delegation choice at the epoch boundary. Always Abstain is excluded from active power.|エポック境界で委任先ごとにADAを合計し、常時棄権を有効な投票力から除きます。',
'Tell hver stake-adresse én gang med siste delegering til DRep, skript-DRep eller fast mistillit. Fast avhold utelates.|Cuenta cada dirección una vez según su última delegación a DRep, DRep de script o desconfianza permanente. Se excluye la abstención permanente.|Count each stake address once by latest delegation to a DRep, script DRep or Always No Confidence. Exclude Always Abstain.|最新の委任先がDRep、スクリプトDRep、常時不信任のステークアドレスを重複なく数え、常時棄権は除きます。',
'Sammenlign samme adresser i to påfølgende epoker. Bare bytte til en annen representant regnes som bytte.|Compara las mismas direcciones en dos épocas consecutivas. Solo cambiar a otro representante cuenta como cambio.|Compare the same addresses in consecutive epochs. Only a switch to another representative counts as a change.|連続するエポックで同じアドレスを比較し、別の代表への移動だけを変更として数えます。',
'Sammenlign ADA per alternativ med positiv stake, inkludert mistillit og uten avhold. Gini er 0 ved lik fordeling og nær 1 ved sterk konsentrasjon.|Compara el ADA de opciones con saldo positivo, incluida la desconfianza y sin abstención. Gini vale 0 con igualdad y se acerca a 1 con alta concentración.|Compare positive ADA balances including No Confidence and excluding Abstain. Gini is 0 for equal shares and approaches 1 as power concentrates.|不信任を含め棄権を除き、残高が正の選択肢を比較します。ジニ係数は均等なら0、集中するほど1に近づきます。',
'Sorter stemmevekt fra størst til minst. Tell til summen overstiger #. Lokal beregning inkluderer mistillit og utelater avhold.|Ordena los pesos de mayor a menor y cuenta hasta superar #. El cálculo local incluye desconfianza y excluye abstención.|Rank weights from largest to smallest and count until their sum exceeds #. The local calculation includes No Confidence and excludes Abstain.|投票力の大きい順に累計が#を超えるまで数えます。ローカル計算は不信任を含み、棄権を除きます。',
'Tell DRep-stemmer per epoke og skill ut dem med anker (URL og hash).|Cuenta votos DRep por época y separa los que tienen ancla (URL y hash).|Count DRep votes per epoch and identify those with an anchor (URL and hash).|エポックごとにDRep票を数え、アンカー（URLとハッシュ）の有無で分けます。',
'Tell registreringer, avregistreringer og overganger til inaktiv status i 12 epoker.|Cuenta altas, bajas y pasos a inactividad durante 12 épocas.|Count registrations, retirements and transitions to inactivity over 12 epochs.|12エポックの新規登録、登録解除、非アクティブ化を数えます。',
'For hvert forslag deles stemmevekten til pooler som stemte på samlet effektiv vekt. Fast avhold trekkes fra. Obligatoriske forslag vurderes også separat.|Por propuesta se divide el peso de los pools que votaron entre el peso efectivo total, sin abstención permanente. Se separan las propuestas obligatorias.|For each proposal divide voting pools’ weight by total effective weight, excluding Always Abstain. Required votes are also analysed separately.|提案ごとに投票したプールの投票力を常時棄権を除く総投票力で割ります。承認必須の提案も別に集計します。',
'Sammenlign pool-ID ved start og slutt med # mellomrom. Bruk startbeløpet for hver adresse. Endringer underveis er ikke synlige.|Compara el ID del pool al inicio y al final con un intervalo de #. Usa el saldo inicial de cada dirección. No se ven cambios intermedios.|Compare pool IDs at two snapshots # apart using each address’s starting balance. Intermediate changes are invisible.|#の間隔で開始時と終了時のプールIDを比較し、開始時の残高を使います。途中の移動は分かりません。',
'For forslag med CC-stemmer måles dager fra innsending til første og siste registrerte stemme. Medianen er den midterste tiden.|En propuestas con votos del CC se miden los días hasta el primer y último voto desde el envío. La mediana es el valor central.|For proposals with CC votes, measure days from submission to the first and last recorded vote. The median is the middle duration.|CC票のある提案について、提出から最初と最後の投票までの日数を求め、中央値を取ります。',
'Tell CC-stemmer i hver gruppe og skill ut dem med anker (URL og hash).|Cuenta los votos del CC por grupo y distingue los que tienen ancla (URL y hash).|Count CC votes in each group and identify those with an anchor (URL and hash).|グループごとにCC票を数え、アンカー（URLとハッシュ）の有無で分けます。',
'Tell ja, nei og avhold i hver gruppe. Manglende stemmer regnes ikke som avhold.|Cuenta sí, no y abstención por grupo. No votar no cuenta como abstenerse.|Count yes, no and abstain in each group. Missing votes do not count as abstentions.|各グループで賛成、反対、棄権を数えます。未投票は棄権に含めません。'
]
function formula(f,s,i){
 const pct=(a,b)=>a+' / '+b+' × 100 %'
 const circ=t('circulating_ada'),pool=t('total_pool_stake_ada'),ab=t('abstain_ada'),nc=t('no_confidence_ada'),votes=t('total_votes'),withR=t('votes_with_rationale'),start=t('total_stake_at_e0_ada'),net=t('new_registrations_r')+' − '+t('retirements_d')+' − '+t('inactive_i')
 const p={
 active_voting_pct:pct('('+t('active_drep_ada')+' + '+nc+')',circ),
 not_delegated_ada:circ+' − '+l('all delegert ADA|ADA delegado total|all delegated ADA|委任済みADA総額'),
 churn_pct:pct(t('changed_drep'),t('total_delegated_at_e0')),churn_pct_among_active:pct(t('changed_drep'),t('still_delegated')),left_delegation:t('total_delegated_at_e0')+' − '+t('still_delegated'),
 threshold_stake_ada:t('total_active_stake_ada')+' × '+s,cumulative_pct_at_nakamoto:pct(t('cumulative_stake_at_nakamoto_ada'),t('total_active_stake_ada')),
 pct_votes_with_rationale:pct(withR,t('total_drep_votes')),votes_without_rationale:t('total_drep_votes')+' − '+withR,
 net_change:net,net_change_rate_per_epoch:'('+net+') / 12',
 total_effective_spo_power_ada:t('total_raw_spo_power_ada')+' − '+t('total_abstain_stake_ada'),
 active_spo_ada_excluding_no_confidence:pool+' − '+ab+' − '+nc,not_staked_ada:circ+' − '+pool,
 pct_staked:pct(pool,circ),pct_abstain:pct(ab,circ),pct_no_confidence:pct(nc,circ),
 sticky_stake_pct:pct(t('sticky_stake_ada'),start),moved_stake_pct:pct(t('moved_stake_ada'),start),moved_stake_ada:start+' − '+t('sticky_stake_ada'),moved_delegators:t('total_delegators_at_e0')+' − '+t('sticky_delegators'),
 avg_cc_votes_per_action:t('total_votes_cast')+' / '+t('action_count'),avg_cc_participation_pct:pct(t('total_votes_cast'),'('+t('action_count')+' × 7)'),
 pct_with_rationale:pct(withR,votes),abstain_rate_pct:pct(t('abstain_count'),t('total_votes_cast')),
 circulating_ada:l('Samlet ADA i omløp ved epokegrensen.|ADA total en circulación al inicio de la época.|Total circulating ADA at the epoch boundary.|エポック境界での流通ADA総額。'),
 total_dreps:l('Antall alternativer med positiv vekt i rangeringen.|Opciones con peso positivo en la clasificación.|Number of positively weighted options in the ranking.|順位に含まれる投票力が正の選択肢数。'),
 total_votes_cast:i===9?l('Unike par av medlem og forslag.|Pares únicos de miembro y propuesta.|Distinct member–proposal pairs.|委員と提案の組み合わせの数。'):t('yes_count')+' + '+t('no_count')+' + '+t('abstain_count')
 }
 if(p[f])return p[f]
 if(f.includes('engagement_pct'))return l('Deltakelse per forslag|Participación por propuesta|Participation per proposal|提案別参加率')+' → '+t(f)
 if(t(f)!==f)return (f.includes('_ada')?'Σ ADA':l('Antall|Recuento|Count|件数'))+' · '+t(f)
 return ''
}
export function Guide({i,k,field,slice,v2}){
 const section='5.'+k[0], detail=formula(field,slice,i)
 return <section className="cvguide" aria-live="polite" aria-atomic="true"><div key={[field,slice,v2].join('/')}>
 <div><strong>{l('Slik beregnes det|Cómo se calcula|How it is calculated|計算方法')}</strong>
 {i===7&&<em>{v2?l('V2 · utvidet med ADA i omløp og faste valg|V2 · añade circulación y opciones fijas|V2 · adds circulating ADA and fixed choices|V2 · 流通ADAと固定選択肢を追加'):l('V1 · opprinnelig poolgrunnlag|V1 · base original de pools|V1 · original pool dataset|V1 · 当初のプールデータ')}</em>}
 {i>=10&&<em>{slice}</em>}
 {l(calc[i]).replace('#',slice)}{detail&&<em>{detail}</em>}</div>
 <div><strong>{l('Hvorfor måles dette?|¿Por qué se mide?|Why measure this?|測定の目的')}</strong>{l(why[i])}
 <a target="_blank" rel="noopener noreferrer" href="https://github.com/input-output-hk/Beyond_MVG/blob/main/docs/State%20Of%20Governance%20Report.pdf">Beyond MVG § {section} ↗</a></div>
 </div></section>
}
export function FilterGuide({value,type}){
 const text={
 vote:'Viser avgitte stemmer etter valg. Avhold er en registrert stemme. Uteblitte stemmer telles ikke.|Filtra votos emitidos por opción. Abstenerse cuenta como voto. Las ausencias se excluyen.|Filters cast votes by choice. Abstentions count as votes. Missing votes are excluded.|投票内容で絞り込みます。棄権は票に含み、未投票は除きます。',
 drep:'Skiller registrerte DReps fra dem som har avregistrert seg. Registrering alene viser ikke om de nylig har stemt.|Separa los DReps registrados de los retirados. Estar registrado no implica haber votado recientemente.|Separates registered and retired DReps. Registration alone does not show recent voting activity.|登録中と引退済みのDRepを分けます。登録だけでは最近の投票状況は分かりません。',
 status:'Filtrerer etter siste registrerte trinn i behandlingen. Du kan se hvilke vedtak som er satt i kraft.|Filtra por la última fase registrada para distinguir decisiones aprobadas de las ya ejecutadas.|Filters by the latest recorded stage so you can distinguish ratification from implementation.|最新の段階で絞り込み、承認済みと施行済みを区別できます。',
 kind:'Viser forslag i noden etter type. Ulike typer har ulike stemmekrav. Tallene teller stemmer uten ADA-vekting.|Agrupa propuestas del nodo por tipo porque los requisitos varían. Los votos no se ponderan por ADA.|Filters node proposals by type because voting requirements differ. Votes are counted without ADA weighting.|種類により投票要件が異なるため、ノードの提案を種類別に絞り込みます。票数はADAで重み付けしません。'
 }
 return <div role="status" className="cvfilter"><div key={value}><b>{display(value)||t('Alle typer')}</b> · {l(text[type])}</div></div>
}
export function LangNote(){
 const [on,set]=useState(false)
 useEffect(()=>{try{if(sessionStorage.getItem('cv-note')){sessionStorage.removeItem('cv-note');set(true);const id=setTimeout(()=>set(false),5500);return ()=>clearTimeout(id)}}catch{}},[])
 return on?<div className="cvfilter" role="status"><div>{l('Språket er lagret i nettleseren. Navn fra metadata beholdes.|Idioma guardado en el navegador. Se conservan los nombres originales de los metadatos.|Language saved in this browser. Metadata names stay in their original language.|言語設定をブラウザーに保存しました。メタデータの名称は原文のままです。')}</div></div>:null
}
