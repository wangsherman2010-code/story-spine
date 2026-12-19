/* Story Spine editor: renders one plan and reports every change through opts.onChange(state). */
window.SpineEditor=(function(){
"use strict";
const ROMAN=["I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII"];
const ACTC=["a1","a2","a3","a4"];
/* Colours a person can pick for an act, sequence or scene. Each is a theme token with light and dark values. */
const PAL=[["slate","Slate","var(--c-pro)"],["ochre","Ochre","var(--c-a1)"],["orange","Orange","var(--k-orange)"],["red","Red","var(--c-a2)"],["rose","Rose","var(--k-rose)"],["violet","Violet","var(--c-a4)"],["blue","Blue","var(--k-blue)"],["teal","Teal","var(--c-a3)"],["green","Green","var(--k-green)"],["grey","Grey","var(--c-clo)"]];
const PALV=Object.fromEntries(PAL.map(p=>[p[0],p[2]])),PALN=Object.fromEntries(PAL.map(p=>[p[0],p[1]]));
const pc=k=>PALV[k]||"";
function swatchesHTML(cur,act,autoLabel){
  return `<button type="button" class="sw sw-auto" data-act="${act}" data-v="" aria-pressed="${!cur}" title="${autoLabel}">Auto</button>`+
    PAL.map(([k,n,v])=>`<button type="button" class="sw" data-act="${act}" data-v="${k}" aria-pressed="${cur===k}" style="--sw:${v}" title="${n}" aria-label="${n}"></button>`).join("")}
function swBtn(kind,id,cur,label){return `<button type="button" class="sw-btn" data-act="color" data-kind="${kind}" data-id="${id}" title="Colour" aria-label="Colour for ${esc(label)}: ${cur?PALN[cur]:"automatic"}" aria-haspopup="true"><i></i></button>`}
const FT=["Interview (SOT)","B-roll","Observational","Archival","Drone","Graphics"];
const AT=["Music","Ambience","SFX","Sync sound","Silence"];

let S=null,root=null,opts={},openId=null,dragId=null,ro=null,query="";
let docTouch=null;
let lastTouch=0,ctx=null;
let suppressClick=false;
const TOUCH=window.matchMedia&&matchMedia("(hover:none)").matches;
const SMOOTH=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth";
let view=(()=>{try{const v=localStorage.getItem("spine.view");if(v==="list"||v==="wall")return v}catch(e){}return window.innerWidth<700?"list":"wall"})();
const DURQ=[[15,"15s"],[30,"30s"],[60,"1m"],[90,"1:30"],[120,"2m"],[180,"3m"],[300,"5m"]];
const q=s=>root.querySelector(s);

function clone(o){return JSON.parse(JSON.stringify(o))}
function uid(){return "x"+Math.random().toString(36).slice(2,9)}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function fmtDur(sec){sec=Math.max(0,Math.round(sec||0));return Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0")}
function fmtTC(sec){sec=Math.max(0,Math.round(sec||0));return [Math.floor(sec/3600),Math.floor(sec%3600/60),sec%60].map(n=>String(n).padStart(2,"0")).join(":")}
function parseDur(t){const p=String(t).trim().split(":");if(!p.every(x=>/^\d+$/.test(x))||p.length>3)return null;return p.reduce((a,x)=>a*60+(+x),0)}

function newScene(){return {id:uid(),title:"",summary:"",location:"",dur:120,intensity:5,beat:"",notes:"",footage:[],audio:[],vo:""}}
function newSeq(){return {id:uid(),title:"",summary:"",scenes:[newScene()]}}
function blankState(){return {v:1,id:uid(),updatedAt:Date.now(),example:false,media:false,film:{title:"",logline:"",director:"",target:60},
  blocks:[{id:uid(),kind:"prologue",title:"",purpose:"",sequences:[newSeq()]},
    {id:uid(),kind:"act",title:"Setup",purpose:"",sequences:[newSeq()]},
    {id:uid(),kind:"act",title:"Confrontation",purpose:"",sequences:[newSeq()]},
    {id:uid(),kind:"act",title:"Resolution",purpose:"",sequences:[newSeq()]},
    {id:uid(),kind:"closing",title:"",purpose:"",sequences:[newSeq()]}]}}
function sc(id,title,summary,location,dur,intensity,beat,extra){return Object.assign(newScene(),{id,title,summary,location,dur,intensity,beat},extra||{})}
function exampleState(){return normalize({v:1,id:uid(),updatedAt:Date.now(),example:true,media:false,
  film:{title:"The Last Crossing",logline:"After 31 years skippering the only ferry to her island, Morag has one season left to decide who takes the wheel, and whether the route survives her.",director:"",target:30},
  blocks:[
   {kind:"prologue",title:"Before dawn",purpose:"Drop the viewer into the ritual before we know whose hands these are.",sequences:[{scenes:[
     sc("s01","Engine room, 5 a.m.","Hands on cold steel, the diesel coughing awake. No faces yet, only sound and breath.","MV Hallaig, engine room",75,3,"Establish ritual and place without explanation.",{footage:[{type:"Observational",desc:"Tight on hands, gauges, condensation",ref:"A001_C004"}],audio:[{type:"Ambience",desc:"Engine start, gulls outside the hull"}]})]}]},
   {kind:"act",title:"The last season",purpose:"Meet Morag, her route and the people who depend on it. Reveal that this is her final year.",sequences:[
     {title:"A working day",summary:"The rhythm of the crossing and its regulars.",scenes:[
       sc("s02","First sailing","Morag at the wheel as the island shrinks behind her. She talks to the boat more than to the crew.","Wheelhouse",150,4,"Introduce protagonist through action."),
       sc("s03","The regulars","The postman, a schoolteacher, a farmer with three sheep. Each has a story about Morag.","Car deck and lounge",180,3,"Show what the ferry means to the community.")]},
     {title:"The letter",summary:"The end is put on paper.",scenes:[
       sc("s04","Retirement notice","She reads the operator's letter aloud at her kitchen table, then folds it very small.","Morag's kitchen",120,6,"Inciting incident."),
       sc("s05","Her daughter's view","Eilidh wants her mother ashore. She also knows the route may close without her.","Harbour wall",150,5,"Personal stakes and the wider threat.")]}]},
   {kind:"act",title:"Holding on",purpose:"The route is threatened and Morag fights for one more year.",sequences:[
     {title:"Storm week",summary:"Weather shows what isolation means.",scenes:[
       sc("s06","Cancelled crossings","Five days of gales. The boat stays tied up and Morag paces the pier.","Pier",120,7,"Rising pressure."),
       sc("s07","Island cut off","Shelves empty at the shop; a medical evacuation by helicopter.","Village shop, helipad",150,8,"External stakes made visible.")]},
     {title:"The meeting",summary:"The community confronts the operator.",scenes:[
       sc("s08","Community hall","Islanders face the operator's manager. Morag stands up to speak and can't finish.","Village hall",210,9,"Confrontation."),
       sc("s09","The decision","The route will run one more year, but only if a licensed skipper is found to replace her.","Village hall",90,10,"Climax and turn.")]}]},
   {kind:"act",title:"Handing over",purpose:"Morag chooses who takes the wheel.",sequences:[
     {title:"The apprentice",summary:"Callum, 24, learns the crossing.",scenes:[
       sc("s10","Teaching Callum","Tides, rocks, the names of every buoy. She's harder on him than she needs to be.","Wheelhouse",180,6,"Passing on knowledge."),
       sc("s11","His first solo","Morag watches from the shore with binoculars, pretending not to.","Headland",150,7,"Letting go.")]}]},
   {kind:"closing",title:"Last crossing",purpose:"Release. Leave the audience with the island and the water.",sequences:[{scenes:[
     sc("s12","Final sailing","The whole island on the pier. She sounds the horn three times.","Pier",180,5,"Emotional payoff.",{audio:[{type:"Music",desc:"Score swells, then drops to wind only"}]}),
     sc("s13","Ashore","Morag on the headland at dawn, watching the ferry leave without her.","Headland",90,2,"Quiet ending that mirrors the prologue.",{vo:"Thirty-one years, and I never once watched her go. She looks smaller from here."})]}]}]})}

function normalize(st){
  st=st&&typeof st==="object"?st:{};
  st.v=1;st.id=st.id||uid();st.updatedAt=+st.updatedAt||Date.now();st.example=!!st.example;st.media=!!st.media;
  st.film=Object.assign({title:"",logline:"",director:"",target:60},st.film||{});
  st.blocks=(Array.isArray(st.blocks)?st.blocks:[]).filter(b=>b&&typeof b==="object");
  st.blocks.forEach(b=>{b.id=b.id||uid();b.kind=["prologue","act","closing"].includes(b.kind)?b.kind:"act";b.title=b.title||"";b.purpose=b.purpose||"";b.color=PALV[b.color]?b.color:"";
    b.sequences=Array.isArray(b.sequences)?b.sequences:[];if(!b.sequences.length)b.sequences.push(newSeq());
    b.sequences.forEach(qq=>{qq.id=qq.id||uid();qq.title=qq.title||"";qq.summary=qq.summary||"";qq.color=PALV[qq.color]?qq.color:"";
      qq.scenes=(Array.isArray(qq.scenes)?qq.scenes:[]).map(s=>Object.assign(newScene(),s,{footage:Array.isArray(s.footage)?s.footage:[],audio:Array.isArray(s.audio)?s.audio:[],vo:String(s.vo||"")}));
      qq.scenes.forEach(s=>{s.id=s.id||uid();s.color=PALV[s.color]?s.color:"";s.footage.forEach(f=>{f.id=f.id||uid();f.ref=f.ref||""});s.audio.forEach(a=>a.id=a.id||uid());s.dur=Math.max(0,+s.dur||0);s.intensity=Math.min(10,Math.max(1,+s.intensity||5))})})});
  if(!st.blocks.length)return blankState();
  return st}

function layout(){
  const blocks=new Map(),scenes=new Map(),seqs=new Map(),list=[];let t=0,actN=0;
  S.blocks.forEach(b=>{
    let label,color;
    if(b.kind==="prologue"){label="Prologue";color="var(--c-pro)"}
    else if(b.kind==="closing"){label="Closing";color="var(--c-clo)"}
    else{actN++;label="Act "+(ROMAN[actN-1]||actN);color="var(--c-"+ACTC[(actN-1)%4]+")"}
    if(pc(b.color))color=pc(b.color);
    const bi={label,color,start:t,n:actN};
    b.sequences.forEach((qq,qi)=>{const qc=pc(qq.color)||color;seqs.set(qq.id,qc);qq.scenes.forEach((s,si)=>{
        const num=b.kind==="prologue"?"P."+(si+1):b.kind==="closing"?"C."+(si+1):actN+"."+(qi+1)+"."+(si+1);
        const info={s,b,q:qq,num,start:t,color:pc(s.color)||qc,blockLabel:label,seqLabel:b.kind==="act"?"Seq "+(qi+1):""};
        scenes.set(s.id,info);list.push(info);t+=s.dur||0})});
    bi.end=t;blocks.set(b.id,bi)});
  return {blocks,scenes,seqs,list,total:t}}
function find(id){for(const b of S.blocks)for(const qq of b.sequences){const i=qq.scenes.findIndex(s=>s.id===id);if(i>=0)return {b,q:qq,i,s:qq.scenes[i]}}return null}
function findSeq(id){for(const b of S.blocks){const qq=b.sequences.find(x=>x.id===id);if(qq)return {b,q:qq}}return null}

/* ---------- render ---------- */
function renderShell(){
  root.innerHTML=`<main class="wrap">
<header class="top">
  <div class="top-main">
    <h1 class="sr-only" id="doc-h1">${esc(S.film.title||"Untitled plan")}</h1>
    <input class="ghost h-title" id="f-title" value="${esc(S.film.title)}" placeholder="Working title" aria-label="Film title">
    <textarea class="ghost h-log auto" id="f-logline" rows="1" placeholder="Logline: who we follow, what they want, what stands in the way" aria-label="Logline">${esc(S.film.logline)}</textarea>
    <div class="h-meta">
      <label>Director <input class="ghost f-director" id="f-director" value="${esc(S.film.director)}" placeholder="Name"></label>
      <label>Target <input class="ghost f-target" id="f-target" value="${esc(S.film.target)}" inputmode="numeric"> min</label>
      <span class="runtime"></span>
    </div>
  </div>
  <label class="switch" for="f-media"><input type="checkbox" id="f-media"${S.media?" checked":""}><span>Production layer</span><small>footage · audio · VO</small></label>
</header>
<div class="banner-slot"></div>
<div class="search" role="search">
  <div class="search-box"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M13 13l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
    <input id="f-search" type="search" value="${esc(query)}" placeholder="Search scenes, notes, footage, audio, VO…" autocomplete="off" spellcheck="false" aria-label="Search this plan">
    <span class="search-count" aria-live="polite"></span><kbd class="search-key">Ctrl F</kbd></div>
  <div class="results" hidden></div>
</div>
<section>
  <div class="panel-h"><h2>Story arc</h2><p class="hint">Each dot is a scene, placed by running time and raised by intensity. Click a dot to edit that scene.</p></div>
  <div class="arc-box"><div class="arc"></div></div>
</section>
<section>
  <div class="panel-h"><h2>Structure</h2><div class="viewtog" role="group" aria-label="Layout"><button data-act="view" data-v="wall">Wall</button><button data-act="view" data-v="list">List</button></div><div class="foldbar" role="group" aria-label="Fold"><button type="button" class="btn sm" data-act="fold-all">Fold all</button><button type="button" class="btn sm" data-act="fold-titles">Titles only</button><button type="button" class="btn sm" data-act="fold-open">Show all</button><button type="button" class="btn sm" data-act="vo-all">Show all voice over</button></div><p class="hint view-hint"></p></div>
  <div class="board-wrap"><div class="board"></div></div>
</section>
</main>
<aside class="drawer" hidden role="dialog" aria-label="Scene editor"></aside>`;
  renderBanner();renderBoard();renderArc();renderDrawer();renderResults();updateRuntime();growAll(root);
  if(ro)ro.disconnect();ro=new ResizeObserver(()=>{renderArc();growAll(root)});ro.observe(q(".arc"));
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>root&&growAll(root));
  bindInner()}

/* ---------- search ---------- */
function terms(){return query.toLowerCase().split(/\s+/).filter(Boolean)}
function sceneFields(s){return [["Title",s.title],["What happens",s.summary],["Location",s.location],["Why it's here",s.beat],["Notes",s.notes],["VO",s.vo],
  ...s.footage.map(f=>["Footage",[f.type,f.desc,f.ref].filter(Boolean).join(" · ")]),...s.audio.map(a=>["Audio",[a.type,a.desc].filter(Boolean).join(" · ")])]}
function hit(fields,T){const all=fields.map(f=>String(f[1]||"").toLowerCase()).join("\n");if(!T.every(t=>all.includes(t)))return null;
  return fields.find(f=>T.some(t=>String(f[1]||"").toLowerCase().includes(t)))}
function mark(text,T){const re=new RegExp("("+T.map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|")+")","gi");
  return String(text).split(re).map((p,i)=>i%2?"<mark>"+esc(p)+"</mark>":esc(p)).join("")}
function snippet(text,T){text=String(text).replace(/\s+/g," ");const low=text.toLowerCase();
  let i=Math.min(...T.map(t=>{const k=low.indexOf(t);return k<0?Infinity:k}));if(!isFinite(i))i=0;
  const a=Math.max(0,i-40),b=Math.min(text.length,i+90);return (a>0?"…":"")+mark(text.slice(a,b),T)+(b<text.length?"…":"")}
function matches(){
  const T=terms();if(!T.length)return null;
  const L=layout(),items=[],ids=new Set(),heads=new Set();
  S.blocks.forEach(b=>{const I=L.blocks.get(b.id);
    const bf=hit([["Title",b.title],["Purpose",b.purpose]],T);
    if(bf){heads.add(b.id);items.push({kind:"block",id:b.id,label:I.label,title:b.title||I.label,field:bf[0],snip:snippet(bf[1],T),color:I.color})}
    b.sequences.forEach((qq,qi)=>{
      if(b.kind==="act"){const qf=hit([["Title",qq.title],["Summary",qq.summary]],T);
        if(qf){heads.add(qq.id);items.push({kind:"seq",id:qq.id,label:I.label+" · Sequence "+(qi+1),title:qq.title||"Sequence "+(qi+1),field:qf[0],snip:snippet(qf[1],T),color:I.color})}}
      qq.scenes.forEach(s=>{const f=hit(sceneFields(s),T);if(!f)return;const info=L.scenes.get(s.id);ids.add(s.id);
        items.push({kind:"scene",id:s.id,label:"Scene "+info.num+" · "+info.blockLabel,title:s.title||"Untitled scene",field:f[0],snip:snippet(f[1],T),color:info.color})})})});
  return {ids,heads,items,T}}
function renderResults(){
  const box=q(".results"),cnt=q(".search-count"),M=matches();
  if(!M){box.hidden=true;box.innerHTML="";cnt.textContent="";return}
  cnt.textContent=M.items.length?M.items.length+(M.items.length===1?" match":" matches"):"No matches";
  box.hidden=false;
  box.innerHTML=M.items.length?M.items.slice(0,100).map(it=>`<button class="res" data-res="${it.kind}" data-id="${it.id}" style="--c:${it.color}"><span class="res-l">${esc(it.label)}</span><span class="res-t">${mark(it.title,M.T)}</span><span class="res-s"><em>${esc(it.field)}</em> ${it.snip}</span></button>`).join("")
    :`<p class="empty">Nothing in this plan matches “${esc(query)}”. Try fewer or different words.</p>`}
function openResult(btn){const id=btn.dataset.id;
  if(btn.dataset.res==="scene"){open(id,true);return}
  const el=root.querySelector(btn.dataset.res==="block"?"#bt-"+id:"#qt-"+id);
  if(el){el.scrollIntoView({block:"center",inline:"center",behavior:SMOOTH});el.focus({preventScroll:true})}}

function renderBanner(){q(".banner-slot").innerHTML=S.example?`<div class="banner"><b>Example</b><span>“The Last Crossing” is sample content showing how the spine fills in. Edit it, or start a new plan from the menu.</span><button class="btn sm" data-act="dismiss-example">Hide this note</button></div>`:""}

/* Folding: which acts / sequences are folded and how far each scene card is opened (0 title, 1 content, 2 everything).
   Kept per plan in this browser only; it never changes the plan itself. */
let fold={f:new Set(),l:{},v:{}};   /* v: scenes whose voice-over box is showing */
function loadFold(){fold={f:new Set(),l:{},v:{}};try{const v=JSON.parse(localStorage.getItem("spine.fold."+S.id)||"null");if(v){fold.f=new Set(Array.isArray(v.f)?v.f:[]);fold.l=v.l&&typeof v.l==="object"?v.l:{};fold.v=v.v&&typeof v.v==="object"?v.v:{}}}catch(e){}}
function saveFold(){try{localStorage.setItem("spine.fold."+S.id,JSON.stringify({f:[...fold.f],l:fold.l,v:fold.v}))}catch(e){}}
const isFolded=id=>!query&&fold.f.has(id);
const lvOf=id=>Math.min(2,Math.max(0,fold.l[id]|0));
function setLv(id,v){if(v)fold.l[id]=v;else delete fold.l[id];saveFold()}
const voOn=id=>S.media&&!!fold.v[id];
const allScenes=()=>S.blocks.flatMap(b=>b.sequences.flatMap(q=>q.scenes));
const allVoOn=()=>{const a=allScenes();return a.length>0&&!fold.f.size&&a.every(x=>voOn(x.id)&&lvOf(x.id)>0)};
function syncVoAll(){const b=root.querySelector('[data-act="vo-all"]');if(!b)return;b.hidden=!S.media;b.textContent=allVoOn()?"Hide all voice over":"Show all voice over"}
function voBtn(s){if(!S.media)return "";const on=voOn(s.id);return `<button type="button" class="btn sm" data-act="vo" data-id="${s.id}" aria-expanded="${on}">${on?"Hide voice over":s.vo.trim()?"Show voice over":"Add voice over"}</button>`}
const CHEV='<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function foldBtn(id,label,folded){return `<button type="button" class="fold" data-act="fold" data-id="${id}" aria-expanded="${!folded}" aria-label="${folded?"Unfold":"Fold"} ${esc(label)}" title="${folded?"Unfold":"Fold"}">${CHEV}</button>`}
const plural=(n,w)=>n+" "+w+(n===1?"":"s");
function unfoldTo(id){const f=find(id);if(!f)return;let ch=false;[f.b.id,f.q.id].forEach(x=>{if(fold.f.delete(x))ch=true});if(ch)saveFold()}
function toggleLv(id){const l=lvOf(id);setLv(id,l?0:1);refreshCard(id)}
function cardHTML(s,info,M,list){
  const hl=M?(M.ids.has(s.id)?" hit":" dim"):"";
  const media=S.media?`<div class="chips"><span class="chip${s.footage.length?" on":""}">${s.footage.length} footage</span><span class="chip${s.audio.length?" on":""}">${s.audio.length} audio</span><span class="chip${s.vo.trim()?" on":""}">VO</span></div>`:"";
  const lv=lvOf(s.id),vo=lv>0&&voOn(s.id),h=!list&&lv===1&&!vo&&+s.h>0?Math.min(900,Math.max(70,+s.h)):0;
  const txt=(v,ph)=>v?esc(v):`<span class="ph">${ph}</span>`;
  const field=(k,label,ph)=>list?`<label class="lv-f"><span>${label}</span><textarea class="ghost auto" data-s="${s.id}" data-f="${k}" rows="1" placeholder="${ph}" aria-label="Scene ${info.num}: ${label}">${esc(s[k])}</textarea></label>`
    :(s[k]?`<div class="lv-f"><span>${label}</span><div>${esc(s[k])}</div></div>`:"");
  const metaBits=[s.location&&`<span>${esc(s.location)}</span>`,`<span>${fmtDur(s.dur)}</span>`,`<span>intensity ${s.intensity}/10</span>`].filter(Boolean).join("");
  const prod=S.media?[s.footage.length?`<div class="lv-f"><span>Footage</span><div>${s.footage.map(f=>esc([f.type,f.desc,f.ref].filter(Boolean).join(" · "))).join("<br>")}</div></div>`:"",
    s.audio.length?`<div class="lv-f"><span>Audio</span><div>${s.audio.map(a=>esc([a.type,a.desc].filter(Boolean).join(" · "))).join("<br>")}</div></div>`:"",
    s.vo.trim()&&!vo?`<div class="lv-f"><span>Voice-over</span><div class="lv-vo">“${esc(s.vo.trim())}”</div></div>`:""].join(""):"";
  const L1=lv>=1?`${list?`<textarea class="ghost card-sum-in auto" data-s="${s.id}" data-f="summary" rows="1" placeholder="What happens" aria-label="Scene ${info.num}: what happens" autocapitalize="sentences">${esc(s.summary)}</textarea>`
      :`<div class="card-sum">${txt(s.summary,"No summary yet")}</div>`}
<div class="lv-meta">${metaBits}</div>${media}
${lv===1?`<div class="lv-acts"><button type="button" class="btn sm" data-act="lvl-more" data-id="${s.id}">More: purpose, notes${S.media?", production":""}</button><button type="button" class="btn sm" data-act="edit" data-id="${s.id}">Open editor</button>${voBtn(s)}</div>`:""}`:"";
  const L2=lv>=2?`<div class="lv2">${field("beat","Why this scene is here","Story beat or purpose")}${field("notes","Notes","Shooting ideas, open questions")}${prod}
<div class="lv-acts"><button type="button" class="btn sm" data-act="lvl-less" data-id="${s.id}">Less</button><button type="button" class="btn sm primary" data-act="edit" data-id="${s.id}">Open full editor</button>${voBtn(s)}</div></div>`:"";
  return `<article class="card lv${lv}${list?" ol-card":""}${openId===s.id?" sel":""}${hl}${h?" sized":""}"${h||s.color?` style="${h?`height:${h}px;`:""}${s.color?`--c:${info.color}`:""}"`:""} tabindex="0" role="${list?"group":"button"}" data-scene="${s.id}" aria-label="Scene ${info.num}: ${esc(s.title||"Untitled")}">${list?"":'<span class="card-grip" data-grip="card" title="Drag to resize. Double-click to reset." aria-hidden="true"></span>'}
<div class="card-top"><button type="button" class="fold sc-fold" data-act="lvl" data-id="${s.id}" aria-expanded="${lv>0}" aria-label="${lv?"Show less":"Show more"} of scene ${info.num}" title="${lv?"Show less":"Show more"}">${CHEV}</button><span class="num">${info.num}</span><span class="tc">${fmtTC(info.start)}</span><span class="card-sp"></span><span class="meter" title="Intensity ${s.intensity}/10"><i style="width:${s.intensity*10}%"></i></span><span class="dur">${fmtDur(s.dur)}</span></div>
${list?`<input class="ghost card-title-in" data-s="${s.id}" data-f="title" value="${esc(s.title)}" placeholder="Untitled scene" aria-label="Scene ${info.num} title" enterkeyhint="next" autocapitalize="sentences">`
:`<div class="card-title">${s.title?esc(s.title):'<span class="ph">Untitled scene</span>'}</div>`}
${vo?`<div class="lv-split"><div class="lv-main">${L1}${L2}</div><div class="lv-voice"><div class="lv-voice-h"><span>Voice over</span><span class="vo-slot">${voMeta(s)}</span></div><textarea class="auto" data-s="${s.id}" data-f="vo" rows="3" placeholder="VO script for this scene" aria-label="Scene ${info.num}: voice over" autocapitalize="sentences">${esc(s.vo)}</textarea></div></div>`:L1+L2}</article>`}

function blockHead(b,I,acts){const isAct=b.kind==="act";
  return `<header class="blk-h"><div class="blk-tag"><span class="blk-name">${foldBtn(b.id,I.label,isFolded(b.id))}${swBtn("b",b.id,b.color,I.label)}${I.label}</span><span class="tc">${fmtTC(I.start)}–${fmtTC(I.end)}</span></div>
<div class="fold-sum">${isAct?plural(b.sequences.length,"sequence")+" · ":""}${plural(b.sequences.reduce((a,q)=>a+q.scenes.length,0),"scene")} · ${fmtDur(I.end-I.start)}</div>
<input class="ghost blk-title" id="bt-${b.id}" data-b="${b.id}" data-f="title" value="${esc(b.title)}" placeholder="${isAct?"Act title":"Title"}" aria-label="${I.label} title" enterkeyhint="next">
<textarea class="ghost blk-purpose auto" id="bp-${b.id}" data-b="${b.id}" data-f="purpose" rows="1" placeholder="${isAct?"What this act does for the story":"What this moment does"}" aria-label="${I.label} purpose">${esc(b.purpose)}</textarea>
<div class="blk-actions">${isAct?`<button class="btn sm" data-act="add-seq" data-b="${b.id}">+ Sequence</button>`:""}${isAct&&acts>1?`<button class="btn sm danger" data-act="del-block" data-b="${b.id}" data-confirm="Click again to delete">Delete act</button>`:""}</div></header>`}
function seqHead(b,qq,qi){
  return `<div class="seq-h"><div class="seq-tag"><span class="seq-lab">${foldBtn(qq.id,"Sequence "+(qi+1),isFolded(qq.id))}${swBtn("q",qq.id,qq.color,"Sequence "+(qi+1))}Sequence ${qi+1}<span class="fold-sum">${plural(qq.scenes.length,"scene")} · ${fmtDur(qq.scenes.reduce((a,x)=>a+(x.dur||0),0))}</span></span>${b.sequences.length>1?`<button class="x" data-act="del-seq" data-q="${qq.id}" data-confirm="Delete?" aria-label="Delete sequence">×</button>`:""}</div>
<input class="ghost seq-title" id="qt-${qq.id}" data-q="${qq.id}" data-f="title" value="${esc(qq.title)}" placeholder="Sequence title" aria-label="Sequence title" enterkeyhint="next">
<textarea class="ghost seq-sum auto" id="qs-${qq.id}" data-q="${qq.id}" data-f="summary" rows="1" placeholder="What happens across these scenes" aria-label="Sequence summary">${esc(qq.summary)}</textarea></div>`}
function renderBoard(){
  const L=layout(),M=matches(),wrap=q(".board-wrap"),sl=wrap.scrollLeft,list=view==="list";
  const acts=S.blocks.filter(b=>b.kind==="act").length;let h="";
  wrap.classList.toggle("list",list);
  q(".view-hint").textContent=list?(TOUCH?"Tap a scene to open it a step; fold acts and sequences with ▾; press and hold a scene, then drag, to move it; slide a scene left to delete it. In the editor, use ‹ Prev / Next › (or swipe) to go card by card, and + Scene to add the next one.":"Click a scene to open it a step (▸ more ▸ everything); type right on the card; Open editor for every field. Fold acts and sequences with their ▾ arrow. Drag a scene to move it; right-click it to edit or delete. In the editor, ‹ Prev / Next › go card by card and + Scene adds the next one.")
    :"Prologue, acts, sequences, scenes. "+(TOUCH?"Tap a card to open it a step; fold acts and sequences with ▾; press and hold a card, then drag, to move it;":"Click a card to open it a step, Open editor for every field; fold acts and sequences with ▾; drag cards to reorder; right-click a card to edit or delete; hold the right mouse button and move to pan;")+" drag the right edge of a column or the bottom edge of a card to resize it.";
  root.querySelectorAll('[data-act="view"]').forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.v===view)));
  S.blocks.forEach((b,bi)=>{
    const I=L.blocks.get(b.id),isAct=b.kind==="act";
    h+=`<section class="blk ${b.kind}${list?" ol":""}${isFolded(b.id)?" folded":""}${M&&M.heads.has(b.id)?" hit-h":""}" style="--c:${I.color}">${blockHead(b,I,acts)}<div class="${list?"ol-body":"seqs"}">`;
    b.sequences.forEach((qq,qi)=>{
      const w=!list&&+qq.w>0?Math.min(640,Math.max(180,+qq.w)):0;
      const qcs=qq.color?`--c:${L.seqs.get(qq.id)};`:"";
      const qf=isAct&&isFolded(qq.id)?" folded":"";
      h+=list?`<div class="ol-seq${qf}${M&&M.heads.has(qq.id)?" hit-h":""}"${qcs?` style="${qcs}"`:""}>`
        :`<div class="seq${qf}${M&&M.heads.has(qq.id)?" hit-h":""}"${w||qcs?` style="${w?`width:${w}px;`:""}${qcs}"`:""}><span class="seq-grip" data-grip="seq" data-q="${qq.id}" title="Drag to resize. Double-click to reset." aria-hidden="true"></span>`;
      if(isAct)h+=seqHead(b,qq,qi);
      h+=`<div class="scenes" data-drop="${qq.id}">${qq.scenes.map(s=>cardHTML(s,L.scenes.get(s.id),M,list)).join("")}<div class="add-row"><button class="add-scene" data-act="add-scene" data-q="${qq.id}">+ Scene</button>${isAct?`<button class="add-scene add-seq-after" data-act="add-seq-after" data-q="${qq.id}" title="Add a new sequence right after this one">+ Sequence</button>`:""}</div></div></div>`});
    h+=`</div></section>`;
    const next=S.blocks[bi+1];
    if(isAct&&(!next||next.kind!=="act"))h+=`<button class="add-act" data-act="add-act" data-after="${b.id}">+ Act</button>`});
  q(".board").innerHTML=h;if(!list)wrap.scrollLeft=sl;growAll(q(".board"));syncVoAll()}

