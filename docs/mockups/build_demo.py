"""Writes demo.html, a clickable mock of the public demo with many riders and rides. Run: python docs/mockups/build_demo.py"""
import re
from pathlib import Path
HERE = Path(__file__).parent
ROADS = re.search(r"ROADS = '''(.*?)'''", (HERE / 'build_v2.py').read_text(encoding='utf-8'), re.S).group(1)
LOGO = (HERE.parent / 'brand' / 'logo.svg').read_text(encoding='utf-8')

CSS = '''
:root{--ink:#101A15;--mut:#5A6861;--line:#E1E7E3;--edge:#BBC7C0;--soft:#F4F7F5;--mint:#E3F3EA;--g:#0B7A43;--live:#0E9F5B;--blue:#1D4ED8;--amb:#8A4B00}
*{box-sizing:border-box;margin:0}body{font:15px/1.45 Geist,"Segoe UI",system-ui,sans-serif;color:var(--ink);background:#fff;font-variant-numeric:tabular-nums}ul{list-style:none;padding:0}button,input{font:inherit;color:inherit}button{cursor:pointer;background:none;border:0}
main{max-width:1280px;margin:auto;padding:32px 20px 70px}h1{font-size:28px;letter-spacing:-.02em}main>p{color:var(--mut);max-width:70ch;margin:6px 0 20px}main>h2{font-size:20px;margin:48px 0 2px}
:focus-visible{outline:3px solid var(--blue);outline-offset:1px}
.app{border:1px solid var(--edge);border-radius:18px;overflow:hidden;background:#fff}.top{display:flex;align-items:center;gap:10px;height:54px;padding:0 18px;border-bottom:1px solid var(--line);font-weight:600}.top svg{width:28px}.top em{font-style:normal;font-size:13px;background:var(--mint);border-radius:20px;padding:3px 11px}.top span{margin-left:auto;color:var(--g);font-size:14px}
.stage{position:relative;height:690px}.map{position:absolute;inset:0;width:100%;height:100%}.panel{position:absolute;top:14px;bottom:14px;background:#fff;border:1px solid var(--line);border-radius:18px;padding:16px;display:flex;flex-direction:column}.list{left:14px;width:318px}.detail{right:14px;width:340px}.panel[hidden]{display:none}
.seg{display:flex;background:var(--soft);border-radius:12px;padding:3px;margin-bottom:10px}.seg button{flex:1;height:34px;border-radius:9px;font-weight:600;font-size:14px;color:var(--mut)}.seg [aria-pressed=true]{background:#fff;color:var(--ink);box-shadow:0 0 0 1px var(--line)}
.chips{display:flex;gap:6px;margin-bottom:10px}.chips button{flex:1;height:32px;border:1px solid var(--edge);border-radius:16px;font-size:13px;font-weight:500;white-space:nowrap;padding:0 6px}.chips [aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:#fff}
.find{height:38px;width:100%;border:1px solid var(--edge);border-radius:12px;padding:0 13px;font-size:14px;margin-bottom:8px}.sum{color:var(--mut);font-size:13px;margin-bottom:6px}
.rows{flex:1;min-height:0;margin:0 -8px}.rows button{width:100%;text-align:left;display:grid;grid-template-columns:1fr auto;gap:0 10px;padding:8px;border-radius:12px}.rows button:hover{background:var(--soft)}.rows [aria-pressed=true]{background:var(--mint)!important}.rows b{font-weight:600}.rows small{color:var(--mut);font-size:13px}.rows small:last-child{text-align:right}
.dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:7px;border:1.5px solid #8B9992}.dot.on{background:var(--live);border-color:var(--live)}
.pager{display:flex;align-items:center;justify-content:space-between;border-top:1px solid var(--line);padding-top:10px;margin-top:6px;font-size:13px;color:var(--mut)}.pager button{height:34px;padding:0 13px;border:1px solid var(--edge);border-radius:10px;font-weight:600;color:var(--ink)}.pager button:disabled{opacity:.35;cursor:default}
.head{display:flex;justify-content:space-between;align-items:start}.head h3{font-size:19px;letter-spacing:-.01em}.x{height:34px;padding:0 11px;border:1px solid var(--edge);border-radius:10px;font-weight:600;font-size:13px}.nums{display:flex;gap:24px;margin:10px 0 12px;padding-bottom:12px;border-bottom:1px solid var(--line);font-size:13px;color:var(--mut)}.nums b{display:block;font-size:22px;color:var(--ink);letter-spacing:-.02em;line-height:1.2}
.day{font-size:13px;font-weight:600;margin:8px 8px 2px;display:flex;justify-content:space-between}.day span{font-weight:400;color:var(--mut)}.facts{grid-column:1/-1;display:flex;gap:16px;margin-top:5px;padding-top:6px;border-top:1px solid #C5E3D1;font-size:13px}.now{color:var(--live);font-weight:600}.none{color:var(--mut);padding:14px 8px}
.phones{display:flex;flex-wrap:wrap;gap:30px;margin-top:16px}.phone{width:340px;height:770px;border:1px solid var(--edge);border-radius:34px;overflow:hidden;box-shadow:0 0 0 6px var(--soft)}.phone .app{border:0;border-radius:0}.phone .stage{height:716px;display:flex;flex-direction:column}.phone .map{position:static;height:210px;flex:none}.phone .panel{position:static;width:auto;border:0;border-radius:0;flex:1;min-height:0;padding:12px 14px}.phone.cap{height:auto}
@media(max-width:1000px){.wide{overflow-x:auto}.wide .app{width:1180px}}
'''
JS = r'''
const NAMES='Falcon Tango Markhor Shaheen Eagle Ravi Chinar Indus Bolan Khyber Zarb Sahil Toofan Bijli Cheetah Panther Hawk Comet Rocket Sultan Nomad Pilot Scout Ranger'.split(' ')
const DAYS=14, TODAY=Date.UTC(2026,11,20), WK=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], MO=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
let seed=7; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647, pick=n=>Math.floor(rnd()*n)
const XS=[-60,90,200,320,420,610,760], YS=[110,220,350,450]
function route(){let x=pick(7),y=pick(4),p=[[XS[x],YS[y]]];for(let i=0,n=4+pick(4);i<n;i++){if(i%2)x=Math.max(0,Math.min(6,x+(rnd()<.5?-1:1)));else y=Math.max(0,Math.min(3,y+(rnd()<.5?-1:1)));p.push([XS[x],YS[y]])}const o=[pick(13)-6,pick(13)-6];return p.map(q=>[q[0]+o[0],q[1]+o[1]])}
const RIDES=[]
NAMES.forEach((name,r)=>{for(let d=0;d<DAYS;d++){if(rnd()<.42)continue;const two=rnd()<.28;let t=[420,420,600,760,980][pick(5)]+pick(110);for(let k=0;k<(two?2:1);k++){const live=d===0&&r%5===0&&k===0;if(live)t=500+pick(200);const len=80+pick(two?130:280);if((d===0&&t+len>830&&!live)||t+len>1430)break
RIDES.push({id:RIDES.length,r,name,d,from:t,to:live?null:t+len,work:live?830-t:len-pick(25),km:+(len*(.12+rnd()*.14)).toFixed(1),stops:1+pick(7),rest:pick(5)*10,path:route()});t+=len+60+pick(90)}}})
const hm=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0'), hrs=m=>Math.floor(m/60)+':'+String(m%60).padStart(2,'0')
const date=d=>{const x=new Date(TODAY-d*864e5);return (d===0?'Today, ':d===1?'Yesterday, ':WK[x.getUTCDay()]+' ')+x.getUTCDate()+' '+MO[x.getUTCMonth()]}
const part=m=>m<720?'Morning':m<1020?'Afternoon':'Evening', sum=(a,k)=>a.reduce((n,x)=>n+x[k],0), many=(n,w)=>n+' '+w+(n===1?'':'s'), km=n=>n.toFixed(1)+' km'
const PERIODS=[['Today',0,0],['Yesterday',1,1],['7 days',0,6],['All',0,99]]
function mount(el,phone,start={}){
  const s={group:'rider',period:2,q:'',page:0,rider:null,day:null,ride:null,dpage:0,...start}, PER=phone?4:7
  const by=(list,k)=>{const m=new Map();list.forEach(x=>m.set(x[k],[...(m.get(x[k])||[]),x]));return [...m]}
  el.innerHTML=`<div class="app"><div class="top">${LOGO}Team Tracker${phone?'':'<em>Live demo</em>'}<span>Sign in</span></div><div class="stage"><svg class="map"></svg><section class="panel list"></section><section class="panel detail"></section></div></div>`
  const $=q=>el.querySelector(q)
  function draw(){
    const [,a,b]=PERIODS[s.period], inPeriod=RIDES.filter(x=>x.d>=a&&x.d<=b&&x.name.toLowerCase().includes(s.q.toLowerCase()))
    const groups=s.group==='rider'?by(inPeriod,'r').sort((p,q)=>(q[1].some(x=>!x.to)-p[1].some(x=>!x.to))||p[1][0].d-q[1][0].d||q[1].length-p[1].length):by(inPeriod,'d').sort((p,q)=>p[0]-q[0])
    const pages=Math.max(1,Math.ceil(groups.length/PER)); s.page=Math.min(s.page,pages-1)
    const open=s.rider!==null||s.day!==null, mine=inPeriod.filter(x=>s.rider!==null?x.r===s.rider:s.day!==null?x.d===s.day:false)
    const riders=new Set(inPeriod.map(x=>x.r)).size
    $('.list').hidden=phone&&open
    const focus=document.activeElement?.classList.contains('find')&&el.contains(document.activeElement)
    $('.list').innerHTML=`<div class="seg"><button data-g="rider" aria-pressed="${s.group==='rider'}">By rider</button><button data-g="day" aria-pressed="${s.group==='day'}">By day</button></div>
      <div class="chips">${PERIODS.map((p,i)=>`<button data-p="${i}" aria-pressed="${s.period===i}">${p[0]}</button>`).join('')}</div>
      ${phone?'':`<input class="find" placeholder="Find a rider" aria-label="Find a rider" value="${s.q.replace(/"/g,'')}">`}
      <p class="sum">${many(inPeriod.length,'ride')} by ${many(riders,'rider')}, ${Math.round(sum(inPeriod,'km')).toLocaleString('en')} km</p>
      <ul class="rows">${groups.slice(s.page*PER,s.page*PER+PER).map(([k,l])=>s.group==='rider'
        ?`<li><button data-r="${k}" aria-pressed="${s.rider===k}"><b><i class="dot ${l.some(x=>!x.to)?'on':''}"></i>${l[0].name}</b><b>${km(sum(l,'km'))}</b><small>${l.some(x=>!x.to)?'On duty now':'Last ride '+date(l[0].d).replace(/,.*/,'').toLowerCase().replace(/^(\w{3}) /,(m,w)=>w[0].toUpperCase()+w.slice(1)+' ')}</small><small>${many(l.length,'ride')}</small></button></li>`
        :`<li><button data-d="${k}" aria-pressed="${s.day===k}"><b>${date(k)}</b><b>${km(sum(l,'km'))}</b><small>${many(new Set(l.map(x=>x.r)).size,'rider')}</small><small>${many(l.length,'ride')}</small></button></li>`).join('')||'<li class="none">No rides match. Try another period.</li>'}</ul>
      <div class="pager"><button data-pg="-1" ${s.page?'':'disabled'}>Back</button><span>${groups.length?s.page*PER+1:0} to ${Math.min(groups.length,(s.page+1)*PER)} of ${groups.length}</span><button data-pg="1" ${s.page<pages-1?'':'disabled'}>Next</button></div>`
    if(focus){const f=$('.find');f.focus();f.setSelectionRange(99,99)}
    $('.detail').hidden=!open
    if(open){
      const chunks=s.rider!==null?by(mine,'d').sort((p,q)=>p[0]-q[0]).map(([d,l])=>[date(d),l]):['Morning','Afternoon','Evening'].map(p=>[p,mine.filter(x=>part(x.from)===p).sort((p,q)=>p.from-q.from)]).filter(c=>c[1].length)
      const flat=chunks.flatMap(([t,l])=>l.map(x=>[t,l,x])), DP=s.rider!==null?(phone?3:5):(phone?4:6), dp=Math.max(1,Math.ceil(flat.length/DP)); s.dpage=Math.min(s.dpage,dp-1)
      let last=''
      $('.detail').innerHTML=`<div class="head"><h3>${s.rider!==null?NAMES[s.rider]:date(s.day)}</h3><button class="x" data-close>${phone?'Back':'Close'}</button></div>
        <div class="nums"><p><b>${mine.length}</b>${mine.length===1?'Ride':'Rides'}</p><p><b>${hrs(sum(mine,'work'))}</b>Worked</p><p><b>${sum(mine,'km').toFixed(1)}</b>Kilometres</p></div>
        <ul class="rows">${flat.slice(s.dpage*DP,s.dpage*DP+DP).map(([t,l,x])=>{const h=t!==last?`<li class="day">${t}<span>${many(l.length,'ride')}</span></li>`:'';last=t
          return h+`<li><button data-ride="${x.id}" aria-pressed="${s.ride===x.id}"><span>${hm(x.from)} to ${x.to?hm(x.to):'<span class="now">now</span>'}</span><b>${km(x.km)}</b><small>${s.rider!==null?part(x.from):x.name}</small><small>${hrs(x.work)} worked</small>${s.ride===x.id?`<span class="facts"><span><b>${x.stops}</b> stops</span><span><b>${x.rest}</b> min break</span><span><b>${(x.km*.6214).toFixed(1)}</b> miles</span></span>`:''}</button></li>`}).join('')||'<li class="none">No rides in this period.</li>'}</ul>
        ${dp>1?`<div class="pager"><button data-dp="-1" ${s.dpage?'':'disabled'}>Newer</button><span>${s.dpage*DP+1} to ${Math.min(flat.length,(s.dpage+1)*DP)} of ${flat.length}</span><button data-dp="1" ${s.dpage<dp-1?'':'disabled'}>Older</button></div>`:''}`
    }
    const line=(x,c,w,o)=>`<path d="M${x.path.map(p=>p.join(' ')).join('L')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-opacity="${o}" stroke-linejoin="round" stroke-linecap="round"/>`
    const chosen=mine.find(x=>x.id===s.ride), bg=open?(chosen?mine.filter(x=>x!==chosen):[]):inPeriod, main=chosen?[chosen]:mine
    const end=x=>{const [px,py]=x.path.at(-1);return x.to?`<circle cx="${px}" cy="${py}" r="6" fill="#101A15" stroke="#fff" stroke-width="2"/>`:`<circle cx="${px}" cy="${py}" r="10" fill="#0E9F5B" stroke="#fff" stroke-width="3"/><rect x="${px+15}" y="${py-14}" width="${22+x.name.length*8}" height="28" rx="14" fill="#fff"/><text x="${px+26}" y="${py+5}" font-size="13" font-weight="600">${x.name}</text>`}
    $('.map').setAttribute('viewBox',phone?'-90 60 900 440':'-420 -60 1500 750'); $('.map').setAttribute('preserveAspectRatio','xMidYMid slice')
    $('.map').innerHTML=ROADS+bg.map(x=>line(x,'#1D4ED8',4,open?.18:Math.max(.12,.5-inPeriod.length/400))).join('')+main.map(x=>line(x,'#fff',9,1)+line(x,'#1D4ED8',5,1)).join('')+(open?main:inPeriod.filter(x=>!x.to)).map(end).join('')
  }
  el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset
    if(d.g)Object.assign(s,{group:d.g,rider:null,day:null,ride:null,page:0});if(d.p)Object.assign(s,{period:+d.p,page:0,dpage:0,ride:null})
    if(d.pg)s.page+=+d.pg;if(d.dp)s.dpage+=+d.dp;if(d.r)Object.assign(s,{rider:s.rider===+d.r?null:+d.r,ride:null,dpage:0});if(d.d)Object.assign(s,{day:s.day===+d.d?null:+d.d,ride:null,dpage:0})
    if(d.ride)s.ride=s.ride===+d.ride?null:+d.ride;if('close' in d)Object.assign(s,{rider:null,day:null,ride:null});draw()})
  el.addEventListener('input',e=>{if(e.target.matches('.find')){s.q=e.target.value;s.page=0;s.rider=null;s.day=null;s.ride=null;draw()}})
  draw()
}
mount(document.querySelector('#desk'),false);mount(document.querySelector('#p1'),true);mount(document.querySelector('#p2'),true,{rider:0,period:3});mount(document.querySelector('#p3'),true,{group:'day',period:3})
'''
(HERE / 'demo.html').write_text(f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Demo page mock</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400..700&display=swap"><style>{CSS}</style></head><body><main><h1>Demo page with many riders</h1>
<p>A clickable mock with 24 made-up riders over 14 days, on a drawn map. Choose a rider, then a ride. Try By day, the periods, the search and the page buttons.</p>
<div class="wide" id="desk"></div><h2>On a phone</h2><p style="color:var(--mut)">The riders, one rider's rides, and the days. Also clickable.</p><div class="phones"><div class="phone" id="p1"></div><div class="phone" id="p2"></div><div class="phone" id="p3"></div></div></main>
<script>const ROADS=`{ROADS}`,LOGO=`{LOGO}`;{JS}</script></body></html>''', encoding='utf-8', newline='\n')
