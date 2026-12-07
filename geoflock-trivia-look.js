/* GeoFlock trivia look.
   - Trivia page: a streak and progress strip at the top, a featured
     "Surprising geography" quiz (the sourced questions marked aha:1 in
     geoflock-trivia-aha.js) with category chips, and a calmer order of the
     sections below it (quick play first, the long tools further down).
   - Question card: an Easy / Medium / Hard label, a running streak in the
     top bar, a short animation on right and wrong answers, a "Source" line
     under the explanation, and a small globe that shows where the answer is.
   Streaks live in stats.trivia.look, next to the existing trivia progress. */
(function(){
if(typeof renderTriviaHome!=="function"||typeof renderTriviaPlay!=="function"||typeof triviaRecord!=="function")return;

const esc=s=>typeof escapeHtml==="function"?escapeHtml(String(s)):String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const today=()=>typeof todayKey==="function"?todayKey():new Date().toISOString().slice(0,10);
const dayBefore=k=>{const d=new Date(k+"T12:00:00");d.setDate(d.getDate()-1);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};

function look(){
  const st=triviaState();
  const L=st.look&&typeof st.look==="object"?st.look:(st.look={});
  ["cur","best","n","ok","lost"].forEach(k=>{if(typeof L[k]!=="number")L[k]=0});
  if(!L.days||typeof L.days!=="object")L.days={};
  return L;
}
function dayStreak(L){
  let k=today();if(!L.days[k])k=dayBefore(k);
  let n=0;while(L.days[k]){n++;k=dayBefore(k)}
  return n;
}

/* ---------- streak bookkeeping ---------- */
{const _r=triviaRecord;triviaRecord=function(q,r){
  const out=_r.apply(this,arguments);
  try{
    const L=look();L.n++;L.ok+=Math.max(0,Math.min(1,+r||0));
    if(r===1){L.cur++;L.lost=0;if(L.cur>L.best)L.best=L.cur}
    else{L.lost=L.cur;L.cur=0}
    const k=today();L.days[k]=(L.days[k]||0)+1;
    const ks=Object.keys(L.days).sort();if(ks.length>90)ks.slice(0,ks.length-90).forEach(x=>delete L.days[x]);
    if(typeof saveStats==="function")saveStats();
  }catch(e){}
  return out;
}}

/* ---------- featured quiz ---------- */
const AHA_CATS=[
  {id:"all",n:"Everything",m:()=>true},
  {id:"mind",n:"Map mind-benders",m:q=>q.s==="geo"&&q.b==="location"},
  {id:"city",n:"Cities & people",m:q=>q.s==="geo"&&(q.b==="cities"||q.b==="population"||q.b==="size")},
  {id:"nature",n:"Nature & climate",m:q=>q.s==="nature"},
  {id:"names",n:"Names & languages",m:q=>q.s==="words"},
  {id:"world",n:"Borders & politics",m:q=>!(q.s==="nature"||q.s==="words"||(q.s==="geo"&&q.b!=="borders"))}
];
const ahaPool=()=>TRIVIA_Q.filter(q=>q.aha);
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function ahaStart(){
  const L=look(),st=triviaState();
  const cat=AHA_CATS.find(c=>c.id===L.ahaCat)||AHA_CATS[0];
  const pool=ahaPool().filter(cat.m);if(!pool.length)return;
  const fresh=shuffle(pool.filter(q=>!st.hist[q.id]));
  const missed=shuffle(pool.filter(q=>st.hist[q.id]&&st.hist[q.id].w));
  const rest=shuffle(pool.filter(q=>st.hist[q.id]&&!st.hist[q.id].w));
  const qs=fresh.concat(missed,rest).slice(0,Math.min(L.ahaN||10,pool.length));
  /* ease in: the easier half first, then the rest */
  qs.sort((a,b)=>(a.d>3)-(b.d>3));
  triviaStart(qs);
}

function dashHTML(){
  const L=look(),st=triviaState();
  const ds=dayStreak(L),acc=L.n?Math.round(L.ok/L.n*100):null;
  const total=typeof TV_COUNTED_TOTAL==="number"?TV_COUNTED_TOTAL:TRIVIA_Q.length;
  const seen=Object.keys(st.hist).length;
  const pct=Math.min(100,seen/Math.max(1,total)*100);
  const playedToday=!!L.days[today()];
  const tile=(ico,val,lab,cls)=>'<div class="tvl-stat'+(cls?" "+cls:"")+'"><span class="tvl-ico" aria-hidden="true">'+ico+'</span><span class="tvl-sv"><b>'+val+'</b><span>'+lab+'</span></span></div>';
  return '<section class="tvl-dash" aria-label="Your trivia progress">'+
    tile("🔥",ds,"day streak",ds&&!playedToday?"warn":ds?"hot":"")+
    tile("⚡",L.best,"best run")+
    tile("🎯",acc==null?"–":acc+"%","right answers")+
    '<div class="tvl-stat tvl-prog"><div class="tvl-progtop"><b>'+seen.toLocaleString()+'</b><span>of '+total.toLocaleString()+' questions seen</span></div><div class="tvl-bar"><i style="width:'+pct.toFixed(1)+'%"></i></div>'+
    '<span class="tvl-hint">'+(ds&&!playedToday?"Answer one question today to keep your streak":L.cur>=2?"You are on "+L.cur+" in a row":"One question a day builds a streak")+'</span></div>'+
  '</section>';
}
function ahaHTML(){
  const L=look(),st=triviaState(),pool=ahaPool();
  if(!pool.length)return"";
  const seen=pool.filter(q=>st.hist[q.id]).length;
  const cur=L.ahaCat||"all",n=L.ahaN||10;
  const chips=AHA_CATS.map(c=>{const k=pool.filter(c.m).length;return k?'<button type="button" class="tvl-chip'+(c.id===cur?" on":"")+'" data-ahacat="'+c.id+'">'+esc(c.n)+' <small>'+k+'</small></button>':""}).join("");
  return '<section class="tvl-aha">'+
    '<div class="tvl-ahatxt"><span class="tvl-kicker">Featured quiz</span><h2>Surprising geography</h2>'+
    '<p>Facts that catch out even keen map readers. Every answer comes with a short explanation and the source it was checked against.</p>'+
    '<div class="tvl-chips" role="group" aria-label="Category">'+chips+'</div>'+
    '<div class="tvl-ahago"><button type="button" class="tv-go" id="tvlAhaGo">▶ Play '+n+' questions</button>'+
    '<span class="tvh-seg" role="group" aria-label="Length">'+[10,20].map(k=>'<button type="button" data-ahan="'+k+'" class="'+(k===n?"on":"")+'">'+k+'</button>').join("")+'</span>'+
    '<span class="tvl-seen">'+seen+' of '+pool.length+' seen</span></div></div>'+
    '<div class="tvl-ahaart" aria-hidden="true">'+globeSVG(["is","gl","cl","au","za"],[-20,-25,0],150,true)+'</div>'+
  '</section>';
}

function decorateHome(){
  const v=document.getElementById("triviaView");if(!v)return;
  const w=v.querySelector(".tv-wrap.tvh");if(!w||w.querySelector(".tvl-dash"))return;
  const hero=w.querySelector(".tvh-hero");if(!hero)return;
  w.classList.add("tvl-home");
  hero.insertAdjacentHTML("beforebegin",dashHTML()+ahaHTML());
  /* quick play first; the search builder and the level panel move below the quiz list */
  const startLv=w.querySelector("#tvStartLv");if(startLv)hero.after(startLv);
  const tail=w.querySelector(".pr-moved")||w.querySelector("#gfRegTrivia");
  const build=w.querySelector("#tmBuild"),nerd=w.querySelector(".tv-nerd");
  [build,nerd].forEach(el=>{if(!el)return;if(tail)w.insertBefore(el,tail);else w.appendChild(el)});
  if(build&&!w.querySelector(".tvl-buildh")){build.insertAdjacentHTML("beforebegin",'<h2 class="tvh-h tvl-buildh">Make your own</h2>')}
  const rr=()=>{try{renderTriviaView()}catch(e){renderTriviaHome()}};
  w.querySelectorAll("[data-ahacat]").forEach(b=>b.onclick=()=>{look().ahaCat=b.dataset.ahacat;saveStats();rr()});
  w.querySelectorAll("[data-ahan]").forEach(b=>b.onclick=()=>{look().ahaN=+b.dataset.ahan;saveStats();rr()});
  const go=w.querySelector("#tvlAhaGo");if(go)go.onclick=ahaStart;
}
{const _h=renderTriviaHome;renderTriviaHome=function(){const r=_h.apply(this,arguments);try{decorateHome()}catch(e){console.error(e)}return r}}

/* ---------- small globe ---------- */
let FEAT=null;
function feats(){
  if(FEAT)return FEAT;
  if(typeof projFeatures!=="function"||typeof d3==="undefined")return null;
  const m={};projFeatures().forEach(f=>{const c=f.properties&&f.properties.c;if(c&&f.geometry)(m[c]||(m[c]=[])).push(f)});
  return FEAT={list:projFeatures().filter(f=>f.geometry),by:m};
}
function globeSVG(codes,rot,size,deco){
  const F=feats();if(!F)return"";
  const hit=codes.flatMap(c=>F.by[c]||[]);
  if(!rot){
    if(!hit.length)return"";
    const ct=d3.geoCentroid({type:"FeatureCollection",features:hit.length>1?hit:hit});
    rot=[-ct[0],-Math.max(-60,Math.min(60,ct[1])),0];
  }
  const s=size||120,p=d3.geoOrthographic().scale(s/2-3).translate([s/2,s/2]).rotate(rot).clipAngle(90),path=d3.geoPath(p);
  const set=new Set(codes);let land="",on="",dots="";
  F.list.forEach(f=>{const d=path(f);if(!d)return;if(set.has(f.properties.c))on+=d;else land+=d});
  hit.forEach(f=>{const b=path.bounds(f);if(!isFinite(b[0][0]))return;if((b[1][0]-b[0][0])<5&&(b[1][1]-b[0][1])<5){const c=p(d3.geoCentroid(f));if(c)dots+='<circle cx="'+c[0].toFixed(1)+'" cy="'+c[1].toFixed(1)+'" r="4.5"/>'}});
  const grat=path(d3.geoGraticule10());
  return '<svg class="tvl-globe'+(deco?" deco":"")+'" viewBox="0 0 '+s+' '+s+'" width="'+s+'" height="'+s+'" role="img" aria-label="Globe">'+
    '<circle class="g-sea" cx="'+s/2+'" cy="'+s/2+'" r="'+(s/2-3)+'"/><path class="g-grat" d="'+grat+'"/><path class="g-land" d="'+land+'"/><path class="g-on" d="'+on+'"/><g class="g-dot">'+dots+'</g>'+
    '<circle class="g-rim" cx="'+s/2+'" cy="'+s/2+'" r="'+(s/2-3)+'"/></svg>';
}
function answerCodes(q){
  if(q.x){const k=q.kc;return (Array.isArray(k)?k:k?String(k).split(/[ ,]+/):[]).filter(Boolean)}
  if(q.s==="identify"&&q.k==="loc")return[];
  return Array.isArray(q.a)?q.a.filter(c=>/^[a-z]{2}$/.test(c)):[];
}
const nameOf=c=>(typeof tvCountryName==="function"?tvCountryName(c):c);

/* ---------- question card ---------- */
const DIFF=["","Easy","Easy","Medium","Hard","Expert"];
let animKey="";
function decoratePlay(){
  const v=document.getElementById("triviaView");if(!v||!trivia.run)return;
  const run=trivia.run,it=run.items[run.idx];if(!it)return;const q=it.q;
  const wrap=v.querySelector(".tv-wrap.tv-play");if(!wrap)return;
  wrap.classList.add("tvl-play");
  const L=look();
  const bar=wrap.querySelector(".tv-bar");
  if(bar&&!bar.querySelector(".tvl-streak")){
    const quit=bar.querySelector("#tvQuit");
    const html='<span class="tvl-streak'+(L.cur>=2?" on":"")+'" title="Right answers in a row">🔥 <b>'+L.cur+'</b></span>';
    quit?quit.insertAdjacentHTML("beforebegin",html):bar.insertAdjacentHTML("beforeend",html);
  }
  const meta=wrap.querySelector(".tv-card-meta");
  if(meta&&!meta.querySelector(".tvl-diff")){
    const d=Math.max(1,Math.min(5,Math.round(typeof tvDiff==="function"?tvDiff(q):q.d||1)));
    const dots=meta.querySelector(".tv-dots");
    const lab='<span class="tvl-diff d'+d+'">'+DIFF[d]+'</span>';
    dots?dots.insertAdjacentHTML("beforebegin",lab):meta.insertAdjacentHTML("beforeend",lab);
    if(q.aha){const first=meta.firstElementChild;if(first)first.insertAdjacentHTML("afterbegin",'<span class="tvl-badge">Surprising</span>')}
  }
  if(!trivia.answered)return;
  const res=wrap.querySelector(".tv-result");if(!res||res.dataset.tvl)return;
  res.dataset.tvl="1";
  const key=run.idx+":"+q.id+":"+run.items.length+":"+(run.startLevel||0);
  if(key!==animKey){animKey=key;res.classList.add("tvl-anim");const card=wrap.querySelector(".tv-qcard");if(card)card.classList.add(it.r===1?"tvl-cok":it.r>0?"tvl-chalf":"tvl-cbad")}
  const verdict=res.querySelector(".tv-verdict");
  if(verdict){
    if(it.r===1&&L.cur>=2)verdict.insertAdjacentHTML("beforeend",'<span class="tvl-run">🔥 '+L.cur+' in a row'+(L.cur===L.best&&L.cur>=5?" · new best":"")+'</span>');
    else if(it.r!==1&&L.lost>=3)verdict.insertAdjacentHTML("beforeend",'<span class="tvl-run lost">Run of '+L.lost+' ended</span>');
  }
  const why=res.querySelector(".tv-why");
  if(q.src){const s='<div class="tvl-src">Source: '+esc(q.src)+'</div>';why?why.insertAdjacentHTML("beforeend",s):res.insertAdjacentHTML("beforeend",s)}
  const codes=answerCodes(q);
  if(codes.length&&codes.length<=6){
    const g=globeSVG(codes);
    if(g){
      const names=codes.map(nameOf);
      const fig='<figure class="tvl-where">'+g+'<figcaption><span class="tv-lab">Where</span>'+esc(names.join(", "))+'</figcaption></figure>';
      if(why){why.classList.add("tvl-whyg");why.insertAdjacentHTML("afterbegin",fig)}
      else res.insertAdjacentHTML("beforeend",'<div class="tv-why tvl-whyg">'+fig+'</div>');
    }
  }
}
{const _p=renderTriviaPlay;renderTriviaPlay=function(){const r=_p.apply(this,arguments);try{decoratePlay()}catch(e){console.error(e)}return r}}

/* ---------- styles ---------- */
const css=`
.tvl-dash{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) minmax(0,2fr);gap:10px;margin:4px 0 14px}
.tvl-stat{background:rgba(255,255,255,.88);border-radius:20px;padding:10px 14px;box-shadow:0 6px 22px rgba(20,40,70,.08);display:flex;align-items:center;gap:10px;min-width:0;color:var(--navy-deep,#14254a)}
.tvl-sv{display:flex;flex-direction:column;min-width:0}
.tvl-stat b{font-size:24px;line-height:1.05;font-weight:800;font-variant-numeric:tabular-nums}
.tvl-sv>span,.tvl-progtop span{font-size:12px;opacity:.75;font-weight:600;line-height:1.2}
.tvl-ico{font-size:22px;line-height:1;flex:none;width:40px;height:40px;border-radius:14px;display:grid;place-items:center;background:rgba(232,112,26,.12)}
.tvl-stat.hot b{color:#e8701a}
.tvl-stat.warn{box-shadow:0 0 0 2px rgba(232,112,26,.55),0 6px 22px rgba(20,40,70,.08)}
.tvl-prog{flex-direction:column;align-items:stretch;justify-content:center;gap:0}
.tvl-progtop{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.tvl-bar{width:100%;height:10px;border-radius:999px;background:rgba(20,40,70,.1);overflow:hidden;margin:6px 0 4px}
.tvl-bar i{display:block;height:100%;min-width:6px;border-radius:999px;background:linear-gradient(90deg,#f0a35a,#e8701a)}
.tvl-hint{font-size:12px!important;opacity:.75}
.tvl-aha{position:relative;display:flex;align-items:center;gap:18px;margin:0 0 14px;padding:20px 22px;border-radius:24px;overflow:hidden;color:#fff;
  background:radial-gradient(120% 140% at 100% 0%,#3d5bd1 0%,#24308a 45%,#141a4e 100%);box-shadow:0 10px 30px rgba(20,30,90,.25)}
.tvl-aha::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.55;
  background-image:radial-gradient(1.2px 1.2px at 12% 22%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 34% 70%,#fff 50%,transparent 51%),radial-gradient(1.4px 1.4px at 58% 18%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 76% 82%,#fff 50%,transparent 51%),radial-gradient(1.2px 1.2px at 90% 40%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 46% 46%,#fff 50%,transparent 51%)}
.tvl-ahatxt{position:relative;flex:1;min-width:0}
.tvl-kicker{display:inline-block;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#ffd08a}
.tvl-aha h2{margin:2px 0 4px;font-size:26px;line-height:1.15;color:#fff}
.tvl-aha p{margin:0 0 12px;font-size:14px;line-height:1.45;opacity:.88;max-width:560px}
.tvl-chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}
.tvl-chip{border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.1);color:#fff;border-radius:999px;padding:5px 11px;font:600 12.5px inherit;font-family:inherit;cursor:pointer}
.tvl-chip small{opacity:.7;font-weight:700;margin-left:2px}
.tvl-chip:hover{background:rgba(255,255,255,.2)}
.tvl-chip.on{background:#fff;color:#1d2a78;border-color:#fff}
.tvl-ahago{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px}
.tvl-ahago .tvh-seg{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.28);color:#fff}
.tvl-seen{font-size:12.5px;opacity:.75;font-weight:600}
.tvl-ahaart{position:relative;flex:none}
.tvl-globe .g-sea{fill:#cfe6f7}.tvl-globe .g-grat{fill:none;stroke:rgba(40,80,120,.18);stroke-width:.6}
.tvl-globe .g-land{fill:#a9c9a4;stroke:#fff;stroke-width:.35}.tvl-globe .g-on{fill:#e8701a;stroke:#fff;stroke-width:.5}
.tvl-globe .g-dot circle{fill:none;stroke:#e8701a;stroke-width:2}.tvl-globe .g-rim{fill:none;stroke:rgba(20,40,70,.25);stroke-width:1}
.tvl-globe.deco .g-sea{fill:#2c4fb8}.tvl-globe.deco .g-land{fill:#6f8fe8;stroke:none}.tvl-globe.deco .g-grat{stroke:rgba(255,255,255,.14)}
.tvl-globe.deco .g-on{fill:#ffb35c;stroke:none}.tvl-globe.deco .g-rim{stroke:rgba(255,255,255,.4)}
.tvl-globe.deco{filter:drop-shadow(0 0 22px rgba(120,160,255,.45));animation:tvlFloat 6s ease-in-out infinite}
@keyframes tvlFloat{50%{transform:translateY(-5px)}}
.tvl-buildh{margin-top:18px}
/* question card */
.tvl-play .tv-card-meta{display:flex;align-items:center;gap:8px}
.tvl-play .tv-card-meta>span:first-child{flex:1;min-width:0}
.tvl-diff{font-size:10.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.6);color:var(--td,#14837b)}
.tvl-diff.d4{color:#b5551a}.tvl-diff.d5{color:#a3245a}
.tvl-badge{display:inline-block;margin-right:8px;padding:1px 8px;border-radius:999px;background:#24308a;color:#ffd08a;font-size:10px;font-weight:800;letter-spacing:.06em;vertical-align:1px}
.tvl-streak{display:inline-flex;align-items:center;gap:3px;padding:3px 10px;border-radius:999px;font-size:13px;background:rgba(255,255,255,.5);opacity:.55;transition:opacity .2s}
.tvl-streak.on{opacity:1;background:#fff1e0;color:#b5551a;box-shadow:0 0 0 1px rgba(232,112,26,.35)}
.tvl-run{display:inline-block;margin-left:10px;padding:2px 10px;border-radius:999px;background:#fff1e0;color:#b5551a;font:700 12.5px inherit;font-family:inherit;vertical-align:3px}
.tvl-run.lost{background:rgba(20,40,70,.08);color:inherit;opacity:.8}
.tvl-anim{animation:tvlIn .35s ease-out}
.tv-result.ok.tvl-anim{animation:tvlPop .45s cubic-bezier(.2,1.4,.4,1)}
.tv-result.bad.tvl-anim{animation:tvlShake .4s ease-in-out}
.tvl-cok{animation:tvlGlowOk 1s ease-out}.tvl-cbad{animation:tvlGlowBad 1s ease-out}
@keyframes tvlIn{from{opacity:0;transform:translateY(6px)}}
@keyframes tvlPop{0%{opacity:0;transform:scale(.94)}60%{transform:scale(1.015)}100%{transform:none}}
@keyframes tvlShake{0%,100%{transform:none}20%{transform:translateX(-7px)}40%{transform:translateX(6px)}60%{transform:translateX(-4px)}80%{transform:translateX(2px)}}
@keyframes tvlGlowOk{0%{box-shadow:0 0 0 0 rgba(59,160,100,.7)}100%{box-shadow:0 0 0 18px rgba(59,160,100,0)}}
@keyframes tvlGlowBad{0%{box-shadow:0 0 0 0 rgba(220,90,80,.6)}100%{box-shadow:0 0 0 18px rgba(220,90,80,0)}}
.tv-why.tvl-whyg{display:flow-root}
.tvl-where{float:right;margin:0 0 6px 14px;display:flex;flex-direction:column;align-items:center;gap:4px;max-width:140px}
.tvl-where .tvl-globe{width:96px;height:96px}
.tvl-where figcaption{font-size:12px;font-weight:700;text-align:center;line-height:1.25}
.tvl-where figcaption .tv-lab{display:block;font-size:10px;letter-spacing:.08em;text-transform:uppercase;opacity:.6}
.tv-xnote img{height:1.1em;width:auto;vertical-align:-3px;border-radius:2px;box-shadow:0 0 0 1px rgba(0,0,0,.12)}
.tvl-src{clear:both;margin-top:8px;padding-top:6px;border-top:1px dashed rgba(20,40,70,.18);font-size:12px;opacity:.75}
@media (prefers-reduced-motion:reduce){.tvl-anim,.tvl-cok,.tvl-cbad,.tvl-globe.deco{animation:none!important}}
/* night */
body.sky-night .tvl-stat,body.dark-theme .tvl-stat{background:rgba(30,34,60,.9);color:#e8ecff;box-shadow:0 6px 22px rgba(0,0,0,.25)}
body.sky-night .tvl-ico,body.dark-theme .tvl-ico{background:rgba(255,179,92,.14)}
body.sky-night .tvl-bar,body.dark-theme .tvl-bar{background:rgba(255,255,255,.12)}
body.sky-night .tvl-stat.hot b,body.dark-theme .tvl-stat.hot b{color:#ffb35c}
body.sky-night .tvl-aha,body.dark-theme .tvl-aha{box-shadow:0 0 0 1px rgba(160,180,255,.18),0 10px 30px rgba(0,0,0,.35)}
body.sky-night .tvl-diff,body.dark-theme .tvl-diff{background:rgba(255,255,255,.12);color:#cfe0ff}
body.sky-night .tvl-diff.d4,body.dark-theme .tvl-diff.d4{color:#ffbf86}body.sky-night .tvl-diff.d5,body.dark-theme .tvl-diff.d5{color:#ff9cc4}
body.sky-night .tvl-streak,body.dark-theme .tvl-streak{background:rgba(255,255,255,.1)}
body.sky-night .tvl-streak.on,body.dark-theme .tvl-streak.on,body.sky-night .tvl-run,body.dark-theme .tvl-run{background:rgba(255,160,80,.18);color:#ffc48e}
body.sky-night .tvl-run.lost,body.dark-theme .tvl-run.lost{background:rgba(255,255,255,.1);color:inherit}
body.sky-night .tvl-globe:not(.deco) .g-sea,body.dark-theme .tvl-globe:not(.deco) .g-sea{fill:#1f3a6e}
body.sky-night .tvl-globe:not(.deco) .g-land,body.dark-theme .tvl-globe:not(.deco) .g-land{fill:#5d7f6a;stroke:#1c2452}
body.sky-night .tvl-globe:not(.deco) .g-grat,body.dark-theme .tvl-globe:not(.deco) .g-grat{stroke:rgba(255,255,255,.1)}
body.sky-night .tvl-globe:not(.deco) .g-rim,body.dark-theme .tvl-globe:not(.deco) .g-rim{stroke:rgba(255,255,255,.25)}
body.sky-night .tvl-src,body.dark-theme .tvl-src{border-top-color:rgba(255,255,255,.18)}
body.sky-theme.sky-night .tv-qcard .tv-dots i.on{background:var(--tf)}
body.sky-night .tvl-play .tv-result,body.dark-theme .tvl-play .tv-result{background:rgba(22,28,62,.94);box-shadow:0 8px 26px rgba(0,0,0,.3)}
body.sky-night .tvl-play .tv-result.ok .tv-verdict,body.dark-theme .tvl-play .tv-result.ok .tv-verdict{color:#7fdca0}
body.sky-night .tvl-play .tv-result.bad .tv-verdict,body.dark-theme .tvl-play .tv-result.bad .tv-verdict{color:#ff9a8a}
body.sky-night .tvl-play .tv-result.half .tv-verdict,body.dark-theme .tvl-play .tv-result.half .tv-verdict{color:#f3c56e}
/* phone */
@media (max-width:720px){
  .tvl-dash{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  .tvl-prog{grid-column:1/-1}
  .tvl-stat{padding:8px 10px;border-radius:16px;flex-direction:column;align-items:flex-start;gap:4px}
  .tvl-ico{width:30px;height:30px;font-size:17px;border-radius:10px}
  .tvl-stat b{font-size:20px}
  .tvl-aha{padding:16px;border-radius:20px}
  .tvl-aha h2{font-size:22px}
  .tvl-ahaart{position:absolute;right:-34px;top:-30px;opacity:.5}
  .tvl-ahaart .tvl-globe{width:120px;height:120px}
  .tvl-kicker,.tvl-aha h2{padding-right:70px}
  .tvl-chips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin:0 -16px 12px;padding:0 16px}
  .tvl-chips::-webkit-scrollbar{display:none}
  .tvl-chip{flex:none}
  .tvl-play .tv-bar{flex-wrap:wrap}
  .tvl-where{max-width:104px;margin-left:10px}
  .tvl-where .tvl-globe{width:88px;height:88px}
  .tvl-run{display:table;margin:6px 0 0}
}`;
const st=document.createElement("style");st.id="tvlStyle";st.textContent=css;document.head.appendChild(st);
window.GF_TRIVIA_LOOK={ahaStart,globeSVG};
try{const v=document.getElementById("triviaView");if(v&&v.offsetParent&&trivia&&trivia.view!=="play")renderTriviaHome()}catch(e){}
})();