function smooth(p){if(p.length<2)return "";let d=`M${p[0][0]},${p[0][1]}`;
  for(let i=0;i<p.length-1;i++){const a=p[i-1]||p[i],b=p[i],c=p[i+1],e=p[i+2]||c;
    d+=` C${(b[0]+(c[0]-a[0])/6).toFixed(1)},${(b[1]+(c[1]-a[1])/6).toFixed(1)} ${(c[0]-(e[0]-b[0])/6).toFixed(1)},${(c[1]-(e[1]-b[1])/6).toFixed(1)} ${c[0]},${c[1]}`}
  return d}
function renderArc(){
  const el=root&&q(".arc");if(!el)return;
  const W=Math.max(300,Math.floor(el.clientWidth)),H=W<640?210:250,m={l:34,r:16,t:50,b:30};
  const L=layout(),eff=s=>Math.max(s.dur||0,20);
  let t=0;const pos=new Map(),bands=[];
  S.blocks.forEach(b=>{const I=L.blocks.get(b.id),b0=t,seqCuts=[];
    b.sequences.forEach((qq,qi)=>{if(qi>0)seqCuts.push(t);qq.scenes.forEach(s=>{pos.set(s.id,[t,eff(s)]);t+=eff(s)})});
    bands.push({b,I,x0:b0,x1:t,seqCuts})});
  const target=(+S.film.target||0)*60,span=Math.max(t,target,60);
  const X=v=>m.l+v/span*(W-m.l-m.r),Y=v=>m.t+(1-v/10)*(H-m.t-m.b),base=H-m.b;
  let g="";
  [0,5,10].forEach(v=>{g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${Y(v)}" y2="${Y(v)}" style="stroke:var(--line)" stroke-dasharray="${v?"2 4":"0"}"/><text x="${m.l-8}" y="${Y(v)+3.5}" text-anchor="end" font-size="10" style="fill:var(--muted)">${v}</text>`});
  g+=`<text transform="translate(10 ${(m.t+base)/2}) rotate(-90)" text-anchor="middle" font-size="9.5" letter-spacing="1.2" style="fill:var(--muted)">INTENSITY</text>`;
  if(target&&t>target)g+=`<rect x="${X(target)}" y="${m.t}" width="${X(t)-X(target)}" height="${base-m.t}" style="fill:var(--warn)" opacity=".08"/>`;
  bands.forEach(({b,I,x0,x1,seqCuts},k)=>{const a=X(x0),z=X(x1),w=z-a;
    g+=`<rect x="${a}" y="${m.t}" width="${Math.max(0,w)}" height="${base-m.t}" style="fill:${I.color}" opacity=".07"/>`;
    g+=`<rect x="${a}" y="${m.t-6}" width="${Math.max(0,w-1)}" height="3" style="fill:${I.color}"/>`;
    if(k>0)g+=`<line x1="${a}" x2="${a}" y1="${m.t-6}" y2="${base}" style="stroke:var(--line)"/>`;
    seqCuts.forEach(c=>{g+=`<line x1="${X(c)}" x2="${X(c)}" y1="${m.t}" y2="${base}" style="stroke:${I.color}" stroke-dasharray="2 3" opacity=".5"/>`});
    if(w>34){const lab=w>70?I.label.toUpperCase():(b.kind==="act"?(ROMAN[I.n-1]||I.n):I.label[0]);
      g+=`<text x="${a+4}" y="${m.t-30}" font-size="10" font-weight="700" letter-spacing="1.3" style="fill:${I.color};font-family:var(--f-display)">${esc(lab)}</text>`;
      const max=Math.floor((w-8)/6.4);let ti=b.title||"";if(ti.length>max)ti=max>3?ti.slice(0,max-1)+"…":"";
      if(ti)g+=`<text x="${a+4}" y="${m.t-15}" font-size="11.5" style="fill:var(--ink)">${esc(ti)}</text>`}});
  const steps=[60,120,300,600,900,1200,1800,3600];const step=steps.find(s=>span/s<=(W<640?5:9))||3600;
  if(step>60&&X(60)-X(0)>=5)for(let v=60;v<=span+1;v+=60)if(v%step)g+=`<circle cx="${X(v)}" cy="${base+2}" r="1.6" style="fill:var(--muted)" opacity=".75"/>`;
  for(let v=0;v<=span+1;v+=step)g+=`<line x1="${X(v)}" x2="${X(v)}" y1="${base}" y2="${base+4}" style="stroke:var(--muted)"/><text x="${X(v)}" y="${base+16}" text-anchor="${v===0?"start":"middle"}" font-size="10" style="fill:var(--muted);font-family:var(--f-mono)">${Math.round(v/60)}′</text>`;
  if(target){const tx=X(target);g+=`<line x1="${tx}" x2="${tx}" y1="${m.t}" y2="${base}" style="stroke:var(--ink)" stroke-dasharray="5 4" opacity=".55"/><text x="${tx-4}" y="${base-6}" text-anchor="end" font-size="10" style="fill:var(--muted);font-family:var(--f-mono)">target ${fmtDur(target)}</text>`}
  const pts=L.list.map(i=>{const [s0,d]=pos.get(i.s.id);return [+X(s0+d/2).toFixed(1),+Y(i.s.intensity).toFixed(1),i]});
  if(pts.length){const p=pts.map(x=>[x[0],x[1]]),d=smooth(p);
    if(p.length>1)g+=`<path d="${d} L${p[p.length-1][0]},${base} L${p[0][0]},${base} Z" style="fill:var(--ink)" opacity=".05"/><path d="${d}" fill="none" style="stroke:var(--ink)" stroke-width="2" stroke-linecap="round"/>`;
    const M=matches();
    pts.forEach(([x,y,i])=>{const sel=i.s.id===openId,on=M&&M.ids.has(i.s.id),off=M&&!on;
      if(on)g+=`<circle cx="${x}" cy="${y}" r="10" fill="none" style="stroke:var(--ink)" stroke-width="1.5"/>`;
      g+=`<circle class="dot" data-scene="${i.s.id}" tabindex="0" role="button" aria-label="${esc("Scene "+i.num+": "+(i.s.title||"Untitled scene")+", intensity "+i.s.intensity)}" cx="${x}" cy="${y}" r="${sel?8:5.5}" style="fill:${i.color};stroke:var(--panel)" stroke-width="2"${off?' opacity=".2"':""}><title>${esc(i.num+"  "+(i.s.title||"Untitled scene")+"  ·  intensity "+i.s.intensity+"/10  ·  "+fmtDur(i.s.dur))}</title></circle>`})}
  else g+=`<text x="${W/2}" y="${H/2}" text-anchor="middle" style="fill:var(--muted)">Add a scene to start drawing the arc</text>`;
  el.innerHTML=`<svg width="100%" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Story arc: scene intensity over running time">${g}</svg>`}

function segHTML(v){let h="";for(let i=1;i<=10;i++)h+=`<button type="button" data-act="int" data-v="${i}" class="${i<=v?"on":""}" aria-pressed="${i===v}">${i}</button>`;return h}
/* Chinese, Japanese and Korean have no spaces: count characters (about 240 a minute), other text by words (150 a minute). */
const CJK=/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g;
function voMeta(s){const t=String(s.vo||""),c=(t.match(CJK)||[]).length,n=(t.replace(CJK," ").match(/[\p{L}\p{N}][^\s]*/gu)||[]).length,sec=Math.round(c/240*60+n/150*60),long=s.dur&&sec>s.dur;
  return `<span class="vo-meta${long?" warn":""}">${c?plural(c,"character")+(n?" + "+plural(n,"word"):""):plural(n,"word")} · ~${fmtDur(sec)} read${long?" · longer than the scene":""}</span>`}
function itemRow(list,it,i){const types=list==="footage"?FT:AT;
  return `<div class="mi" data-list="${list}" data-i="${i}"><select id="${list}-t-${it.id}" data-k="type" aria-label="Type">${types.map(t=>`<option${t===it.type?" selected":""}>${t}</option>`).join("")}</select><input id="${list}-d-${it.id}" data-k="desc" value="${esc(it.desc)}" placeholder="${list==="footage"?"What we see":"What we hear"}" aria-label="Description"><button class="x" data-act="del-item" aria-label="Remove">×</button>${list==="footage"?`<input class="ref" id="${list}-r-${it.id}" data-k="ref" value="${esc(it.ref)}" placeholder="Clip name, file or source" aria-label="Clip reference">`:""}</div>`}
function mediaHTML(s){
  return `<div class="media"><h3>Production layer</h3>
<div class="mlist"><div class="mh"><span>Footage</span><button class="btn sm" data-act="add-item" data-list="footage">+ Footage</button></div>${s.footage.map((it,i)=>itemRow("footage",it,i)).join("")||'<p class="empty">No footage listed yet.</p>'}</div>
<div class="mlist"><div class="mh"><span>Audio</span><button class="btn sm" data-act="add-item" data-list="audio">+ Audio</button></div>${s.audio.map((it,i)=>itemRow("audio",it,i)).join("")||'<p class="empty">No audio listed yet.</p>'}</div>
<div class="mlist"><div class="mh"><span>Voice-over</span><span class="vo-slot">${voMeta(s)}</span></div><textarea id="d-vo" data-f="vo" rows="3" class="vo auto" placeholder="VO script for this scene">${esc(s.vo)}</textarea></div></div>`}
/* On a PC the full editor floats beside the scene it edits: drag it by its top bar, resize it from the corner.
   It opens beside the spot you clicked and remembers its size (double-click the top bar to send it back beside the scene). Pin docks it to the right edge.
   Phones and narrow windows keep the side panel. */
const ED_MIN_W=340,ED_MIN_H=320;
function edMode(){try{return localStorage.getItem("spine.editor")==="dock"?"dock":"float"}catch(e){return "float"}}
function canFloat(){return !TOUCH&&window.innerWidth>=900}
function edPos(){try{const p=JSON.parse(localStorage.getItem("spine.edpos")||"null");return p&&isFinite(p.x)&&isFinite(p.y)?p:null}catch(e){return null}}
function saveEdPos(d){const r=d.getBoundingClientRect();try{localStorage.setItem("spine.edpos",JSON.stringify({x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}))}catch(e){}}
function clampEd(d,x,y,w,h){const W=window.innerWidth,H=window.innerHeight;
  w=Math.min(Math.max(ED_MIN_W,w),W-24);h=Math.min(Math.max(ED_MIN_H,h),H-24);
  x=Math.min(Math.max(12,x),W-w-12);y=Math.min(Math.max(12,y),H-h-12);
  Object.assign(d.style,{left:x+"px",top:y+"px",width:w+"px",height:h+"px"})}
/* Open next to what was clicked: right of the card's buttons in List, beside the card on the Wall, else at the pointer. */
let edAt=null;
document.addEventListener("pointerdown",e=>{const t=e.target;if(t.closest&&!t.closest(".drawer"))edAt={x:e.clientX,y:e.clientY,card:!!t.closest(".card"),t:Date.now()}},true);
function placeBeside(d,size){const W=window.innerWidth,H=window.innerHeight,w=Math.min(size&&size.w||440,W-24),h=Math.min(size&&size.h||680,H-24);
  const c=root.querySelector(`.card[data-scene="${openId}"]`),r=c&&c.offsetParent?c.getBoundingClientRect():null,seen=r&&r.bottom>60&&r.top<H&&r.right>0&&r.left<W;
  const pt=edAt&&!edAt.card&&Date.now()-edAt.t<1500?edAt:null,b=seen&&c.querySelector(".lv-acts .btn:last-child");
  const beside=(l,rt)=>rt+16+w<=W-12?rt+16:l-16-w>=12?l-16-w:W-w-12;let x=W-w-12,y=Math.round((H-h)/2);
  if(seen&&view!=="list"){x=beside(r.left,r.right);y=r.top-48}
  else if(pt){x=beside(pt.x,pt.x);y=pt.y-48}
  else if(b){const k=b.getBoundingClientRect();x=Math.min(k.right+16,W-w-12);y=r.top}
  else if(seen){x=Math.min(r.left+W*.35,W-w-12);y=r.top}
  clampEd(d,x,y,w,h)}
function applyFloat(d,justOpened){
  const fl=canFloat()&&edMode()==="float";d.classList.toggle("float",fl);
  const pin=d.querySelector('[data-act="pin"]');if(pin){pin.hidden=!canFloat();pin.textContent=fl?"Pin to right":"Float";pin.title=fl?"Dock the editor to the right edge":"Let the editor float beside the scene"}
  if(!fl){d.removeAttribute("style");d.style.setProperty("--c",layout().scenes.get(openId)?.color||"var(--ink)");return}
  if(!justOpened)return;
  placeBeside(d,edPos())}   /* only the size is remembered */
function renderDrawer(focusSel){
  const d=q(".drawer");const f=openId&&find(openId);
  if(!f){openId=null;d.hidden=true;d.innerHTML="";return}
  const wasHidden=d.hidden;
  const s=f.s,L=layout(),info=L.scenes.get(s.id),idx=L.list.indexOf(info),n=L.list.length;
  d.style.setProperty("--c",info.color);d.hidden=false;
  d.innerHTML=`<div class="dr-h"><div><div class="dr-tag" id="dr-tag" tabindex="-1">${info.blockLabel}${info.seqLabel?" · "+info.seqLabel:""} · Scene ${info.num}</div><div class="tc d-tc">${fmtTC(info.start)} – ${fmtTC(info.start+(s.dur||0))}</div></div><button type="button" class="btn sm dr-pin" data-act="pin" hidden>Pin to right</button><button class="x big" data-act="close" aria-label="Close editor">×</button></div>
<div class="dr-body">
<label class="fld"><span>Scene title</span><input class="d-title" id="d-title" data-f="title" value="${esc(s.title)}" placeholder="Name the scene" enterkeyhint="next" autocapitalize="sentences"></label>
<label class="fld"><span>What happens</span><textarea id="d-summary" data-f="summary" rows="3" class="auto" placeholder="What the audience sees and learns" autocapitalize="sentences">${esc(s.summary)}</textarea></label>
<div class="row2"><label class="fld"><span>Location</span><input id="d-location" data-f="location" value="${esc(s.location)}" placeholder="Where" enterkeyhint="next"></label><label class="fld"><span>Length</span><input class="d-dur" id="d-dur" data-f="dur" value="${fmtDur(s.dur)}" inputmode="numeric" placeholder="90 or 1:30" title="Seconds (90), or minutes:seconds (1:30)" enterkeyhint="done"><small class="fld-hint">seconds, or m:ss</small></label></div>
<div class="qchips" role="group" aria-label="Quick length">${DURQ.map(([v,t])=>`<button type="button" data-act="dur" data-v="${v}" aria-pressed="${s.dur===v}">${t}</button>`).join("")}</div>
<div class="fld"><span>Intensity <b class="d-int-v">${s.intensity}</b> / 10</span><div class="seg" role="group" aria-label="Intensity">${segHTML(s.intensity)}</div></div>
<div class="fld"><span>Colour</span><div class="swatches" role="group" aria-label="Scene colour">${swatchesHTML(s.color,"scolor","Automatic: use the sequence or act colour")}</div></div>
<label class="fld"><span>Why this scene is here</span><textarea id="d-beat" data-f="beat" rows="2" class="auto" placeholder="Story beat or purpose">${esc(s.beat)}</textarea></label>
<label class="fld"><span>Notes</span><textarea id="d-notes" data-f="notes" rows="2" class="auto" placeholder="Shooting ideas, open questions">${esc(s.notes)}</textarea></label>
${S.media?mediaHTML(s):`<div class="media-off"><p>Footage, audio and voice-over go in the production layer. Turn it on when the structure feels settled.</p><button class="btn sm" data-act="media-on">Turn on production layer</button></div>`}
<div class="dr-actions"><span class="dr-al">Move</span><button class="btn sm" data-act="move" data-dir="-1">← Earlier</button><button class="btn sm" data-act="move" data-dir="1">Later →</button><span class="sp"></span><button class="btn sm danger" data-act="del-scene" data-confirm="Tap again to delete">Delete scene</button></div>
</div>
<nav class="dr-nav" aria-label="Go card by card"><button class="btn" data-act="nav" data-dir="-1"${idx<=0?" disabled":""} aria-label="Previous scene">‹ Prev</button><span class="dr-pos">${idx+1} / ${n}</span><button class="btn" data-act="nav" data-dir="1"${idx>=n-1?" disabled":""} aria-label="Next scene">Next ›</button><button class="btn primary" data-act="add-after" title="Add a new scene right after this one">+ Scene</button></nav>`;
  applyFloat(d,wasHidden);
  growAll(d);
  if(focusSel){const el=d.querySelector(focusSel);if(el)el.focus({preventScroll:focusSel==="#dr-tag"})}}

/* ---------- changes ---------- */
/* ---------- undo / redo ----------
   Every change goes through changed(), which keeps the plan as it was before. A burst of typing in one field is one step.
   Steps are kept per plan while the app is open; a plan replaced by another device's version starts a fresh list. */
const HIST_MAX=100,hists=new Map();let hist=null;
function snapS(){const u=S.updatedAt;S.updatedAt=0;const t=JSON.stringify(S);S.updatedAt=u;return t}
function initHist(){const now=snapS(),h=hists.get(S.id);hist=h&&h.last===now?h:{past:[],future:[],last:now};hist.key=null;hists.set(S.id,hist);syncHist()}
function fieldKey(t){if(!t||!/^(INPUT|TEXTAREA)$/.test(t.tagName)||t.type==="checkbox")return null;const d=t.dataset;
  return t.id?"#"+t.id:d.s?`[data-s="${d.s}"][data-f="${d.f}"]`:null}
function record(){const now=snapS();if(now===hist.last)return;
  const ev=window.event,typed=ev&&ev.type==="input",k=typed?fieldKey(ev.target):null,key=k&&k+"|"+openId,t=Date.now();
  const same=key&&key===hist.key&&(ev.isComposing||(t-hist.at<1500&&t-hist.from<5000));
  if(!same){hist.past.push(hist.last);if(hist.past.length>HIST_MAX)hist.past.shift();hist.from=t}
  hist.future=[];hist.last=now;hist.key=key;hist.at=t;syncHist()}
const canUndo=()=>!!(hist&&hist.past.length),canRedo=()=>!!(hist&&hist.future.length);
function syncHist(){document.querySelectorAll("[data-hist]").forEach(b=>{b.disabled=b.dataset.hist==="undo"?!canUndo():!canRedo()})}
function lifting(){return document.body.classList.contains("lifting")||!!root.querySelector(".swiping")}
function undo(){step("past","future")}
function redo(){step("future","past")}
function step(from,to){if(!hist||!hist[from].length||lifting())return;
  const old=S,was=openId,fk=root.contains(document.activeElement)?fieldKey(document.activeElement):null,y=window.scrollY,x=q(".board-wrap").scrollLeft;
  hist[to].push(hist.last);hist.last=hist[from].pop();hist.key=null;
  S=normalize(JSON.parse(hist.last));S.updatedAt=Date.now();query="";
  openId=was&&find(was)?was:null;if(was&&!openId)popHist();
  const at=whatChanged(old,S);if(at)at.open.forEach(id=>fold.f.delete(id));saveFold();
  const od=q(".drawer"),er=!od.hidden&&od.classList.contains("float")?od.getBoundingClientRect():null;
  renderShell();if(er&&openId&&q(".drawer").classList.contains("float"))clampEd(q(".drawer"),er.left,er.top,er.width,er.height);
  q(".board-wrap").scrollLeft=x;window.scrollTo({top:y,behavior:"instant"});
  if(fk){const f=root.querySelector(fk);if(f){f.focus({preventScroll:true});try{f.setSelectionRange(f.value.length,f.value.length)}catch(e){}}}
  if(at){const n=root.querySelector(at.sel);if(n){const r=n.getBoundingClientRect();if(r.top<70||r.top>window.innerHeight-90||r.left<0||r.left>window.innerWidth-60)n.scrollIntoView({block:"center",inline:"center",behavior:"instant"});
    n.classList.add("undone");setTimeout(()=>n.classList.remove("undone"),1600)}}
  document.querySelectorAll(".toast").forEach(t=>t.remove());
  syncHist();if(opts.onChange)opts.onChange(S)}
/* Where to look after an undo: the act, sequence or scene that came back, else the first one that differs. */
function whatChanged(a,b){const ix=st=>{const m=new Map();st.blocks.forEach(k=>{m.set(k.id,JSON.stringify([k.title,k.purpose,k.color]));
      k.sequences.forEach(z=>{m.set(z.id,JSON.stringify([z.title,z.summary,z.color,k.id]));z.scenes.forEach((c,i)=>m.set(c.id,JSON.stringify([c,z.id,i])))})});return m};
  const A=ix(a);let back=null,diff=null;const see=(id,v,sel,open)=>{if(!A.has(id))back=back||{sel,open};else if(A.get(id)!==v)diff=diff||{sel,open}};
  const B=ix(b);b.blocks.forEach(k=>{see(k.id,B.get(k.id),`.blk:has([data-b="${k.id}"])`,[]);k.sequences.forEach(z=>{
    see(z.id,B.get(z.id),k.kind==="act"?`.seq-h:has([data-q="${z.id}"])`:`.blk:has([data-b="${k.id}"])`,[k.id]);z.scenes.forEach(c=>see(c.id,B.get(c.id),`.card[data-scene="${c.id}"]`,[k.id,z.id]))})});
  return back||diff}
function changed(structural,noArc){
  S.updatedAt=Date.now();record();
  if(structural){renderBoard();renderDrawer()}
  if(!noArc)renderArc();updateRuntime();if(query)renderResults();
  if(opts.onChange)opts.onChange(S)}
/* Typing in the editor only changes one card, so redraw just that card (the whole wall when a search is active). */
function refreshCard(id){if(query){renderBoard();return}
  const el=root.querySelector(`.card[data-scene="${id}"]`),f=find(id);if(!el||!f){renderBoard();return}
  const tmp=document.createElement("div");tmp.innerHTML=cardHTML(f.s,layout().scenes.get(id),null,view==="list");const n=tmp.firstElementChild;el.replaceWith(n);growAll(n);syncVoAll()}
function updateRuntime(){const L=layout(),tg=(+S.film.target||0)*60,diff=L.total-tg;
  q(".runtime").innerHTML=`Running time ${fmtDur(L.total)}${tg?` · ${diff>0?`<span class="over">${fmtDur(diff)} over</span>`:`${fmtDur(-diff)} under`}`:""} · ${L.list.length} scenes`}
/* Phone Back button closes the editor instead of leaving the app. */
let histPushed=false;
try{if(history.state&&history.state.spineDrawer)history.replaceState(null,"")}catch(e){}
function pushHist(){if(histPushed)return;try{history.pushState({spineDrawer:1},"");histPushed=true}catch(e){}}
function popHist(){if(!histPushed)return;histPushed=false;try{if(history.state&&history.state.spineDrawer)history.back()}catch(e){}}
window.addEventListener("popstate",()=>{if(histPushed){histPushed=false;if(openId)shut()}});
/* Close the editor and give focus back to the card it was editing. */
function shut(){const id=openId;openId=null;renderDrawer();renderBoard();renderArc();
  const c=root.querySelector(`.card[data-scene="${id}"]`);if(c)c.focus({preventScroll:true})}
function open(id,scroll,focus){unfoldTo(id);const was=openId;openId=id;if(!was)pushHist();renderBoard();renderArc();
  renderDrawer(focus||(TOUCH?"#dr-tag":"#d-title"));
  if(scroll){const c=root.querySelector(`.card[data-scene="${id}"]`);if(c)c.scrollIntoView({block:"nearest",inline:"center",behavior:SMOOTH})}}
function navStep(dir){const L=layout().list,i=L.findIndex(x=>x.s.id===openId),n=L[i+dir];if(n)open(n.s.id,true)}
function addAfter(){const f=find(openId);if(!f)return;const s=newScene();f.q.scenes.splice(f.i+1,0,s);openId=s.id;changed(true);
  const t=q("#d-title");if(t)t.focus();const c=root.querySelector(`.card[data-scene="${s.id}"]`);if(c)c.scrollIntoView({block:"nearest",inline:"center"})}
function closeDrawer(){if(!openId)return false;popHist();shut();return true}
function allSeqs(){const out=[];S.blocks.forEach(b=>b.sequences.forEach(x=>out.push(x)));return out}
function moveTo(id,qid,refId,after){const f=find(id),tq=findSeq(qid);if(!f||!tq)return;
  const [s]=f.q.scenes.splice(f.i,1);let idx=tq.q.scenes.length;
  if(refId){const r=tq.q.scenes.findIndex(x=>x.id===refId);if(r>=0)idx=r+(after?1:0)}
  tq.q.scenes.splice(idx,0,s);changed(true)}
/* Right-click menu for a scene card: Edit / Delete. Closes on Esc, outside click, scroll or resize. */
function closeCardMenu(refocus){if(!ctx)return;const {el,id,off}=ctx;ctx=null;off();el.remove();
  if(refocus){const c=root.querySelector(`.card[data-scene="${id}"]`);if(c)c.focus({preventScroll:true})}}
/* Colour picker for an act or sequence header. */
let swPop=null;
function closeSwatchPop(refocus){if(!swPop)return;const {el,btn,off}=swPop;swPop=null;el.remove();off();if(refocus&&btn&&btn.isConnected)btn.focus({preventScroll:true})}
function showSwatchPop(btn){
  if(swPop&&swPop.btn===btn){closeSwatchPop(true);return}closeSwatchPop();
  const kind=btn.dataset.kind,id=btn.dataset.id,L=layout();let obj,title;
  if(kind==="b"){obj=S.blocks.find(b=>b.id===id);title=L.blocks.get(id).label}
  else{const f=findSeq(id);obj=f&&f.q;title=f?L.blocks.get(f.b.id).label+" · Sequence "+(f.b.sequences.indexOf(f.q)+1):""}
  if(!obj)return;
  const el=document.createElement("div");el.className="sw-pop";el.setAttribute("role","dialog");el.setAttribute("aria-label",title+" colour");
  el.innerHTML=`<div class="ctx-h">${esc(title)} colour</div><div class="swatches">${swatchesHTML(obj.color,"pick",kind==="b"?"Automatic: the act's usual colour":"Automatic: use the act colour")}</div>`;
  document.body.appendChild(el);
  const r=btn.getBoundingClientRect(),w=el.offsetWidth,h=el.offsetHeight;
  el.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left-6))+"px";el.style.top=(r.bottom+6+h>innerHeight-8?Math.max(8,r.top-h-6):r.bottom+6)+"px";
  el.addEventListener("click",e=>{const b=e.target.closest("[data-act=pick]");if(!b)return;obj.color=b.dataset.v;closeSwatchPop();changed(true);
    const nb=root.querySelector(`.sw-btn[data-kind="${kind}"][data-id="${id}"]`);if(nb)nb.focus({preventScroll:true})});
  el.addEventListener("keydown",e=>{const items=[...el.querySelectorAll(".sw")],i=items.indexOf(document.activeElement);
    if(e.key==="Escape"){e.preventDefault();e.stopPropagation();closeSwatchPop(true)}
    else if(e.key==="ArrowRight"||e.key==="ArrowDown"){e.preventDefault();items[(i+1)%items.length].focus()}
    else if(e.key==="ArrowLeft"||e.key==="ArrowUp"){e.preventDefault();items[(i-1+items.length)%items.length].focus()}});
  const outside=e=>{if(!el.contains(e.target)&&e.target!==btn&&!btn.contains(e.target))closeSwatchPop()},gone=()=>closeSwatchPop();
  document.addEventListener("pointerdown",outside,true);addEventListener("resize",gone);addEventListener("blur",gone);
  swPop={el,btn,off(){document.removeEventListener("pointerdown",outside,true);removeEventListener("resize",gone);removeEventListener("blur",gone)}};
  (el.querySelector('.sw[aria-pressed="true"]')||el.querySelector(".sw")).focus({preventScroll:true})}
