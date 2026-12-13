/* GeoFlock: river lines as sharp as the screen needs, at every zoom.
   - The map's own big rivers (the 82 built-in lines: Nile, Rhine, Amazon…) were drawn from one coarse line, a point every
     15-20 km, so zoomed in they showed long straight steps. Once you zoom in (about 1.6x on the globe), the same rivers are
     drawn from Natural Earth's 1:10m river centre lines instead (a point every 2-3 km), simplified to what the screen needs
     at each zoom (Douglas-Peucker, kept under about a third of a pixel), worked out per river only when it is on show and
     kept. Zoomed out, the built-in line is used as before. Hovering a river uses the same line that is drawn.
   - geoflock-detail.js draws these sharp lines (not the first, coarse detail tiles) for the big rivers up to tile level 5.
   - Tour lines that trace a river (kind "river": the Jordan from the Sea of Galilee to the Dead Sea, the Colorado, the
     Rio Grande, the Nile, the Yangtze…) were hand-placed with a few points; they are drawn along the same Natural Earth river,
     matched to the hand line offline (the hand line's own ends are kept).
   Data: geoflock-rivers10m.json (about 310 KB, 190 KB gzipped), fetched only when first needed (zoomed in, or a tour opens),
   made from Natural Earth 1:10m "rivers_lake_centerlines" with its Europe and North America supplements
   (https://www.naturalearthdata.com/, public domain), clipped to each built-in river's course; points in encoded-polyline
   form at 1e-4 degree. Format: {r:{name:[line,…]}, t:{"lon,lat;lon,lat;…" (the hand line, 2 decimals): line}}. */
