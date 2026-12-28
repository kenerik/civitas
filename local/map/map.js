
let data=[],stamp=0,relayTime=0
let lang='nb'
try{lang=localStorage.getItem('civitas.language')||lang}catch{}
const li=Math.max(0,['nb','es','en','ja'].indexOf(lang))
const t=(...v)=>v[li]
document.documentElement.lang=['nb','es','en','ja'][li]
const $=id=>document.getElementById(id),canvas=$('map'),ctx=canvas.getContext('2d'),img=new Image()
const colors={Mainnet:'#2080ff',Preview:'#ff8a19',Leios:'#92ff83'},hub=[8.357,49.029]
const ms=n=>Number.isFinite(n)?n.toLocaleString(document.documentElement.lang,{maximumFractionDigits:1,minimumFractionDigits:1})+' ms':'—'
function avg(g){const a=g.filter(d=>d[5]!=null);return a.reduce((s,d)=>s+d[5],0)/a.length}
const items=n=>data.filter(d=>n==='Alle'||d[0]===n)
let net='Alle',z=1,cx=0,cy=12,w,h,k,groups=[],hits=[],selected='',drag=null
const pos=(x,y)=>[w/2+(x-cx)*k,h/2+(cy-y)*k]
function fit(){
 w=$('scene').clientWidth;h=Math.round(w*(w<650?.82:.48))
 const r=Math.min(devicePixelRatio,2);canvas.width=w*r;canvas.height=h*r;canvas.style.height=h+'px';ctx.setTransform(r,0,0,r,0,0);draw()
}
function draw(){
 if(!img.naturalWidth||!w)return
 k=w*z/360
 const dx=Math.max(0,180-w/(2*k)),dy=Math.max(0,90-h/(2*k))
 cx=Math.min(dx,Math.max(-dx,cx));cy=Math.min(dy,Math.max(-dy,cy))
 ctx.clearRect(0,0,w,h);ctx.drawImage(img,...pos(-180,90),360*k,180*k)
 ctx.fillStyle='rgba(10,31,53,.28)';ctx.fillRect(0,0,w,h)
 const [sx,sy]=pos(...hub),visible=[]
 hits=[];$('tip').hidden=true
 for(const g of groups){
 const [x,y]=pos(g[0][3],g[0][4])
 if(x>=0&&x<=w&&y>=0&&y<=h)visible.push({x,y,g})
 for(const n of new Set(g.map(d=>d[0]))){
 ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(x,y);ctx.strokeStyle=colors[n];ctx.globalAlpha=g[0][2]===selected?1:.68;ctx.lineWidth=g[0][2]===selected?3:1.35;ctx.stroke()
 }}
 ctx.globalAlpha=1
 for(const {x,y,g} of visible){
 const ns=[...new Set(g.map(d=>d[0]))]
 ns.forEach((n,i)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.arc(x,y,5,Math.PI*2*i/ns.length,Math.PI*2*(i+1)/ns.length);ctx.fillStyle=colors[n];ctx.fill()})
 ctx.beginPath();ctx.arc(x,y,5,0,7);ctx.lineWidth=1;ctx.strokeStyle='#122237';ctx.stroke();hits.push({x,y,g})
 }
 ctx.fillStyle='#fff';ctx.fillRect(sx-5,sy-5,10,10);ctx.strokeRect(sx-5,sy-5,10,10)
 if(!visible.some(v=>v.g[0][2].startsWith('Karlsruhe')&&Math.abs(v.g[0][3]-hub[0])<0.01&&Math.abs(v.g[0][4]-hub[1])<0.01)&&sx>=0&&sx<w&&sy>=0&&sy<h)visible.push({x:sx,y:sy,g:[['', 'DE','Karlsruhe',...hub,0,[],0]]})
 const isHub=g=>g[0][2].startsWith('Karlsruhe')&&Math.abs(g[0][3]-hub[0])<0.01&&Math.abs(g[0][4]-hub[1])<0.01
 const rank=v=>(v.g[0][2]===selected?500:0)+(isHub(v.g)?300:0)+v.g.length+(v.g.some(d=>d[7])?8:0)
 visible.sort((a,b)=>rank(b)-rank(a))
 const boxes=[],seen=new Set()
 ctx.font='500 12px system-ui';ctx.textBaseline='middle'
 for(const {x,y,g} of visible){
 const name=g[0][2],server=isHub(g)
 if(!$('labels').checked&&!server&&name!==selected)continue
 const refs=g.map(d=>d[7]).filter(Boolean)
 const txt=(server?'◆ Karlsruhe':name.split(' (')[0])+(refs.length?' · '+refs.join('/'):'')
 const width=Math.ceil(ctx.measureText(txt).width)+12
 let rect
 outer:for(let r=9;r<(name===selected?220:server?110:74);r+=13)for(const angle of [0,Math.PI,-1.57,1.57,-.72,.72,2.4,-2.4]){
 const u=x+Math.cos(angle)*(r+width/2)-width/2,v=y+Math.sin(angle)*(r+10)-10
 if(u<1||v<1||u+width>w-1||v+20>h-1||boxes.some(b=>u<b.u+b.width+3&&u+width+3>b.u&&v<b.v+23&&v+23>b.v))continue
 if(r<42&&visible.some(p=>p.x>u-4&&p.x<u+width+4&&p.y>v-4&&p.y<v+24))continue
 rect={u,v,width,g};break outer
 }
 if(!rect||seen.has(txt))continue;seen.add(txt)
 const {u,v}=rect;boxes.push(rect);hits.push(rect)
 ctx.save();ctx.beginPath();ctx.rect(0,0,w,h);for(const box of boxes)ctx.rect(box.u,box.v,box.width,20);ctx.clip('evenodd')
 ctx.strokeStyle='#152a42';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u+width/2,v+10);ctx.stroke();ctx.restore()
 ctx.fillStyle=name===selected?'#114dab':server?'#0c2940':'rgba(8,24,40,.87)';ctx.beginPath();ctx.roundRect(u,v,width,20,5);ctx.fill();ctx.fillStyle='#fff';ctx.fillText(txt,u+6,v+10)
 }
}
function focusCity(s){
 selected=s;$('city').value=s
 const g=groups.find(g=>g[0][2]===s)
 if(g){cx=g[0][3];cy=g[0][4];z=18}else{cx=0;cy=10;z=1}draw()
}
function refresh(){
 const a=items(net),m=new Map()
 for(const d of a){if(d[3]==null||d[4]==null)continue;const key=[d[1],d[2],d[3].toFixed(1),d[4].toFixed(1)].join('|');if(!m.has(key))m.set(key,[]);m.get(key).push(d)}
 groups=[...m.values()]
 $('city').replaceChildren(new Option(cityText,''))
 for(const name of new Set(groups.map(g=>g[0][2])))$('city').add(new Option(name,name))
 if(!groups.some(g=>g[0][2]===selected))selected=''
 $('city').value=selected
 const times=a.map(d=>d[5]).filter(Number.isFinite).sort((a,b)=>a-b),l=times.length
 $('stats').textContent='RTT · '+t('Snitt','Media','Mean','平均')+' '+ms(avg(a))+' · '+t('Median','Mediana','Median','中央値')+' '+ms((times[Math.floor(l/2)]+times[Math.floor((l-1)/2)])/2)+'   ·   P95 '+ms(times[Math.ceil(l*.95)-1])
 $('credit').textContent=a.filter(d=>d[3]!=null).length+'/'+l+' '+t('kartfestet','en el mapa','mapped','地点を表示')+' · DB-IP ≈ · Natural Earth I'
 $('pools').hidden=!['Alle','Mainnet'].includes(net)
 for(const b of $('nets').children)b.setAttribute('aria-pressed',b.value===net)
 draw()
}
function rebuild(){
 $('nets').replaceChildren();$('list').replaceChildren()
 for(const n of ['Alle',...Object.keys(colors)]){
 const b=document.createElement('button');b.value=n;b.textContent=(n==='Alle'?t('Alle','Todas','All','すべて'):n)+' '+items(n).length
 if(colors[n]){const dot=document.createElement('span');dot.textContent='● ';dot.style.color=colors[n];b.prepend(dot)}
 b.onclick=()=>{net=n;refresh()};$('nets').append(b)
}
for(const d of data.filter(d=>d[7])){
 const article=document.createElement('article'),b=document.createElement('button')
 b.textContent=d[7]+' · '+d[2]+' · '+ms(d[5]);b.onclick=()=>{if(d[3]!=null)focusCity(d[2]);$('scene').scrollIntoView({block:'center'})};article.append(b)
 const names=d[6].filter(s=>s&&!s.startsWith('n/a ['))
 if(names.length<d[6].length)names.push((d[6].length-names.length)+t(' uten navn',' sin nombre',' unnamed',' 名称なし'))
 for(const name of names){const t=document.createElement('div');t.textContent=name;article.append(t)}
 $('list').append(article)
}
}
function zoom(f,x=w/2,y=h/2){const next=Math.max(1,Math.min(120,z*f));cx+=(x-w/2)/k*(1-z/next);cy-=(y-h/2)/k*(1-z/next);z=next;draw()}
$('plus').onclick=()=>zoom(1.7);$('minus').onclick=()=>zoom(1/1.7);$('city').onchange=e=>focusCity(e.target.value)
$('world').onclick=()=>focusCity('');$('eu').onclick=()=>{cx=10;cy=51;z=5;selected=$('city').value='';draw()};$('labels').onchange=draw
canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.25:.8,e.offsetX,e.offsetY)}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.offsetX,e.offsetY,cx,cy]}
canvas.onpointercancel=()=>drag=null
function find(x,y){return hits.find(p=>p.u!=null?x>=p.u&&x<=p.u+p.width&&y>=p.v&&y<=p.v+20:Math.hypot(x-p.x,y-p.y)<7)}
canvas.onpointerup=e=>{const p=find(e.offsetX,e.offsetY);if(drag&&Math.hypot(drag[0]-e.offsetX,drag[1]-e.offsetY)<5&&p&&p.g[0][0])focusCity(p.g[0][2]);drag=null}
canvas.onpointermove=e=>{
 const x=e.offsetX,y=e.offsetY
 if(drag){cx=drag[2]-(x-drag[0])/k;cy=drag[3]+(y-drag[1])/k;draw();return}
 const p=find(x,y),tip=$('tip');tip.hidden=!p;if(!p)return
 const g=p.g;tip.textContent=[g[0][2]+' · '+g[0][1],...[...new Set(g.map(d=>d[0]))].filter(Boolean).map(n=>{const b=g.filter(d=>d[0]===n);return n+' × '+b.length+' · '+ms(avg(b))})].join(String.fromCharCode(10))
 tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,x+12))+'px';tip.style.top=Math.max(0,Math.min(h-tip.offsetHeight,y+12))+'px'
}
canvas.onpointerleave=()=>$('tip').hidden=true
img.onload=fit;img.src='/map.jpg'
window.onresize=fit
const cityText=t('Velg by','Elegir ciudad','Choose city','都市を選択')
$('heading').textContent=t('Nodekart','Mapa de nodos','Node map','ノードマップ')
document.title='Civitas · '+$('heading').textContent
$('world').textContent=t('Hele verden','Mundo','World','世界')
$('eu').textContent=t('Europa','Europa','Europe','ヨーロッパ')
$('city').setAttribute('aria-label',cityText)
$('labels').nextSibling.textContent=' '+t('Bynavn','Ciudades','City labels','都市名')
$('map').setAttribute('aria-label',$('heading').textContent)
$('plus').setAttribute('aria-label','+')
$('minus').setAttribute('aria-label','−')
$('pools').querySelector('h2').textContent='DB Sync · '+t('Mulige pooler per Mainnet-relé','Posibles pools por relé de Mainnet','Possible pools per Mainnet relay','Mainnetリレーごとの候補プール')
function statusLine(failed){
 const age=Date.now()/1000-stamp
 const stale=failed||!stamp||age>45
 $('live').style.color=stale?'#ffbf6a':'#93e7cb'
 $('live').textContent=(stale?t('Mangler ferske data','Sin datos recientes','Stale data','最新データなし'):'● Live')+(stamp?' · '+new Date(stamp*1000).toLocaleTimeString():'')+(relayTime?' · DB Sync '+new Date(relayTime*1000).toLocaleTimeString():'')
}
async function poll(){
 try{
 const r=await fetch('/api/peer-map',{cache:'no-store',signal:AbortSignal.timeout(8000)})
 if(!r.ok)throw Error()
 const x=await r.json()
 if(!Number.isFinite(x.time)||!Array.isArray(x.rows))throw Error()
 if(x.time!==stamp){
 data=x.rows;relayTime=x.relayTime
 rebuild();refresh();stamp=x.time
 }
 statusLine(false)
 }catch{statusLine(true)}
 finally{setTimeout(poll,15000)}
}
rebuild();refresh();poll()