function showCardMenu(id,x,y){closeCardMenu();const f=find(id);if(!f)return;const info=layout().scenes.get(id);
  const m=document.createElement("div");m.className="ctx-menu";m.setAttribute("role","menu");m.setAttribute("aria-label","Scene "+info.num);
  m.innerHTML=`<div class="ctx-h">${esc(info.num+" · "+(f.s.title||"Untitled scene"))}</div><button role="menuitem" data-ctx="edit">Edit scene<kbd>Enter</kbd></button><button role="menuitem" data-ctx="delete" class="danger">Delete scene<kbd>Del</kbd></button>`;
  document.body.appendChild(m);const w=m.offsetWidth,h=m.offsetHeight;
  m.style.left=Math.max(8,Math.min(x,innerWidth-w-8))+"px";m.style.top=Math.max(8,Math.min(y,innerHeight-h-8))+"px";
  const items=[...m.querySelectorAll("[role=menuitem]")];
  const onDown=e=>{if(!m.contains(e.target))closeCardMenu()},onKey=e=>{
    if(e.key==="Escape"){e.preventDefault();e.stopPropagation();closeCardMenu(true)}
    else if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();const i=items.indexOf(document.activeElement);items[(i+(e.key==="ArrowDown"?1:items.length-1))%items.length].focus()}
    else if(e.key==="Tab")closeCardMenu()},onAway=()=>closeCardMenu();
  m.addEventListener("click",e=>{const b=e.target.closest("[data-ctx]");if(!b)return;const act=b.dataset.ctx;closeCardMenu();
    if(act==="edit")open(id,true,"#d-title");else deleteScene(id)});
  document.addEventListener("pointerdown",onDown,true);document.addEventListener("keydown",onKey,true);
  addEventListener("resize",onAway);addEventListener("scroll",onAway,true);addEventListener("blur",onAway);
  ctx={el:m,id,off(){document.removeEventListener("pointerdown",onDown,true);document.removeEventListener("keydown",onKey,true);
    removeEventListener("resize",onAway);removeEventListener("scroll",onAway,true);removeEventListener("blur",onAway)}};
  items[0].focus({preventScroll:true})}