(function(){
"use strict";
const URL="geoflock-rivers10m.json?v=1";
let DATA=null,LOADP=null;const R10=new Map(),TOUR=new Map();
function dec(s){const out=[];let i=0,x=0,y=0;while(i<s.length){for(let k=0;k<2;k++){let r=0,sh=0,b;do{b=s.charCodeAt(i++)-63;r|=(b&31)<<sh;sh+=5}while(b>=32);const d=(r&1)?~(r>>1):(r>>1);if(k===0)x+=d;else y+=d}out.push([x/1e4,y/1e4])}return out}
const ready=()=>!!DATA;
function load(){if(LOADP)return LOADP;LOADP=fetch(URL).then(r=>r.ok?r.json():null).then(j=>{if(!j)return;
  /* decoded a river at a time when first used (see lines()); the tour lines are small and decoded now */
  Object.keys(j.r||{}).forEach(n=>R10.set(n,{enc:j.r[n],ls:null,lv:{}}));Object.keys(j.t||{}).forEach(k=>TOUR.set(k,{enc:j.t[k],c:null}));DATA=j;
  window._gfRivV=(window._gfRivV||0)+1;redrawAll()}).catch(e=>{console.error("rivers10m",e);LOADP=null});return LOADP}
function redrawAll(){try{VIEWS.forEach(g=>{try{(g.request||g.render).call(g)}catch(e){}})}catch(e){}
 try{if(typeof ps!=="undefined"&&ps){if(ps.mode==="globe"&&ps.g)(ps.g.request||ps.g.render).call(ps.g);else if(typeof psDrawFlat==="function")psDrawFlat()}}catch(e){}}
const VIEWS=new Set(),ST={last:0,max:0,n:0,sum:0};/* time spent choosing lines, per frame (for checking) */

/* ---------- Douglas-Peucker in degrees (longitude scaled by the river's latitude) ---------- */
function simplify(l,tol,cx){if(tol<=0||l.length<3)return l;const n=l.length,keep=new Uint8Array(n);keep[0]=keep[n-1]=1;const st=[[0,n-1]],t2=tol*tol;
 while(st.length){const[a,b]=st.pop();if(b-a<2)continue;const ax=l[a][0]*cx,ay=l[a][1],bx=l[b][0]*cx,by=l[b][1],vx=bx-ax,vy=by-ay,L2=vx*vx+vy*vy||1e-18;let md=-1,mi=-1;
  for(let i=a+1;i<b;i++){const px=l[i][0]*cx-ax,py=l[i][1]-ay;let u=(px*vx+py*vy)/L2;u=u<0?0:u>1?1:u;const dx=px-u*vx,dy=py-u*vy,d=dx*dx+dy*dy;if(d>md){md=d;mi=i}}
  if(md>t2){keep[mi]=1;st.push([a,mi],[mi,b])}}
 const o=[];for(let i=0;i<n;i++)if(keep[i])o.push(l[i]);return o}
/* the sharp line of a river at a level (cached); null when there is none */
const LV=[.03,.012,.005,.002,0];
function lines(n,k){const E=R10.get(n);if(!E)return null;if(!E.ls){E.ls=E.enc.map(dec);let s=0,c=0;E.ls.forEach(l=>l.forEach(p=>{s+=p[1];c++}));E.cx=Math.cos((c?s/c:0)*Math.PI/180)}
 return E.lv[k]||(E.lv[k]=E.ls.map(l=>simplify(l,LV[k],E.cx)).filter(l=>l.length>1))}
/* the level a view needs: the simplification kept under about a third of a pixel at the middle of the view (null: the built-in line will do) */
function level(g){let dpp=null;try{const P=g.projection(),sz=g.size(),a=P.invert([sz.w/2,sz.h/2]),b=P.invert([sz.w/2+10,sz.h/2]);if(a&&b&&isFinite(a[0])&&isFinite(b[0]))dpp=d3.geoDistance(a,b)*180/Math.PI/10}catch(e){}
 if(!(dpp>0))dpp=.15/Math.max(1,g.zoom||1);const tol=dpp*.35;if(tol>=.045)return null;for(let k=0;k<LV.length;k++)if(LV[k]<=tol)return k;return LV.length-1}

/* ---------- swap each built-in river's line for the level the view needs, before the view draws ---------- */
function swap(g){let O=null;try{O=globeOverlays()}catch(e){}if(!O||!O.rivers)return;const k=level(g);
 if(k!==null&&!DATA){load();return}if(!DATA)return;
 const t0=performance.now();let ctr=null;try{const sz=g.size();ctr=g.projection().invert([sz.w/2,sz.h/2])}catch(e){}
 /* rivers nearest the middle first; the first time a river is needed at a level it is worked out (well under a millisecond),
    and at most about 6 ms of that is done in one frame: the rest keep their line a frame longer */
 const list=O.rivers.map(R=>[R,ctr&&R.c?d3.geoDistance(R.c,ctr)-(R.r||0):0]).sort((a,b)=>a[1]-b[1]);let more=false,changed=false;
 for(const[R]of list){if(!R._gfBase)R._gfBase=R.coordinates;let L;
  if(k===null)L=R._gfBase;else{const E=R10.get(R.n);if(!E){L=R._gfBase}else if(E.lv[k]||E.ls&&performance.now()-t0<6||!E.ls&&performance.now()-t0<4){L=lines(R.n,k);
   if(!R._gfR){R._gfR=1;/* the reach used to skip far rivers covers the sharp line too */try{let r=R.r||0;L.forEach(l=>{for(let i=0;i<l.length;i+=8)r=Math.max(r,d3.geoDistance(R.c,l[i]))});R.r=r}catch(e){}}}else{more=true;continue}}
  if(L&&R.coordinates!==L){R.coordinates=L;changed=true}}
 if(changed)window._gfRivV=(window._gfRivV||0)+1;
 {const dt=performance.now()-t0;ST.last=dt;if(dt>ST.max)ST.max=dt;ST.n++;ST.sum+=dt}
 if(more){clearTimeout(g._gfRsT);g._gfRsT=setTimeout(()=>{try{(g.request||g.render).call(g)}catch(e){}},16)}}
function hook(){if(typeof GlobeView==="undefined"||!GlobeView.prototype._render){setTimeout(hook,500);return}if(GlobeView.prototype._render._gfRs)return;
 const _r=GlobeView.prototype._render;GlobeView.prototype._render=function(){try{VIEWS.add(this);const ov=this.cfg&&this.cfg.overlays?this.cfg.overlays():null;if(ov&&ov.rivers)swap(this)}catch(e){console.error(e)}return _r.apply(this,arguments)};GlobeView.prototype._render._gfRs=1}
hook();

/* ---------- tour lines that trace a river ---------- */
const sig=c=>c.map(p=>(+p[0]).toFixed(2)+","+(+p[1]).toFixed(2)).join(";");
function tourLine(L){if(!L||L.kind!=="river"||L.parallel||!Array.isArray(L.coords)||L.coords.length<2)return null;if(!DATA){load();return null}
 let k=L._gfSig;if(k===undefined){try{k=L._gfSig=sig(L.coords)}catch(e){k=L._gfSig=null}}const E=k&&TOUR.get(k);if(!E)return null;if(!E.c)E.c=dec(E.enc);return E.c}
function hookTour(){if(typeof psLineGeom!=="function"){setTimeout(hookTour,700);return}if(psLineGeom._gfRs)return;const _g=psLineGeom;
 psLineGeom=function(L){try{const c=tourLine(L);if(c)return{type:"LineString",coordinates:c}}catch(e){console.error(e)}return _g.apply(this,arguments)};psLineGeom._gfRs=1;
 /* the data is fetched as a tour opens, so it is there by the time a river stop is shown */
 if(typeof psLaunchTour==="function"&&!psLaunchTour._gfRs){const _l=psLaunchTour;psLaunchTour=function(){try{load()}catch(e){}return _l.apply(this,arguments)};psLaunchTour._gfRs=1}}
hookTour();

window.gfRiverSharp={ready,load,has:n=>R10.has(n),level,tourLine,stats:()=>Object.assign({mean:ST.n?ST.sum/ST.n:0},ST)};
})();
