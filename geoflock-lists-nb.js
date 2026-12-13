/* GeoFlock: "Countries with 8 or more neighbours" list (Trivia › Lists › Position).
   The map is hidden until a country is named; then it shows that country with its land neighbours. Tapping any named
   country in the answer list shows it instead.
   Counts are distinct land neighbours, sovereign states only (Kosovo counted for Serbia), as in Wikipedia's
   "List of countries and territories by number of land borders" (from the CIA World Factbook): borders across lakes
   and rivers count; Saudi Arabia's border with Bahrain is the border post on the King Fahd Causeway. */
(function(){
if(typeof LIST_DATA==="undefined"||typeof renderListPlay!=="function")return;
const ID="p-8neighbours";
const NB={
 cn:"af bt in kz kp kg la mn mm np pk ru tj vn",
 ru:"az by cn ee fi ge kz kp lv lt mn no pl ua",
 br:"ar bo co fr gy py pe sr uy ve",
 cd:"ao bi cf cg rw ss tz ug zm",
 de:"at be cz dk fr lu nl pl ch",
 at:"cz de hu it li sk si ch",
 fr:"ad be de it lu mc es ch",
 rs:"ba bg hr hu xk me mk ro",
 sa:"bh iq jo kw om qa ae ye",
 tz:"bi cd ke mw mz rw ug zm",
 tr:"am az bg ge gr ir iq sy",
 zm:"ao bw cd mw mz na tz zw"};
const ORDER="cn ru br cd de at fr rs sa tz tr zm".split(" ");
const VALS={cn:"14",ru:"14",br:"10",cd:"9",de:"9",at:"8",fr:"8 (11 with overseas France)",rs:"8 (with Kosovo)",sa:"8",tz:"8",tr:"8",zm:"8"};
const a=ORDER.filter(c=>typeof COUNTRY_BY_CODE==="undefined"||COUNTRY_BY_CODE[c]);
const L={sec:"Position",id:ID,t:"Countries with 8 or more neighbours",d:3,a,more:1,rk:1,v:{},nbMap:1,
 note:"Counting distinct land neighbours. Borders across lakes and rivers count; Saudi Arabia's eighth is Bahrain, at the border post on the King Fahd Causeway. Kosovo is counted for Serbia. France has 8 in Europe and 11 with French Guiana (Brazil, Suriname) and Saint Martin (the Netherlands). Name a country to see it on the map with its neighbours. Source: Wikipedia, List of countries and territories by number of land borders (CIA World Factbook)."};
a.forEach(c=>L.v[c]=VALS[c]);
const i0=LIST_DATA.findIndex(x=>x.id===ID);if(i0<0)LIST_DATA.push(L);else LIST_DATA[i0]=L;
try{LIST_BY_ID[ID]=L}catch(e){}
/* keep each map's pan/zoom handle so the map can be framed on the chosen country */
if(typeof attachMapPanZoom==="function"&&!attachMapPanZoom._gfNb){const _a=attachMapPanZoom;attachMapPanZoom=function(w){const r=_a.apply(this,arguments);try{if(w)w._pz=r}catch(e){}return r};attachMapPanZoom._gfNb=1}
const nbOf=c=>(NB[c]||"").split(" ").filter(Boolean);
const _r=renderListPlay;
renderListPlay=function(v){const r=_r.apply(this,arguments);try{const run=lsRun;if(!run||run.id!==ID)return r;
 const wrap=document.getElementById("lsMapWrap");if(!wrap)return r;
 const shown=c=>run.found.includes(c)||run.revealed;
 /* a newly named country is shown straight away; otherwise the one last tapped stays */
 if(run._nbN!==run.found.length){run._nbN=run.found.length;run._nbSel=run.found[run.found.length-1]||run._nbSel}
 let sel=run._nbSel&&shown(run._nbSel)?run._nbSel:run.found[run.found.length-1]||(run.revealed?a[0]:null);
 run._nbSel=sel;
 /* tap a named country in the list to show it */
 document.querySelectorAll(".ls-play .ls-slots .ls-slot").forEach((li,i)=>{const c=a[i];if(!c||!shown(c))return;li.classList.add("lsnb-pick");if(c===sel)li.classList.add("lsnb-on");li.title="Show "+(COUNTRY_BY_CODE[c]?COUNTRY_BY_CODE[c].n:c)+" and its neighbours on the map";
  li.onclick=()=>{run._nbSel=c;renderListPlay(v)}});
 if(!sel){wrap.style.display="none";return r}
 wrap.style.display="";
 const svg=wrap.querySelector("svg");if(!svg)return r;
 svg.querySelectorAll("path.correct,path.wrong,path.ls-missed,path.lsnb-sel,path.lsnb-n").forEach(p=>p.classList.remove("correct","wrong","ls-missed","lsnb-sel","lsnb-n"));
 const els=code=>{const out=[...svg.querySelectorAll('path[id="'+code.toUpperCase()+'"]')];try{(piecesByAnswerCode()[code]||[]).forEach(pc=>{const el=svg.querySelector('path[id="'+pc+'"]');if(el)out.push(el)})}catch(e){}return out};
 const nb=nbOf(sel);els(sel).forEach(p=>p.classList.add("lsnb-sel"));nb.forEach(c=>els(c).forEach(p=>p.classList.add("lsnb-n")));
 let key=wrap.parentNode.querySelector(".lsnb-key");if(!key){key=document.createElement("div");key.className="lsnb-key";wrap.insertAdjacentElement("beforebegin",key)}
 const nm=c=>COUNTRY_BY_CODE[c]?COUNTRY_BY_CODE[c].n:c.toUpperCase();
 key.innerHTML='<span><span class="lsnb-sw sel"></span> <b>'+escapeHtml(nm(sel))+'</b></span><span><span class="lsnb-sw n"></span> its '+nb.length+' neighbours: '+escapeHtml(nb.map(nm).join(", "))+'</span>';
 if(wrap._nbFramed!==sel&&wrap._pz){const bxs=[sel].concat(nb).map(c=>typeof COUNTRY_BBOX!=="undefined"&&COUNTRY_BBOX[c]).filter(Boolean);const bb=bxs.length?bxs.reduce((u,x)=>[Math.min(u[0],x[0]),Math.min(u[1],x[1]),Math.max(u[2],x[2]),Math.max(u[3],x[3])],[...bxs[0]]):null;if(bb){wrap._pz.setBox(clampBoxStatic(boxFromBounds(bb,.25)));wrap._nbFramed=sel}}
 }catch(e){console.error(e)}return r};
const css=document.createElement("style");css.textContent=`
.ls-map svg path.lsnb-sel{ fill:var(--green,#2f9e6a) !important; }
.ls-map svg path.lsnb-n{ fill:#f2b24c !important; }
.lsnb-key{ display:flex; flex-wrap:wrap; align-items:center; gap:6px; max-width:820px; margin:8px auto 2px; font-size:13.5px; line-height:1.4; }
.lsnb-sw{ display:inline-block; width:12px; height:12px; border-radius:3px; } .lsnb-sw.sel{ background:var(--green,#2f9e6a); } .lsnb-sw.n{ background:#f2b24c; }
.lsnb-key>span{ margin-right:10px; }
.ls-slot.lsnb-pick{ cursor:pointer; } .ls-slot.lsnb-on{ outline:2px solid var(--green,#2f9e6a); outline-offset:1px; border-radius:10px; }
`;document.head.appendChild(css);
})();