/* Delete a scene and offer Undo in a note (opts.notify is the app's toast). */
function deleteScene(id){const f=find(id);if(!f)return;const info=layout().scenes.get(id),label="Deleted scene "+info.num+" “"+(f.s.title||"Untitled scene")+"”";
  const snap={qid:f.q.id,i:f.i,s:f.s};if(openId===id){openId=null;popHist()}f.q.scenes.splice(f.i,1);changed(true);
  deletedNote(label)}
/* The note's Undo steps back to just before the delete, so it only works while that is still the latest change. */
function deletedNote(label){if(!opts.notify)return;const h=hist,at=hist.last;
  opts.notify(label,{label:"Undo",fn(){if(hist===h&&hist.last===at)undo();else opts.notify("You have made other changes since. Use ↶ Undo at the top to step back.")}})}
function moveStep(dir){const f=find(openId);if(!f)return;const seqs=allSeqs(),qi=seqs.indexOf(f.q);
  if(dir<0){if(f.i>0)f.q.scenes.splice(f.i-1,0,f.q.scenes.splice(f.i,1)[0]);else if(qi>0)seqs[qi-1].scenes.push(f.q.scenes.splice(f.i,1)[0]);else return}
  else{if(f.i<f.q.scenes.length-1)f.q.scenes.splice(f.i+1,0,f.q.scenes.splice(f.i,1)[0]);else if(qi<seqs.length-1)seqs[qi+1].scenes.unshift(f.q.scenes.splice(f.i,1)[0]);else return}
  changed(true)}
