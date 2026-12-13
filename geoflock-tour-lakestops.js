/* GeoFlock: tour stops about a lake are framed close on the lake, with the Lakes layer on.
   A stop whose subject is a lake or an inland sea (the Dead Sea, Baikal, Titicaca, Lake Geneva…) used to open so far
   out that the lake was a sliver, and on maps or for viewers with Lakes switched off the lake was not drawn at all.
   1. Frames: F holds the globe frame [lon, lat, zoom] for each stop, by tour id and stop title. psGlobeTarget is wrapped
      (outermost, re-wrapped if another file wraps it later), so the stop gets exactly this frame on the globe, also where
      an earlier file locked the stop's "globe" field or index.html capped its zoom at 6. The flat map keeps its own
      frames (it widens every stop to at least 16 degrees, and its view box also picks the card's side).
   2. Lakes: on the stops in LAKES (all of F, plus stops that only need the layer) allMapsLakesOn() answers true while
      the stop is on screen, on every map, as geoflock-tourlakes.js does for the Satellite map. The viewer's own Lakes
      switch is never written, so it is as they left it when the tour moves on or ends. Stops where the real look
      matters keep the existing rule: the shrunken Aral Sea (Lakes that disappeared, A sea that shrank, Draining the
      water, Using land without using it up), salt flats and lakes under ice are not listed here.
   Everything is wrapped in try/catch; a renamed stop is simply skipped. */
(function(){
"use strict";
if(window.gfLakeStops)return;
const strip=s=>String(s==null?"":s).replace(/\u200b/g,"").trim();
/* [lon, lat, zoom] on the globe */
const F={
 "elev|The lowest land on Earth":[35.5,31.9,38],
 "geo|The deepest and oldest lake":[107.6,53.3,11],
 "lakes|The deepest and oldest lake":[107.6,53.3,11],
 "lakes|The biggest lake is called a sea":[53,42,6.2],
 "lakes|The Great Lakes":[-81,46,5.5],
 "lakes|Africa’s great shallow lake":[32.2,-0.9,12],
 "lakes|Lakes in a crack":[33,-8.3,5.9],
 "lakes|The highest lake you can sail":[-69.2,-16,16],
 "lakes|A lake made by mistake":[-114.5,33,26],
 "lakes|Half fresh, half salty":[77.5,46.2,14],
 "borders|A lake without a border":[9.4,47.6,45],
 "islands|An island in a lake on an island":[98.85,2.6,55],
 "islandlife|Lakes are islands too":[33.8,-7,5.2],
 "ice|Driving on lakes":[-113.2,63.5,15],
 "mythology|Loch Ness":[-4.6,57.15,40],
 "mythology|A war that made a lake":[-121.35,43.1,46],
 "mythology|The river god and the dam":[28,-17.2,22],
};
/* stops that only need the Lakes layer (their frame is already right for what the text talks about) */
/* (Sharks in fresh water, A tsunami on Lake Geneva and The river that reverses
   have a game that turns the globe itself; The lightning capital opens on
   Day & Night, which draws no lakes, so its frame is left as it is) */
const ONLY=["lakes|Sharks in fresh water","rivers|The river that reverses",
 "lakes|A tsunami on Lake Geneva","weather|The lightning capital",
 "rivers|How a river makes a lake","geo|Africa is splitting",
 "plates|Africa is splitting","lakes|Lakes made by people",
 "lakes|Deadly lakes","africa|The Nile","africa|A railway camp became a capital","namerica|The ditch that made New York",
 "hnamerica|The canal that made New York","energy|Three Gorges","energy|Itaipu, a dam for two","hazards|The Sahel droughts",
 "ice|Valleys the ice dug","bjourneywest|Kucha and the icy Tian Shan","bspiky|Chi-Pitts and the Great Lakes",
 "lakes|Lakes scraped by ice","lakes|Lakes of the world","lakes|Now explore"];
const LAKES=new Set(Object.keys(F).concat(ONLY));

const live=()=>{try{return typeof ps!=="undefined"&&!!ps}catch(e){return false}};
const keyOf=S=>{try{return S&&ps&&ps.tour?ps.tour+"|"+strip(S.title):""}catch(e){return""}};
const cur=()=>{try{return live()?psSteps()[ps.i]:null}catch(e){return null}};
const frameOf=S=>{if(!S)return null;return F[keyOf(S)]||(S.gfFrom&&F[S.gfFrom])||null};
const lakeStop=()=>{const S=cur();if(!S)return false;return LAKES.has(keyOf(S))||!!(S.gfFrom&&LAKES.has(S.gfFrom))};

/* ---------- 1. frames ---------- */
function wrapGT(){try{const g0=window.psGlobeTarget;if(typeof g0!=="function"||g0._gfLk)return;
 const w=function(S){try{const v=frameOf(S);if(v&&ps&&ps.g&&!ps.g._flat)return v.slice()}catch(e){}return g0.apply(this,arguments)};
 w._gfLk=1;window.psGlobeTarget=w}catch(e){}}
wrapGT();setInterval(wrapGT,1000);
/* geoflock-tourload.js turns the globe back to S.globe when it is far from it; these stops are aimed here */
setInterval(()=>{try{const S=cur();if(S&&frameOf(S))ps._gfAimed=S}catch(e){}},250);

/* ---------- 2. lakes ---------- */
if(typeof allMapsLakesOn==="function"){const _l=allMapsLakesOn;allMapsLakesOn=function(){try{if(live()&&appMode==="allmaps"&&lakeStop())return true}catch(e){}return _l.apply(this,arguments)}}
function apply(){try{if(typeof applyAllMapsLakesBorders==="function")applyAllMapsLakesBorders();if(typeof amGlobe!=="undefined"&&amGlobe)amGlobe.request()}catch(e){}}
let last="";setInterval(()=>{try{const k=live()?ps.tour+"|"+ps.i:"";if(k===last)return;last=k;apply()}catch(e){}},300);
{const _e=psEnd;psEnd=function(){const r=_e.apply(this,arguments);setTimeout(apply,60);setTimeout(apply,900);return r}}

window.gfLakeStops={F,LAKES,frameOf};
})();