function arm(btn,fn){if(btn.dataset.armed){fn();return}
  btn.dataset.armed="1";const old=btn.textContent;btn.textContent=btn.dataset.confirm||"Confirm";
  setTimeout(()=>{if(btn.isConnected&&btn.dataset.armed){delete btn.dataset.armed;btn.textContent=old}},3500)}
function grow(t){t.style.height="auto";t.style.height=t.scrollHeight+2+"px"}
function growAll(r){r.querySelectorAll("textarea.auto").forEach(grow)}

/* ---------- events ---------- */
function onClick(e){
  if(suppressClick){suppressClick=false;return}
  if(e.target.closest("[data-grip]"))return;
  const dot=e.target.closest(".dot");if(dot){open(dot.dataset.scene,true);return}
  const res=e.target.closest(".res");if(res){openResult(res);return}
  const a=e.target.closest("[data-act]");
  if(!a){if(e.target.closest("input,textarea,select,label"))return;const c=e.target.closest(".card");if(c)toggleLv(c.dataset.scene);return}
  const act=a.dataset.act;
  if(act==="add-scene"){const f=findSeq(a.dataset.q),s=newScene();f.q.scenes.push(s);if(!openId)pushHist();openId=s.id;changed(true);renderArc();renderDrawer("#d-title")}
  else if(act==="view"){view=a.dataset.v;try{localStorage.setItem("spine.view",view)}catch(err){}renderBoard()}
  else if(act==="nav")navStep(+a.dataset.dir);
  else if(act==="fold"){const id=a.dataset.id;fold.f.has(id)?fold.f.delete(id):fold.f.add(id);saveFold();renderBoard();const n=root.querySelector(`.fold[data-id="${id}"]`);if(n)n.focus({preventScroll:true})}
  else if(act==="lvl"){const id=a.dataset.id;toggleLv(id);const n=root.querySelector(`.sc-fold[data-id="${id}"]`);if(n)n.focus({preventScroll:true})}
  else if(act==="lvl-more"||act==="lvl-less"){const id=a.dataset.id;setLv(id,act==="lvl-more"?2:0);refreshCard(id);const n=root.querySelector(`.sc-fold[data-id="${id}"]`);if(n)n.focus({preventScroll:true})}
  else if(act==="edit")open(a.dataset.id,false);
  else if(act==="vo"){const id=a.dataset.id,on=!fold.v[id],f=find(id);if(on)fold.v[id]=1;else delete fold.v[id];saveFold();refreshCard(id);syncVoAll();
    const c=root.querySelector(`.card[data-scene="${id}"]`),n=c&&c.querySelector(on&&f&&!f.s.vo.trim()?'.lv-voice textarea':'[data-act="vo"]');if(n)n.focus({preventScroll:true})}
  else if(act==="vo-all"){if(allVoOn())fold.v={};else{fold.f.clear();allScenes().forEach(x=>{fold.v[x.id]=1;if(!fold.l[x.id])fold.l[x.id]=1})}saveFold();renderBoard()}
  else if(act==="fold-all"){S.blocks.forEach(b=>fold.f.add(b.id));saveFold();renderBoard()}
  else if(act==="fold-titles"){fold.f.clear();fold.l={};saveFold();renderBoard()}
  else if(act==="fold-open"){fold.f.clear();S.blocks.forEach(b=>b.sequences.forEach(q=>q.scenes.forEach(x=>{if(!fold.l[x.id])fold.l[x.id]=1})));saveFold();renderBoard()}
  else if(act==="scolor"){const f=find(openId);if(!f)return;f.s.color=a.dataset.v;a.parentNode.innerHTML=swatchesHTML(f.s.color,"scolor","Automatic: use the sequence or act colour");
    q(".drawer").style.setProperty("--c",layout().scenes.get(f.s.id).color);changed();renderBoard()}
  else if(act==="color")showSwatchPop(a);
  else if(act==="add-after")addAfter();
  else if(act==="int"){const f=find(openId);if(!f)return;f.s.intensity=+a.dataset.v;
    const g=a.parentNode;g.innerHTML=segHTML(f.s.intensity);q(".d-int-v").textContent=f.s.intensity;changed();renderBoard()}
  else if(act==="dur"){const f=find(openId);if(!f)return;f.s.dur=+a.dataset.v;setDurUI(f.s);changed();renderBoard()}
  else if(act==="add-seq"){S.blocks.find(b=>b.id===a.dataset.b).sequences.push(newSeq());changed(true)}
  else if(act==="add-seq-after"){const f=findSeq(a.dataset.q),n=newSeq();f.b.sequences.splice(f.b.sequences.indexOf(f.q)+1,0,n);changed(true);
    const t=q("#qt-"+n.id);if(t){t.scrollIntoView({block:"center",inline:"center",behavior:SMOOTH});t.focus({preventScroll:true})}}
  else if(act==="del-seq")arm(a,()=>{const f=findSeq(a.dataset.q),i=f.b.sequences.indexOf(f.q);if(openId&&f.q.scenes.some(s=>s.id===openId)){openId=null;popHist()}f.b.sequences.splice(i,1);changed(true);
    deletedNote("Deleted sequence “"+(f.q.title||"Sequence "+(i+1))+"” ("+plural(f.q.scenes.length,"scene")+")")});
  else if(act==="add-act"){const i=S.blocks.findIndex(b=>b.id===a.dataset.after);S.blocks.splice(i+1,0,{id:uid(),kind:"act",title:"",purpose:"",sequences:[newSeq()]});changed(true)}
  else if(act==="del-block")arm(a,()=>{const i=S.blocks.findIndex(b=>b.id===a.dataset.b);if(openId&&S.blocks[i].sequences.some(x=>x.scenes.some(s=>s.id===openId))){openId=null;popHist()}const [b]=S.blocks.splice(i,1);changed(true);
    deletedNote("Deleted act “"+(b.title||"Untitled act")+"” ("+plural(b.sequences.reduce((n,x)=>n+x.scenes.length,0),"scene")+")")});
  else if(act==="del-scene")arm(a,()=>{deleteScene(openId)});
  else if(act==="move")moveStep(+a.dataset.dir);
  else if(act==="close")closeDrawer();
  else if(act==="pin"){try{localStorage.setItem("spine.editor",edMode()==="float"?"dock":"float")}catch(err){}applyFloat(q(".drawer"),true)}
  else if(act==="media-on"){S.media=true;q("#f-media").checked=true;changed(true)}
  else if(act==="add-item"){const f=find(openId),list=a.dataset.list,it={id:uid(),type:list==="footage"?FT[1]:AT[0],desc:"",ref:""};f.s[list].push(it);changed();renderBoard();renderDrawer(`#${list}-d-${it.id}`)}
  else if(act==="del-item"){const row=a.closest(".mi"),f=find(openId);f.s[row.dataset.list].splice(+row.dataset.i,1);changed();renderBoard();renderDrawer()}
  else if(act==="dismiss-example"){S.example=false;renderBanner();changed()}
}
function setDurUI(s){const d=q(".drawer"),inp=d.querySelector("#d-dur");if(inp&&document.activeElement!==inp){inp.value=fmtDur(s.dur);inp.classList.remove("bad")}
  const st=layout().scenes.get(s.id).start;d.querySelector(".d-tc").textContent=fmtTC(st)+" – "+fmtTC(st+s.dur);
  d.querySelectorAll('[data-act="dur"]').forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.v===s.dur)));
  const vs=d.querySelector(".vo-slot");if(vs)vs.innerHTML=voMeta(s)}
function bindInner(){
  const board=q(".board"),drawer=q(".drawer"),search=q("#f-search");
  search.addEventListener("input",()=>{query=search.value;renderResults();renderBoard();renderArc()});
  search.addEventListener("keydown",e=>{
    if(e.key==="Enter"){const first=q(".res");if(first){e.preventDefault();openResult(first)}}
    else if(e.key==="Escape"&&search.value){e.preventDefault();e.stopPropagation();search.value="";query="";renderResults();renderBoard();renderArc()}});
  q(".top").addEventListener("input",e=>{const t=e.target;
    if(t.id==="f-title"){S.film.title=t.value;q("#doc-h1").textContent=t.value||"Untitled plan"}else if(t.id==="f-logline"){S.film.logline=t.value;grow(t)}
    else if(t.id==="f-director")S.film.director=t.value;
    else if(t.id==="f-target"){const v=parseInt(t.value,10);S.film.target=isNaN(v)?0:Math.max(0,v)}
    else return;
    changed()});
  q("#f-media").addEventListener("change",e=>{S.media=e.target.checked;changed(true)});
  board.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.isComposing&&e.target.classList.contains("card-title-in")){e.preventDefault();const n=e.target.parentNode.querySelector(".card-sum-in");if(n)n.focus()}});
  board.addEventListener("input",e=>{const t=e.target,k=t.dataset.f;if(!k)return;
    if(t.dataset.s){const f=find(t.dataset.s);if(!f)return;f.s[k]=t.value;
      if(openId===f.s.id){const d=drawer.querySelector({title:"#d-title",summary:"#d-summary",beat:"#d-beat",notes:"#d-notes",vo:"#d-vo"}[k]||"#none");if(d){d.value=t.value;if(d.tagName==="TEXTAREA")grow(d)}}
      if(k==="vo"){const c=t.closest(".card"),m=voMeta(f.s);c.querySelector(".vo-slot").innerHTML=m;const ch=c.querySelector(".chips .chip:last-child");if(ch)ch.classList.toggle("on",!!t.value.trim());
        if(openId===f.s.id){const v=drawer.querySelector(".vo-slot");if(v)v.innerHTML=m}}
      if(t.tagName==="TEXTAREA")grow(t);changed(false,k!=="title");return}
    if(t.dataset.b)S.blocks.find(b=>b.id===t.dataset.b)[k]=t.value;else if(t.dataset.q)findSeq(t.dataset.q).q[k]=t.value;
    if(t.tagName==="TEXTAREA")grow(t);changed()});
  drawer.addEventListener("input",e=>{const t=e.target,f=find(openId);if(!f)return;const s=f.s,row=t.closest(".mi");
    if(row){s[row.dataset.list][+row.dataset.i][t.dataset.k]=t.value;changed(false,true);if(query)renderBoard();return}
    const k=t.dataset.f;if(!k)return;
    if(k==="dur"){const v=parseDur(t.value);t.classList.toggle("bad",v===null);if(v===null)return;s.dur=v;setDurUI(s)}
    else s[k]=t.value;
    const vs=drawer.querySelector(".vo-slot");if(vs&&(k==="vo"||k==="dur"))vs.innerHTML=voMeta(s);
    if(t.tagName==="TEXTAREA")grow(t);
    if(k==="dur"){changed();renderBoard()}         /* length shifts every later timecode */
    else{changed(false,k!=="title");refreshCard(s.id)}});
  let edDrag=null,edSize=null;
  drawer.addEventListener("pointerdown",e=>{if(!drawer.classList.contains("float")||e.button!==0)return;
    const r=drawer.getBoundingClientRect();edSize={w:r.width,h:r.height};
    if(!e.target.closest(".dr-h")||e.target.closest("button,input,textarea,select"))return;
    e.preventDefault();edDrag={dx:e.clientX-r.left,dy:e.clientY-r.top,w:r.width,h:r.height};drawer.classList.add("moving");
    const mv=ev=>{clampEd(drawer,ev.clientX-edDrag.dx,ev.clientY-edDrag.dy,edDrag.w,edDrag.h)};
    const up=()=>{document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",up);drawer.classList.remove("moving");edDrag=null;saveEdPos(drawer)};
    document.addEventListener("pointermove",mv);document.addEventListener("pointerup",up)});
  document.addEventListener("pointerup",()=>{if(!edSize||!drawer.classList.contains("float"))return;const r=drawer.getBoundingClientRect();
    if(Math.abs(r.width-edSize.w)>2||Math.abs(r.height-edSize.h)>2){const b=drawer.getBoundingClientRect();clampEd(drawer,b.left,b.top,b.width,b.height);saveEdPos(drawer)}edSize=null});
  drawer.addEventListener("dblclick",e=>{if(!drawer.classList.contains("float")||!e.target.closest(".dr-h")||e.target.closest("button"))return;
    try{localStorage.removeItem("spine.edpos")}catch(err){}placeBeside(drawer)});
  if(!window.__spineEdResize){window.__spineEdResize=true;addEventListener("resize",()=>{const d=root&&root.querySelector(".drawer");if(!d||d.hidden)return;
    if(d.classList.contains("float")!==(canFloat()&&edMode()==="float"))applyFloat(d,true);
    else if(d.classList.contains("float")){const b=d.getBoundingClientRect();clampEd(d,b.left,b.top,b.width,b.height)}})}
  drawer.addEventListener("change",e=>{if(e.target.id==="d-dur"){const f=find(openId);if(f){e.target.value=fmtDur(f.s.dur);e.target.classList.remove("bad")}}});
  /* Enter on a one-line field moves to the next field, like a phone form. */
  drawer.addEventListener("keydown",e=>{if(e.key!=="Enter"||e.isComposing)return;const nx={"d-title":"#d-summary","d-location":"#d-dur"}[e.target.id];
    if(nx){e.preventDefault();const el=drawer.querySelector(nx);if(el)el.focus()}else if(e.target.id==="d-dur"){e.preventDefault();e.target.blur()}});
  /* Swipe left / right on the editor (outside text fields) to go to the next / previous scene. */
  let sw=null;
  drawer.addEventListener("touchstart",e=>{sw=null;if(e.touches.length!==1||e.target.closest("input,textarea,select,.seg,.qchips"))return;const t=e.touches[0];sw={x:t.clientX,y:t.clientY}},{passive:true});
  drawer.addEventListener("touchend",e=>{if(!sw)return;const t=e.changedTouches[0],dx=t.clientX-sw.x,dy=t.clientY-sw.y;sw=null;
    if(Math.abs(dx)>70&&Math.abs(dy)<Math.abs(dx)*.5)navStep(dx<0?1:-1)},{passive:true});
  let rz=null;
  board.addEventListener("pointerdown",e=>{const g=e.target.closest("[data-grip]");if(!g)return;e.preventDefault();e.stopPropagation();
    const el=g.dataset.grip==="seq"?g.closest(".seq"):g.closest(".card"),r=el.getBoundingClientRect();
    rz={g,el,kind:g.dataset.grip,x:e.clientX,y:e.clientY,w:r.width,h:r.height,moved:false};
    try{g.setPointerCapture(e.pointerId)}catch(err){}el.classList.add("resizing")});
  board.addEventListener("pointermove",e=>{if(!rz)return;const dx=e.clientX-rz.x,dy=e.clientY-rz.y;if(Math.abs(dx)+Math.abs(dy)>2)rz.moved=true;
    if(rz.kind==="seq")rz.el.style.width=Math.round(Math.min(640,Math.max(180,rz.w+dx)))+"px";
    else{rz.el.style.height=Math.round(Math.min(900,Math.max(70,rz.h+dy)))+"px";rz.el.classList.add("sized")}});
  const endRz=()=>{if(!rz)return;const r=rz;rz=null;r.el.classList.remove("resizing");if(!r.moved)return;
    if(r.kind==="seq"){const f=findSeq(r.g.dataset.q);if(f)f.q.w=parseInt(r.el.style.width,10)}
    else{const f=find(r.el.dataset.scene);if(f)f.s.h=parseInt(r.el.style.height,10)}
    changed()};
  board.addEventListener("pointerup",endRz);board.addEventListener("pointercancel",endRz);
  board.addEventListener("dblclick",e=>{const g=e.target.closest("[data-grip]");if(!g)return;e.stopPropagation();
    if(g.dataset.grip==="seq"){const f=findSeq(g.dataset.q);if(f)delete f.q.w}else{const f=find(g.closest(".card").dataset.scene);if(f)delete f.s.h}
    changed(true)});
  board.addEventListener("dragstart",e=>{if(rz){e.preventDefault();return}const c=e.target.closest(".card");if(!c)return;dragId=c.dataset.scene;e.dataTransfer.effectAllowed="move";try{e.dataTransfer.setData("text/plain",dragId)}catch(err){}c.classList.add("dragging")});
  const clearMarks=()=>board.querySelectorAll(".drop-before,.drop-after,.drop-end").forEach(x=>x.classList.remove("drop-before","drop-after","drop-end"));
  board.addEventListener("dragend",()=>{dragId=null;clearMarks();board.querySelectorAll(".dragging").forEach(x=>x.classList.remove("dragging"))});
  board.addEventListener("dragover",e=>{if(!dragId)return;const z=e.target.closest(".scenes");if(!z)return;e.preventDefault();clearMarks();
    const c=e.target.closest(".card");
    if(c&&c.dataset.scene!==dragId){const r=c.getBoundingClientRect();c.classList.add(e.clientY<r.top+r.height/2?"drop-before":"drop-after")}else if(!c)z.classList.add("drop-end")});
  board.addEventListener("drop",e=>{if(!dragId)return;const z=e.target.closest(".scenes");if(!z)return;e.preventDefault();
    const c=e.target.closest(".card");let ref=null,after=false;
    if(c){if(c.dataset.scene===dragId){dragId=null;clearMarks();return}const r=c.getBoundingClientRect();after=e.clientY>=r.top+r.height/2;ref=c.dataset.scene}
    const id=dragId;dragId=null;moveTo(id,z.dataset.drop,ref,after)});

  /* Touch: press and hold a card (~0.4 s), then drag it before or after another card, or to the end of a sequence. */
  let lp=null;
  const cancelLp=()=>{if(lp){clearTimeout(lp.timer);lp=null}};
  const findTarget=()=>{clearMarks();lp.target=null;
    const under=document.elementFromPoint(lp.cx,lp.cy),z=under&&under.closest(".scenes");if(!z||!board.contains(z))return;
    const c=under.closest(".card");
    if(c&&c.dataset.scene!==lp.id){const r=c.getBoundingClientRect(),after=lp.cy>=r.top+r.height/2;c.classList.add(after?"drop-after":"drop-before");lp.target={qid:z.dataset.drop,ref:c.dataset.scene,after}}
    else if(!c){z.classList.add("drop-end");lp.target={qid:z.dataset.drop,ref:null,after:false}}};
  const tick=()=>{if(!lp||!lp.active)return;const wrap=q(".board-wrap"),E=64;let moved=false;
    if(lp.cy<E){scrollBy(0,-14);moved=true}else if(lp.cy>innerHeight-E){scrollBy(0,14);moved=true}
    if(view==="wall"){if(lp.cx<E){wrap.scrollLeft-=14;moved=true}else if(lp.cx>innerWidth-E){wrap.scrollLeft+=14;moved=true}}
    if(moved)findTarget();lp.raf=requestAnimationFrame(tick)};
  const lift=()=>{if(!lp)return;lp.active=true;const r=lp.el.getBoundingClientRect();
    lp.offX=lp.x-r.left;lp.offY=lp.y-r.top;lp.cx=lp.x;lp.cy=lp.y;
    const g=lp.el.cloneNode(true);g.classList.add("lift-ghost");g.classList.remove("sel","hit","dim");g.removeAttribute("id");g.setAttribute("aria-hidden","true");
    g.style.cssText+=`;width:${r.width}px;height:${r.height}px;left:${r.left}px;top:${r.top}px;--c:${getComputedStyle(lp.el).getPropertyValue("--c")}`;
    document.body.appendChild(g);lp.ghost=g;lp.el.classList.add("dragging");document.body.classList.add("lifting");
    if(!lp.mouse)try{navigator.vibrate&&navigator.vibrate(12)}catch(err){}
    findTarget();lp.raf=requestAnimationFrame(tick)};
  const endLift=()=>{if(!lp)return;cancelAnimationFrame(lp.raf);if(lp.ghost)lp.ghost.remove();lp.el.classList.remove("dragging");
    document.body.classList.remove("lifting");clearMarks();lp=null};
  board.addEventListener("touchstart",e=>{lastTouch=Date.now();if(e.touches.length>1){if(lp)onCancel();return}  /* a second finger = pinch zoom: drop any drag or slide */
    if(lp||e.touches.length!==1)return;const c=e.target.closest(".card");if(!c||e.target.closest("[data-grip],input,textarea,button,label"))return;
    const t=e.touches[0];lp={id:c.dataset.scene,el:c,x:t.clientX,y:t.clientY,active:false};lp.timer=setTimeout(lift,420)},{passive:true});
  const onMove=e=>{if(!lp)return;if(e.touches.length>1){onCancel();return}const t=e.touches[0];
    if(!lp.active){const dx=t.clientX-lp.x,dy=t.clientY-lp.y;
      if(lp.swipe){if(e.cancelable)e.preventDefault();swipeMove(dx);return}
      if(Math.hypot(dx,dy)<=10)return;              /* still deciding: tiny jitter */
      if(view==="list"&&dx<0&&Math.abs(dx)>Math.abs(dy)*1.2){clearTimeout(lp.timer);if(e.cancelable)e.preventDefault();swipeMove(dx);return}
      cancelLp();return}                            /* mostly vertical or rightward: let the page scroll */
    const ddx=t.clientX-lp.x,ddy=t.clientY-lp.y;if(Math.abs(ddy)>24)lp.vert=true;
    if(view==="list"&&!lp.vert&&ddx<-30&&Math.abs(ddy)<Math.abs(ddx)*.5){e.preventDefault();toSwipe(ddx);return}   /* held, then slid left: delete gesture, not a drag */
    e.preventDefault();lp.cx=t.clientX;lp.cy=t.clientY;lp.ghost.style.transform=`translate(${lp.cx-lp.x}px,${lp.cy-lp.y}px) rotate(1.5deg) scale(1.03)`;findTarget()};
  const onEnd=e=>{if(!lp)return;if(lp.swipe){e.preventDefault();swipeEnd();return}if(!lp.active){cancelLp();return}
    e.preventDefault();const id=lp.id,tg=lp.target;endLift();if(tg)moveTo(id,tg.qid,tg.ref,tg.after)};
  const onCancel=()=>{if(lp){if(lp.swipe){lp.dx=0;swipeEnd()}else if(lp.active)endLift();else cancelLp()}};
  /* List view: slide a card left to delete it; let go past the threshold to delete, before it to cancel. */
  const toSwipe=dx=>{cancelAnimationFrame(lp.raf);if(lp.ghost)lp.ghost.remove();lp.ghost=null;lp.el.classList.remove("dragging");document.body.classList.remove("lifting");clearMarks();lp.active=false;lp.target=null;swipeMove(dx)};
  const swipeMove=dx=>{const el=lp.el;
    if(!lp.swipe){lp.swipe=true;el.classList.add("swiping");const bg=document.createElement("div");bg.className="swipe-bg";bg.setAttribute("aria-hidden","true");bg.textContent="Delete";
      bg.style.top=el.offsetTop+"px";bg.style.height=el.offsetHeight+"px";el.parentNode.insertBefore(bg,el);lp.bg=bg;lp.limit=Math.min(110,el.offsetWidth*.3)}
    lp.dx=Math.min(0,dx);el.style.transform="translateX("+lp.dx+"px)";
    const armed=lp.dx<-lp.limit;if(armed!==lp.armed){lp.armed=armed;lp.bg.classList.toggle("armed",armed);if(armed)try{navigator.vibrate&&navigator.vibrate(10)}catch(err){}}};
  const swipeEnd=()=>{const s=lp;lp=null;clearTimeout(s.timer);const el=s.el;
    if(s.armed&&s.dx<-s.limit){el.style.transition="transform .16s ease-out,opacity .16s";el.style.transform="translateX(-105%)";el.style.opacity="0";setTimeout(()=>deleteScene(s.id),SMOOTH==="auto"?0:160)}
    else{el.style.transition="transform .18s ease-out";el.style.transform="";setTimeout(()=>{el.classList.remove("swiping");el.style.transition="";if(s.bg)s.bg.remove()},200)}};
  /* Mouse: press on a card and move it (6 px) to lift it; it follows the pointer; release to drop, Esc to cancel. */
  board.addEventListener("pointerdown",e=>{if(e.pointerType!=="mouse"||e.button!==0||lp)return;const c=e.target.closest(".card");
    if(!c||e.target.closest("[data-grip],button,input,textarea,select,label"))return;lp={id:c.dataset.scene,el:c,x:e.clientX,y:e.clientY,active:false,mouse:true}});
  const onPMove=e=>{if(!lp||!lp.mouse)return;
    if(!lp.active){if(Math.hypot(e.clientX-lp.x,e.clientY-lp.y)<6)return;lift();try{getSelection().removeAllRanges()}catch(err){}}
    lp.cx=e.clientX;lp.cy=e.clientY;lp.ghost.style.transform=`translate(${lp.cx-lp.x}px,${lp.cy-lp.y}px) rotate(1.5deg) scale(1.03)`;findTarget()};
  const onPUp=e=>{if(!lp||!lp.mouse)return;if(!lp.active){lp=null;return}const id=lp.id,tg=lp.target;endLift();
    suppressClick=true;setTimeout(()=>{suppressClick=false},0);if(tg)moveTo(id,tg.qid,tg.ref,tg.after)};
  const onPKey=e=>{if(e.key==="Escape"&&lp&&lp.mouse){e.preventDefault();e.stopPropagation();if(lp.active)endLift();else lp=null}};
  if(docTouch){document.removeEventListener("touchmove",docTouch.m);document.removeEventListener("touchend",docTouch.e);document.removeEventListener("touchcancel",docTouch.c);
    document.removeEventListener("pointermove",docTouch.pm);document.removeEventListener("pointerup",docTouch.pu);document.removeEventListener("keydown",docTouch.pk,true)}
  docTouch={m:onMove,e:onEnd,c:onCancel,pm:onPMove,pu:onPUp,pk:onPKey};
  document.addEventListener("touchmove",onMove,{passive:false});document.addEventListener("touchend",onEnd,{passive:false});document.addEventListener("touchcancel",onCancel);
  document.addEventListener("pointermove",onPMove);document.addEventListener("pointerup",onPUp);document.addEventListener("keydown",onPKey,true);
  /* Right-click (or the Menu key) on a card: Edit / Delete. Touch long-presses only suppress the browser menu. */
  board.addEventListener("contextmenu",e=>{const c=e.target.closest(".card");if(!c||e.target.closest("input,textarea"))return;e.preventDefault();
    if(TOUCH||lp||Date.now()-lastTouch<1500)return;
    let x=e.clientX,y=e.clientY;if(!x&&!y){const r=c.getBoundingClientRect();x=r.left+24;y=r.top+24}
    showCardMenu(c.dataset.scene,x,y)});
}


/* Right mouse button held + moved = grab and pan the page (and the Wall board sideways). A right-click without moving still opens menus. */
let pan=null,panUntil=0;
function hScroller(el){for(;el&&el!==document.body;el=el.parentElement){if(el.scrollWidth>el.clientWidth+1&&/(auto|scroll)/.test(getComputedStyle(el).overflowX))return el}return null}
function vScroller(el){for(;el&&el!==document.body;el=el.parentElement){if(el.scrollHeight>el.clientHeight+1&&/(auto|scroll)/.test(getComputedStyle(el).overflowY))return el}return document.scrollingElement||document.documentElement}
function installPan(){
  document.addEventListener("pointerdown",e=>{
    if(e.pointerType!=="mouse"||e.button!==2||!root||!root.contains(e.target))return;
    if(e.target.closest("input,textarea,select,[contenteditable]"))return;
    pan={x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,h:hScroller(e.target),v:vScroller(e.target),on:false,id:e.pointerId}},true);
  document.addEventListener("pointermove",e=>{
    if(!pan||e.pointerId!==pan.id)return;
    if(!(e.buttons&2)){pan=null;document.body.classList.remove("panning");return}
    if(!pan.on){if(Math.hypot(e.clientX-pan.x,e.clientY-pan.y)<5)return;pan.on=true;document.body.classList.add("panning");if(ctx)closeCardMenu(false)}
    const dx=e.clientX-pan.lx,dy=e.clientY-pan.ly;pan.lx=e.clientX;pan.ly=e.clientY;
    if(pan.h)pan.h.scrollLeft-=dx;else if(pan.v)pan.v.scrollLeft-=dx;
    if(pan.v)pan.v.scrollTop-=dy;e.preventDefault()},true);
  const end=e=>{if(!pan||(e.pointerId!==undefined&&e.pointerId!==pan.id))return;if(pan.on)panUntil=Date.now()+600;pan=null;document.body.classList.remove("panning")};
  document.addEventListener("pointerup",end,true);document.addEventListener("pointercancel",end,true);addEventListener("blur",()=>end({}));
  // Windows shows the context menu on button release: swallow it after a pan.
  document.addEventListener("contextmenu",e=>{if(Date.now()<panUntil||(pan&&pan.on)){panUntil=0;e.preventDefault();e.stopImmediatePropagation()}},true)}

function mount(el,state,o){
  if(!root)installPan();
  if(!root)document.addEventListener("click",e=>{const b=e.target.closest("[data-hist]");if(b)b.dataset.hist==="undo"?undo():redo()});
  if(!root)document.addEventListener("keydown",e=>{
    const z=e.key.toLowerCase();if((e.ctrlKey||e.metaKey)&&!e.altKey&&(z==="z"||z==="y")&&!e.isComposing){const t=document.activeElement;
      /* search, dialogs and the plans list keep the browser's own undo */
      if(!(t&&/^(INPUT|TEXTAREA)$/.test(t.tagName)&&(t.id==="f-search"||!root.contains(t)))&&!document.querySelector("#overlay .modal")){e.preventDefault();z==="y"||e.shiftKey?redo():undo();return}}
    const k=e.key.toLowerCase(),typing=/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement&&document.activeElement.tagName);
    if(((e.ctrlKey||e.metaKey)&&(k==="f"||k==="k"))||(k==="/"&&!typing&&!e.ctrlKey&&!e.metaKey)){
      const i=root&&root.querySelector("#f-search");if(i){e.preventDefault();i.focus();i.select()}}});
  if(root!==el){el.addEventListener("click",onClick);
    el.addEventListener("keydown",e=>{const c=e.target.closest&&e.target.closest(".card,.dot");if(c&&c.classList.contains("card")&&e.target===c&&(e.key==="Delete"||e.key==="Backspace")){e.preventDefault();deleteScene(c.dataset.scene);return}if(c&&(e.key==="Enter"||e.key===" ")&&e.target===c){e.preventDefault();if(c.classList.contains("dot"))open(c.dataset.scene,true);else toggleLv(c.dataset.scene)}})}
  root=el;opts=o||{};S=normalize(state);openId=null;loadFold();initHist();renderShell()}
function setState(st){S=normalize(st);if(openId)popHist();openId=null;query="";loadFold();initHist();renderShell()}
function getState(){return S}

return {mount,setState,getState,undo,redo,canUndo,canRedo,closeDrawer,normalize,blankState,exampleState,clone,esc,fmtDur}
})();
