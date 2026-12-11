(()=>{
'use strict';
const CFG=window.StoneConfig,B=window.StoneBattle,C=window.StoneCraft,A=window.StoneArt,O=window.StoneOrders,M=window.StoneMap,F=window.StoneForm, $=s=>document.querySelector(s);
const GEO=window.RiverGeometry,DEPTH=window.RiverDepth,RIG=window.RigMotion;
const exportBattleResult=window.RiverCampaignResult.sessionExporter(()=>{
 const random=new Uint8Array(16);crypto.getRandomValues(random);
 return Array.from(random,n=>n.toString(16).padStart(2,'0')).join('');
});
const campaignBridge=window.RiverCampaignReturn, war=window.RiverWar, params=new URLSearchParams(location.search);
const warId=window.STONE_SCENARIO==='defense'?params.get('war'):null;
let warSiege=null;
if(warId&&war)try{warSiege=war.active(war.read(window.localStorage),warId,'riverbend');}catch{}
if(warSiege){
 $('#warMapLink').textContent='Return to War Map';
 $('#campaignSend').textContent='File report & return to War Map';
 $('#campaignReportNote').textContent='File the siege result to credit War Mode pay and record company injuries.';
}
const requestedCampaignRun=window.STONE_SCENARIO==='defense'?campaignBridge.runId(location.href):null;
let campaignRun=null,campaignPrep=null,campaignTravel=null;
if(requestedCampaignRun)try{
 const requested=campaignBridge.pendingRecord(window.localStorage,requestedCampaignRun);
 if(requested){campaignRun=requestedCampaignRun;campaignPrep=requested.prep??null;campaignTravel=requested.travel??null;}
}catch{/* standalone battle is still available without browser storage */}
if(warSiege){campaignRun=warId;campaignPrep=null;campaignTravel=warSiege.travel;}
let openResultSession=null;
function syncBattleResult(){
 const done=$('#resultHandoff'),payload=exportBattleResult(session);
 done.hidden=!payload;
 const campaignReturn=$('#campaignReturn'),campaignStatus=$('#campaignReturnStatus');
 campaignReturn.hidden=!(campaignRun&&payload);
 if(campaignRun&&payload&&openResultSession!==session){
  const returnTo=(warSiege?'./campaign/war/':'./campaign/')+'?result='+encodeURIComponent(campaignRun);
  const facts=payload.objectives;
  $('#campaignReportFacts').textContent=[payload.outcome==='held'?'Riverbend held':'Riverbend lost',facts.outerGateBreached?'Outer gate breached':'Outer gate intact',
   facts.marketCaptured?'Market fell':'Market held',facts.keepCaptured?'Keep fell':'Keep held'].join(' · ');
  campaignStatus.hidden=true;
  $('#campaignSend').onclick=()=>{
   try{
    const allied=session.state.squads.filter(q=>q.team==='red'&&!q.scout);
    const fallen=allied.filter(q=>!q.campaignCompany).reduce((n,q)=>n+q.units.filter(u=>u.hp<=0).length,0);
    const personnel=allied.filter(q=>q.campaignCompany).flatMap(q=>q.units.filter(u=>u.companySlot).map(u=>({slot:u.companySlot,name:u.name,
     state:u.hp<=0?'dead':u.hp/u.companyMaxHp<=.38?'wounded':u.hp/u.companyMaxHp<=.78?'light':'ready'})));
    const submitted={...payload,garrison:{fallen},...(session.state.campaignTravel?.siegeColumn?{personnel}:{})};
    const saved=warSiege?war.file(window.localStorage,campaignRun,'riverbend',campaignBridge.envelope(campaignRun,submitted))!=='error':
     campaignBridge.save(window.localStorage,campaignRun,submitted);
    if(saved)location.assign(returnTo);
    else{campaignStatus.textContent='The campaign journal could not be saved. Try again, or export your battle result below.';campaignStatus.hidden=false;}
   }catch{campaignStatus.textContent='Browser storage is unavailable. Export your battle result below.';campaignStatus.hidden=false;}
  };
 }
 if(!payload){openResultSession=null;$('#resultDetails').open=false;return;}
 if(openResultSession===session)return;
 openResultSession=session;
 const json=JSON.stringify(payload,null,2)+'\n';
 $('#resultJson').value=json;$('#resultHint').textContent='';
 $('#resultDownload').onclick=()=>{
  const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
  const el=document.createElement('a');el.href=url;el.download=payload.battleId+'-'+payload.runId.slice(0,8)+'.json';
  document.body.append(el);el.click();el.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 };
 $('#resultCopy').onclick=async()=>{
  try{await navigator.clipboard.writeText(json);$('#resultHint').textContent='Battle result copied.';}
  catch{$('#resultJson').focus();$('#resultJson').select();$('#resultHint').textContent='Select and copy the JSON below.';}
 };
}
const V=window.RiverRemakeVisibility;
let fdSight=new Map(),treeSource=null,underCanopy=null;
function cover(){
 const next=A.coverTrees?.();
 if(next!==treeSource){treeSource=next;underCanopy=V.coverIndex(next);}
 return underCanopy;
}
const spotted=(q,u)=>{
 if(q.team===s.playerTeam)return true;
 if(!u&&!q.inBuilding)return q.units.some(v=>v.hp>0&&spotted(q,v));
 const p=u??q,tick=Math.round(s.time*60),key=q.id+':'+(u?.i??'garrison');
 const then=fdSight.get(key);if(then?.tick===tick)return then.yes;
 const yes=V.spotted(s,q,p,cover(),B.canObserve,window.RiverTown?.visible);
 fdSight.set(key,{tick,yes});return yes;
};
const shownFigures=q=>q.team===s.playerTeam?q.units:q.units.filter(u=>u.hp>0&&spotted(q,u));
const shownSquad=q=>q.team===s.playerTeam?q:{...q,units:shownFigures(q)};
const fieldFigure=(q,u)=>!q.inBuilding&&spotted(q,u);
const scenario=window.STONE_SCENARIO==='defense'?'defense':'assault',defending=scenario==='defense';
document.body.classList.toggle('defending',defending);
$(defending?'#scenarioDefense':'#scenarioAssault').setAttribute('aria-current','page');
$('#editionName').textContent='Break the Line · '+(defending?'Hold Riverbend':'Assault Riverbend');
document.title=(defending?'Hold Riverbend':'Assault Riverbend')+' | Houses of Riverbend';
$('#start').textContent=defending?'Begin defense':'Begin assault';
$('#objectiveTitle').textContent=defending?'Hold the castle':'Take the castle';
if(defending){for(const key of ['siege','layers'])$('[data-panel="'+key+'"]').hidden=true;
 for(const b of document.querySelectorAll('[data-order]'))b.hidden=true;
 $('#field').setAttribute('aria-label','Riverbend map. You lead the red garrison. Select friendly squads or open Defense to issue site orders.');
}
const canvas=$('#field'), ctx=canvas.getContext('2d'), budget=O.BUDGET;
// The canvas fills the screen and is drawn at its pixel density so zoomed figures stay sharp.
const W=M.size?.width||1100,H=M.size?.height||660;
let density=1,vw=W,vh=H;
const view=window.StoneCamera.create(W,H),MINI={w:176,h:176*H/W,x:0,y:0};
let ramSelected=false,ramPick='',ramOptionsKey='';
let figures, pan=null, hover=null, flags=[], drag=null, swallow=false;
let duelFollow=null,duelReady=null,combatKey='';
let heroFocus=null,heroFollow=false,heroesRoster=null;
const K=window.StoneBlocks;
// Squads are drawn as soldiers. Only when the map is very small (screen pixels to a map unit,
// as on a phone) are they drawn as blocks.
const BLOCK_SCALE=.6;
const baseSpeed=Math.max(0,CFG.time.speeds.indexOf(CFG.time.defaultSpeed));
let session, s, group=['ward'], paused=false, speed=baseSpeed, dirty=0, last=performance.now();
// armed: an order waiting for its click. nodeDrag: a waypoint being moved. faded: finished legs.
let armed=null, wHeld=false, independent=false, groups={}, nodeDrag=null, pointer=null, faded=[], seen=new Map(), note=null;
const L=window.StoneLayers,layerIds=['front-left','front-right','support','reserve'];
const layerNames={'front-left':'Front left','front-right':'Front right',support:'Support',reserve:'Reserve'};
const facingNames=['East','South-east','South','South-west','West','North-west','North','North-east'];
const layerDefaults=()=>({'front-left':'ward','front-right':'pike',support:'bow',reserve:'reserve'});
let layerSlots=layerDefaults(), layerAngle=0, layerMessage='', mountedLayer=null;
function validateLayer(){
 const ids=Object.values(layerSlots).filter(Boolean);
 return !!(layerSlots['front-left']||layerSlots['front-right'])&&new Set(ids).size===ids.length&&ids.every(id=>mine().some(a=>a.id===id&&B.count(a)&&!a.rout));
}
function syncLayers(){
 const candidates=mine().filter(a=>B.count(a)&&!a.rout);
 const shape=candidates.map(a=>a.id).join(' ');
 for(const select of document.querySelectorAll('[data-layer-slot]')){
  const slot=select.dataset.layerSlot;
  if(select.dataset.shape!==shape){
   select.dataset.shape=shape;
   const items=[['','Choose a squad'],...candidates.map(a=>[a.id,a.name])];
   select.replaceChildren(...items.map(([id,name])=>new Option(name,id)));
  }
  select.value=candidates.some(a=>a.id===layerSlots[slot])?layerSlots[slot]:'';
  for(const o of select.options)o.disabled=!!o.value&&layerIds.some(k=>k!==slot&&layerSlots[k]===o.value);
 }
 const valid=validateLayer(),active=s.mode!=='ended';
 const p=$('#layerPlace'),r=$('#layerRelease');
 p.disabled=!valid||!active||!L;p.setAttribute('aria-pressed',String(armed==='layerPlace'));
 const readyReserve=mountedLayer&&!mountedLayer.released&&candidates.some(a=>a.id===mountedLayer.slots.reserve);
 r.disabled=!readyReserve||s.mode!=='battle'||!mountedLayer?.fronts.some(id=>candidates.some(a=>a.id===id));r.setAttribute('aria-pressed',String(armed==='layerRelease'));
 $('#layerHeading').textContent=facingNames[layerAngle];
 const status=layerMessage||(armed==='layerPlace'?'Click open ground to place the line. Esc cancels.':armed==='layerRelease'?'Click a front squad to send the reserve. Esc cancels.':!valid?'Assign at least one front squad. Use each squad once.':'Ready to place. The reserve holds until you release it.');
 if($('#layerStatus').textContent!==status)$('#layerStatus').textContent=status;
}
function rotateLayer(step){layerAngle=(layerAngle+step+8)%8;layerMessage='';sync();}
function layerMode(mode){armed=armed===mode?null:mode;layerMessage='';sync();}
function layerPreview(x,y){return L&&validateLayer()?B.layerPreview(s,layerSlots,{x,y,face:layerAngle*Math.PI/4}):null;}
function drawLayerPreview(){
 if(armed!=='layerPlace'||!pointer)return;
 const {x,y}=view.toWorld(pointer.x,pointer.y),p=layerPreview(x,y);
 if(!p)return;
 const good=p.ok, color=good?'#c7e8e1':'#ff927c';
 for(const spot of p.positions||[]){
  ctx.save();ctx.translate(spot.x,spot.y);ctx.rotate(spot.face??(layerAngle*Math.PI/4));
  ctx.setLineDash([3,3]);ctx.strokeStyle=color;ctx.fillStyle=good?'#5dc8bb35':'#ff75682d';ctx.lineWidth=1.3;
  const q=s.squads.find(a=>a.id===spot.id),f=q?B.footprint(q):{depth:26,width:50};
  ctx.fillRect(-f.depth/2,-f.width/2,f.depth,f.width);ctx.strokeRect(-f.depth/2,-f.width/2,f.depth,f.width);ctx.setLineDash([]);
  line(14,0,22,0,color,1);line(22,0,17,-4,color,1);line(22,0,17,4,color,1);
  ctx.restore();
  badge(spot.x,spot.y+33,layerNames[spot.slot]||spot.slot,good?'blue':'red');
 }
 if(!good)badge(x,y-22,p.reason||'Not enough room','red');
}
let queueShut=true, queueFormation=false, formFeedback='';
const formationIds=['line','guard','column','pike','wedge','square','loose','testudo','echelon-left','echelon-right','stagger'];
const roleNotes={guard:'Swords and spears only',pike:'Spears only',wedge:'Cavalry only',square:'Spears only',testudo:'Swords and spears only','echelon-left':'Swords and spears only','echelon-right':'Swords and spears only',stagger:'Archers only'};
const shortForms={line:'LINE',guard:'SHIELD WALL',column:'COLUMN',pike:'PIKE BLOCK',wedge:'WEDGE',square:'SQUARE',loose:'LOOSE',testudo:'TESTUDO'};
const formKeys={line:'Q',guard:'E',column:'R'};
const formationName=id=>F.get(id)?.name||F.library[id]?.name||id;
const formationOptions=new Map(formationIds.map(id=>{
 const b=document.createElement('button'),title=document.createElement('strong'),label=document.createElement('span'),key=document.createElement('kbd'),detail=document.createElement('small'),reason=document.createElement('small');
 b.type='button';b.dataset.formationOption=id;b.setAttribute('aria-pressed','false');
 label.textContent=formationName(id);key.textContent=formKeys[id]||'';key.hidden=!formKeys[id];
 title.append(label,key);detail.textContent=F.library[id]?.summary||'';reason.className='form-reason';b.append(title,detail,reason);
 $('#formationGrid').append(b);return [id,{b,reason}];
}));
function syncFormations(squads){
 const n=squads.length, finished=s.mode==='ended';
 const summary=n===1?squads[0].name+' · '+formationName(squads[0].formation):n?n+' squads selected':'Select a friendly squad';
 $('#formSelection').textContent=summary;
 $('#formQueue').disabled=!n||finished;$('#formQueue').setAttribute('aria-pressed',String(queueFormation));$('#formQueue').textContent=queueFormation?'Queue next ✓':'Queue next';
 for(const f of document.querySelectorAll('[data-f],[data-formation-option]')){
  const id=f.dataset.f||f.dataset.formationOption,eligible=squads.filter(v=>F.eligible(v,id)),partial=eligible.length<n;
  f.disabled=finished||!eligible.length;f.setAttribute('aria-pressed',String(!!n&&squads.every(a=>a.formation===id)));
  const reason=!n?'Select a squad':finished?'Battle complete':!eligible.length?(roleNotes[id]||'Not available for these squads'):partial?eligible.length+' of '+n+' squads eligible':'';
  const option=formationOptions.get(id);
  if(option?.b===f){option.reason.hidden=!reason;option.reason.textContent=reason;}
  else f.title=reason||F.library[id].summary;
 }
 $('#formAdvice').textContent=formFeedback||(queueFormation?'Next drill will run after your existing orders.':'Click to reform. Hold Shift or tap Queue next to put the change after existing orders.');
 const rivals=s.squads.filter(v=>enemy(v)&&B.count(v)&&spotted(v));
 const el=$('#rivalForms');el.hidden=!rivals.length;
 const readout=rivals.map(v=>v.name+': '+formationName(v.formation)).join(' · ');
 if(el.dataset.readout!==readout){
  el.dataset.readout=readout;const label=document.createElement('strong');label.textContent='Rival formations · ';el.replaceChildren(label,readout);
 }
}
const words={ram:'Break the outer gate',ladder:'Narrow crossing · can be repelled',tower:'Fast crossing · longer approach'};
const names={swords:'Infantry',spears:'Spears',archers:'Archers',cavalry:'Cavalry'}, special={swords:'Steel wall',spears:'Brace',archers:'Volley',cavalry:'Charge'};
const PX=window.RiverPresentation;
let rigSteps=new WeakMap(),drawFraction=1,sceneCache=new Map(),sceneProfile='';
function rigTick(state,dt){
 for(const q of state.squads)for(const u of q.units){
  if(u.hp<=0)continue;
  const r=rigSteps.get(u);
  if(!r){rigSteps.set(u,{x:u.x,y:u.y,px:u.x,py:u.y,z:u.z,fall:u.fall,angle:u.angle,pa:u.angle,gait:u.i*.48,pg:u.i*.48,speed:0});continue;}
  const dx=u.x-r.x,dy=u.y-r.y,d=Math.hypot(dx,dy),continuous=d<8&&r.z===u.z&&!r.fall&&!u.fall;
  r.px=continuous?r.x:u.x;r.py=continuous?r.y:u.y;r.pa=continuous?r.angle:u.angle;r.pg=r.gait;
  const actual=continuous?d/dt:0;
  r.speed=continuous?r.speed*.65+actual*.35:0;
  if(continuous&&actual>2.5)r.gait+=d*(2*Math.PI/(q.role==='cavalry'?19:12));
  if(continuous&&d>.065){
   r.vx=(r.vx??dx)*.74+dx*.26;r.vy=(r.vy??dy)*.74+dy*.26;
   if(Math.hypot(r.vx,r.vy)>.045)r.heading=Math.atan2(r.vy,r.vx);
  }else if(!continuous||r.speed<3){r.vx=r.vy=undefined;r.heading=undefined;}
  r.x=u.x;r.y=u.y;r.angle=u.angle;r.z=u.z;r.fall=u.fall;
 }
}
const staticKinds=new Set(['wall','curtain','tower','landing','stair-cheeks','stair','house','prop','tree']);
function sceneItem(e){
 const p=e.p??(e.r?[[e.x-e.r,e.y-e.r],[e.x-e.r,e.y+e.r],[e.x+e.r,e.y-e.r],[e.x+e.r,e.y+e.r]]:[[e.x,e.y],[e.x,e.y+e.d],[e.x+e.w,e.y],[e.x+e.w,e.y+e.d]]);
 const points=p.map(([x,y])=>view.projectVector(x,y));
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
 const tree=e.kind==='tree',dynamic=e.kind==='gear'||e.kind.includes('rubble')||e.kind.includes('ruin'),pad=tree?e.r*1.25:dynamic?80:24;
 const l=Math.floor(Math.min(...xs)-pad),r=Math.ceil(Math.max(...xs)+pad);
 const t=Math.floor(Math.min(...ys)-(tree?e.r*2.4:(e.h??0)+36)),b=Math.ceil(Math.max(...ys)+pad);
 if(![l,r,t,b].every(Number.isFinite)||r<=l||b<=t)return {depth:DEPTH.sceneDepth(view,e),paint:()=>DEPTH.draw(ctx,view,e)};
 const p0=view.projectVector(view.x,view.y),k=view.scale;
 if((r-p0.x)*k<0||(l-p0.x)*k>vw||(b-p0.y)*k<0||(t-p0.y)*k>vh)return null;
 const live=e.gate||e.fracture!==undefined||e.fire||e.burning||e.damage;
 const cacheable=staticKinds.has(e.kind)&&!live&&(!e.cut||tree||e.kind==='house');
 const detail=k>1.30?2:k>.90?1:k>.57?0:-1,pixel=detail===2?2.5:detail===1?1.65:detail===0?1.2:.9;
 const profile=view.heading+':'+detail;
 if(sceneProfile!==profile){sceneProfile=profile;sceneCache.clear();}
 const paint=()=>{
  if(!cacheable){DEPTH.draw(ctx,view,e);return;}
  const key=[e.kind,p.flat().join(','),e.h??e.r,e.step??'',e.gateJamb??'',!!e.cut].join(':');
  let entry=sceneCache.get(key);
  if(!entry){
   const art=document.createElement('canvas'),cw=r-l,ch=b-t;
   art.width=Math.ceil(cw*pixel);art.height=Math.ceil(ch*pixel);
   if(art.width*art.height>360000){DEPTH.draw(ctx,view,e);return;}
   const c=art.getContext('2d'),[ma,mb,mc,md]=view.matrix;
   c.setTransform(ma*pixel,mb*pixel,mc*pixel,md*pixel,-l*pixel,-t*pixel);
   DEPTH.draw(c,view,e);
   entry={art,tl:view.unprojectVector(l,t),w:art.width/pixel,h:art.height/pixel};
   if(sceneCache.size>340)sceneCache.delete(sceneCache.keys().next().value);
   sceneCache.set(key,entry);
  }
  ctx.save();ctx.translate(entry.tl.x,entry.tl.y);ctx.transform(...view.billboard);
  ctx.drawImage(entry.art,0,0,entry.w,entry.h);ctx.restore();
 };
 return {depth:DEPTH.sceneDepth(view,e),paint};
}
function paintProjectile(ar,angle,fire=false){
 const life=ar.life;
 if(!(life>0))return;
 const t=Math.max(0,Math.min(1,(ar.time-(1-drawFraction)*O.TICK)/life));
 const at=PX.flight(ar,t,fire?9:11,fire?4:7,fire?26:undefined,fire?0:4.6);
 const ok=p=>!ar.opp||!(V.sealed(s,{team:ar.opp.team==='blue'?'red':'blue'},p)||V.canopyHidden(s,{team:ar.opp.team==='blue'?'red':'blue'},p,cover()));
 if(!ok({...at,z:at.z>.5?1:0}))return;
 const toScreen=p=>{
  const z=p.h+(angle?DEPTH.H*p.z:0);
  const v=angle?DEPTH.raised(view,p.x,p.y,z):[p.x,p.y-z];
  return view.toScreen(...v);
 };
 const head=toScreen(at);
 const next=PX.flight(ar,t<.98?t+.014:t-.014,fire?9:11,fire?4:7,fire?26:undefined,fire?0:4.6),d=toScreen(next);
 const tangent=t<.98?{x:2*head.x-d.x,y:2*head.y-d.y}:d;
 ctx.save();ctx.setTransform(density,0,0,density,0,0);
 PX.drawArrow(ctx,head,tangent,view.scale,fire);ctx.restore();
}
function paintArrowLandings(angle){
 for(const e of window.RiverAngleArt.arrivals(s)){
  if(e.team!==playerTeam()&&(!B.canObserve(s,playerTeam(),e.x,e.y,e)))continue;
  if(V.sealed(s,e,e)||V.canopyHidden(s,e,e,cover()))continue;
  const z=(angle?DEPTH.H*(e.z||0):0)+(e.landed?7:2);
  const hit=angle?DEPTH.raised(view,e.x,e.y,z):[e.x,e.y-z];
  const at=view.toScreen(...hit),age=s.time-e.at,k=Math.min(1.55,view.scale);
  ctx.save();ctx.setTransform(density,0,0,density,0,0);
  ctx.globalAlpha=Math.max(0,1-age/.26)*.82;
  ctx.strokeStyle=e.landed?'#dfc893':'#b6a58a';ctx.lineWidth=Math.max(.7,k*.72);ctx.beginPath();
  const spread=(1+age*8)*k;
  for(const [dx,dy] of [[-1,-.65],[.7,-1.2],[1,.28]]){
   ctx.moveTo(at.x+dx*spread*.45,at.y+dy*spread*.45);
   ctx.lineTo(at.x+dx*spread*1.55,at.y+dy*spread*1.55);
  }
  ctx.stroke();ctx.restore();
 }
}
function reset(){closeLens();if(challengeUI.open)challengeUI.close();if($('#reserveArrival').open)$('#reserveArrival').close();championsRendered=null;championsAnimation=null;duelFollow=null;duelReady=null;ramSelected=false;ramPick='';ramOptionsKey='';if($('#captainScroll').open)$('#captainScroll').close();captainRendered=null;rigSteps=new WeakMap();heroFocus=null;heroFollow=false;heroesRoster=null;willMarker=null;willPicking=false;willStatus='';willRosterKey='';fdSight.clear();fdDraft=[];fdAlt=null;fdPick=null;fdEdit=-1;fdGesture=null;fdNotice='';fdKey={};session=O.create({scenario});s=session.state;order('foundation',{action:'enable',...(campaignPrep?{campaignPrep}:{}),...(campaignTravel?{campaignTravel}:{})});townFeedback='';defenseDispatch='';defenseKey=null;figures=window.StoneSoldiers.create();view.overview();group=[s.squads.find(a=>a.team===playerTeam())?.id].filter(Boolean);groups={};queueFormation=false;formFeedback='';armed=null;nodeDrag=null;faded=[];seen=new Map();note=null;drag=null;paused=false;speed=baseSpeed;layerSlots=layerDefaults();layerAngle=0;layerMessage='';mountedLayer=null;$('#cards').replaceChildren();openPanel(null);sync();}
// Fits the canvas to the window and keeps the field clear of the bars.
function layout(){
 vw=window.innerWidth;vh=window.innerHeight;density=Math.min(1.6,window.devicePixelRatio||1,Math.max(1,Math.sqrt(3_250_000/(vw*vh))));
 const top=$('.top').offsetHeight,bottom=$('.hud').offsetHeight,root=document.documentElement.style;
 root.setProperty('--top',top+'px');root.setProperty('--bottom',bottom+'px');
 if(canvas.width!==Math.round(vw*density)||canvas.height!==Math.round(vh*density)){canvas.width=Math.round(vw*density);canvas.height=Math.round(vh*density);}
 view.fit(vw,vh,{top,bottom});
 MINI.x=12;MINI.y=vh-bottom-MINI.h-44;
}
// One panel at a time, opened from the bar at the bottom.
function openPanel(name){
 if(name!=='town'&&townPicking())armed=null;
 if(name!=='siege')ramSelected=false;
 for(const button of document.querySelectorAll('[data-panel]')){
  const open=button.dataset.panel===name;button.setAttribute('aria-expanded',String(open));$('#panel-'+button.dataset.panel).hidden=!open;
 }
}
const shown=()=>document.querySelector('[data-panel][aria-expanded=true]')?.dataset.panel;
const togglePanel=name=>openPanel(shown()===name?null:name);
const playerTeam=()=>s?.playerTeam||(defending?'red':'blue');
const ally=v=>!!v&&v.team===playerTeam();
const enemy=v=>!!v&&!ally(v);
const mine=()=>s.squads.filter(ally);
// The selected squads that still stand. The first leads: the command bar describes it.
const picked=()=>group.map(id=>s.squads.find(v=>v.id===id)).filter(v=>v&&B.count(v));
function q(){return picked()[0]||s.squads.find(v=>v.id===group[0]);}
function cost(){return O.cost(s);}
// Every change to the battle goes through here, so it is recorded for replay.
function order(type,detail){return O.issue(session,{type,...detail});}
const each=(type,detail)=>picked().map(a=>order(type,{squad:a.id,...detail}));
function clear(id){
 if(s.mode!=='battle'||(defending&&!s.squads.some(v=>v.id===id&&enemy(v))))return;
 const c=s.craft.find(m=>m.id===id);
 // An engine takes one crew, so a group stops at the first squad able to man it.
 if(c&&!C.routeReady(c)&&!(id==='ram'&&s.gates.outer===0))picked().some(a=>order('command',{squad:a.id,target:id}));
 else each('command',{target:id});
 sync();
}
// A right-drag: from a selected squad it turns where it stands, from open ground it moves there
// and ends facing the way you dragged.
function dragFacing(from,to,queued){
 const angle=Math.atan2(to.y-from.y,to.x-from.x),turning=picked().some(a=>Math.hypot(a.x-from.x,a.y-from.y)<30);
 if(!turning)moveTo(from.x,from.y,queued?'queue':'move',angle);
 else if(s.mode==='battle')each('face',{angle});
 else for(const a of picked())order('move',{squad:a.id,x:a.x,y:a.y,face:angle});
 sync();
}
// Where each selected squad would go. In the open field a group keeps its arrangement.
function destinations(x,y){
 const squads=picked();
 const open=!defending&&(s.mode==='deploy'||x<M.clickRegions.westX),limit=v=>Math.max(-100,Math.min(100,v));
 const cx=squads.reduce((n,a)=>n+a.x,0)/squads.length,cy=squads.reduce((n,a)=>n+a.y,0)/squads.length;
 return squads.map(a=>open&&squads.length>1?{a,x:Math.min(x+limit(a.x-cx),M.clickRegions.westX-1),y:y+limit(a.y-cy)}:{a,x,y});
}
// A group marches at its slowest squad's pace unless told to move independently.
const together=()=>!independent&&picked().length>1?{pace:Math.min(...picked().map(B.pace))}:{};
// A move or waypoint.
function moveTo(x,y,type='move',face){
 for(const d of destinations(x,y))order(type,{squad:d.a.id,x:d.x,y:d.y,...together(),...(face===undefined?{}:{face})});
 sync();
}
// The click that completes an attack-move or a guard order.
function aimed(mode,x,y,friend,append){
 if(mode==='attackmove')for(const d of destinations(x,y))order('attackmove',{squad:d.a.id,x:d.x,y:d.y,append,...together()});
 else if(ally(friend))for(const a of picked().filter(a=>a!==friend))order('guard',{squad:a.id,friend:friend.id,append});
 else for(const d of destinations(x,y))order('guard',{squad:d.a.id,x:d.x,y:d.y,append});
 sync();
}
function arm(mode){armed=armed===mode||!picked().length?null:mode;sync();}
function tell(text){note={text,until:performance.now()+2600};sync();}
// The waypoints of the selected squads, and the one under a screen point.
const waypoints=()=>picked().flatMap(a=>(B.course(s,a)?.marks||[]).map(m=>({...m,squad:a.id})));
function nodeAt(at){
 if(!at)return null;
 return waypoints().reverse().find(m=>{const p=view.toScreen(...m.point);return Math.hypot(p.x-at.x,p.y-at.y)<11;})||null;
}
function removeAt(at){
 const node=nodeAt(at);
 if(node){order('remove',{squad:node.squad,index:node.index});sync();return true;}
 return false;
}
// Delete takes the waypoint under the pointer, or the last order of each selected squad.
function deleteOrder(){
 if(removeAt(pointer))return;
 for(const a of picked())if(a.orders.length)order('remove',{squad:a.id,index:a.orders.length-1});
 sync();
}
function pickGroup(digit,add){
 const saved=(groups[digit]||[]).filter(id=>s.squads.some(a=>a.id===id&&B.count(a)));
 if(saved.length){group=add?[...new Set([...group,...saved])]:saved;sync();}
 else if(mine()[digit-1])choose(mine()[digit-1].id,add);
}
function toggle(id){if(id==='ram'){openRam();return;}if(s.mode!=='deploy'){clear(id);return;}order('engine',{id});sync();}
const ramObject=()=>s.craft.find(m=>m.id==='ram');
function openRam(){
 if(defending)return;
 const choice=picked().find(q=>!B.ramCrewCheck(s,q));
 if(choice)ramPick=choice.id;
 armed=null;ramSelected=true;openPanel('siege');sync();
}
function syncRam(){
 const ram=ramObject(),button=$('#ramFocus'),depl=s.mode==='deploy';
 button.hidden=defending||(!depl&&!ram?.enabled);
 button.setAttribute('aria-expanded',String(ramSelected&&shown()==='siege'));
 const pending=s.nativeDispatches?.findLast(d=>!d.delivered&&d.order.type==='ramCrew');
 const recent=s.nativeDispatches?.findLast(d=>d.order.type==='ramCrew');
 button.textContent=pending?'Ram · Order en route':ram?.status==='ramming'?'Ram · Striking gate':'Ram';
 $('#ramOrders').hidden=!ramSelected||defending;
 if(defending||!ramSelected||!ram)return;
 const box=$('#ramCrewChoice'),label=$('#ramCrewLabel'),go=$('#ramAssign'),loadout=$('#ramLoadout');
 const eligible=mine().filter(q=>!B.ramCrewCheck(s,q));
 const current=mine().find(q=>q.id===ram.crew);
 const key=eligible.map(q=>q.id+':'+B.count(q)).join('|');
 if(key!==ramOptionsKey||!box.options.length){
  ramOptionsKey=key;box.replaceChildren(...eligible.map(q=>new Option(q.name+' · '+B.count(q)+' available',q.id)));
 }
 if(!eligible.some(q=>q.id===ramPick))ramPick=eligible.find(q=>q.id===current?.id)?.id||eligible[0]?.id||'';
 box.value=ramPick;
 const cannot=!ram.enabled||ram.hp<=0||s.gates.outer<=0;
 const assigned=current?.id===ramPick;
 label.hidden=box.hidden=cannot;
 box.disabled=!!pending;
 go.disabled=depl||s.mode!=='battle'||!ramPick||!!pending||assigned||cannot;
 go.textContent=assigned?'Crew assigned':'Crew & Advance';
 loadout.hidden=!depl;loadout.textContent=ram.enabled?'Remove ram from loadout':'Include ram in loadout';
 const q=picked()[0],why=B.ramCrewCheck(s,q);
 $('#ramStatus').textContent=cannot?(why||C.statusLabel(ram)):
  pending?'Crew order in transit · '+Math.max(0,pending.at-s.time).toFixed(1)+'s to arrive.':
  current?current.name+' · '+C.statusLabel(ram)+' · Outer gate '+Math.ceil(s.gates.outer)+' HP.':
  recent?.accepted===false?'Crew order refused on arrival. Choose a steady infantry crew outside and try again.':
  depl?'Choose a crew, then start or use Plan first to send the order.':
  eligible.length?'Pick an infantry squad. Once assigned, the ram advances and strikes the gate automatically.':why||'No eligible infantry crew.';
}
$('#ramFocus').onclick=openRam;
$('#ramCrewChoice').onchange=e=>{ramPick=e.currentTarget.value;sync();};
$('#ramLoadout').onclick=()=>{order('engine',{id:'ram'});sync();};
$('#ramAssign').onclick=()=>{if(ramPick)order('ramCrew',{squad:ramPick});sync();};
function shuffle(){order('start');openPanel(null);sync();}
function pause(){if(s.mode==='battle'&&!$('#captainScroll').open&&!$('#reserveArrival').open&&!challengeLocked()){paused=!paused;sync();}}
function choose(id,add=false){
 duelFollow=null;
 if(!mine().some(a=>a.id===id&&B.count(a)))return;
 formFeedback='';
 if(!add)group=[id];
 else if(!group.includes(id))group.push(id);
 else if(group.length>1)group=group.filter(v=>v!==id);
 sync();
}
// The order list of each selected squad. It is rebuilt only when the orders change, so a
// button is not replaced while it is being clicked.
function syncQueue(){
 const lists=picked().filter(a=>a.orders.length),box=$('#queue'),body=$('#queuelist');
 box.hidden=!lists.length||!!shown()||s.mode==='ended';
 $('#queuetoggle').setAttribute('aria-expanded',String(!queueShut));body.hidden=queueShut;
 $('#queuetoggle').textContent='Orders · '+lists.reduce((n,a)=>n+a.orders.length,0);
 const shape=lists.map(a=>a.id+':'+a.orders.map(o=>o.type).join()).join('|');
 if(body.dataset.shape!==shape){
  body.dataset.shape=shape;body.replaceChildren();
  for(const a of lists){
   const name=document.createElement('strong'),list=document.createElement('ol');name.textContent=a.name;
   a.orders.forEach((o,index)=>{
    const item=document.createElement('li'),text=document.createElement('span'),remove=document.createElement('button');
    remove.textContent='×';remove.setAttribute('aria-label','Remove order '+(index+1)+' of '+a.name);
    remove.onclick=()=>{order('remove',{squad:a.id,index});sync();};item.append(text,remove);list.append(item);
   });
   body.append(name,list);
  }
 }
 const items=body.querySelectorAll('li');let n=0;
 for(const a of lists)a.orders.forEach((o,index)=>{
  const item=items[n++];item.classList.toggle('now',index===0&&o.status!=='done');item.classList.toggle('done',o.status==='done');
  const target=o.type==='ATTACK'&&s.squads.find(t=>t.id===o.params.target);
  item.firstChild.textContent=(target&&!spotted(target)?'Attack · target out of sight':B.describe(s,o))+(index===0&&a.blocked?' · blocked':'');
 });
}
const cursorImage=(shape,fallback)=>"url('data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24">'+shape+'</svg>')+"') 4 4, "+fallback;
const CURSORS={
 attack:cursorImage('<path d="M3 3l5 1 10 10-4 4L4 8zM13 19l6-6M17 17l4 4" fill="#ff8a70" stroke="#1a0d0a" stroke-width="1.6" stroke-linejoin="round"/>','crosshair'),
 guard:cursorImage('<path d="M12 3l8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6z" fill="#8fe08a" stroke="#0d1a0d" stroke-width="1.6"/>','pointer'),
 invalid:cursorImage('<path d="M5 5l14 14M19 5L5 19" stroke="#1a0d0a" stroke-width="6"/><path d="M5 5l14 14M19 5L5 19" stroke="#ff8a70" stroke-width="3"/>','not-allowed')
};
// Says what a click would do where the pointer is.
function setCursor(){
 let look='default';
 if(pointer&&s.mode!=='ended'){
  const w=view.toWorld(pointer.x,pointer.y),over=squadAt(w.x,w.y),some=picked().length;
  if(townPicking())look='crosshair';
  else if(armed==='layerPlace')look=layerPreview(w.x,w.y)?.ok?'copy':CURSORS.invalid;
  else if(armed==='guard'||armed==='reinforce'||armed==='layerRelease')look=CURSORS.guard;
  else if(armed==='attackmove'||wHeld&&some)look=CURSORS.attack;
  else if(nodeDrag||nodeAt(pointer))look='grab';
  else if(ally(over))look='pointer';
  else if(!some)look='default';
  else if(enemy(over))look=CURSORS.attack;
  else if(!defending&&s.mode==='deploy'&&w.x>M.deploy.maxX)look=CURSORS.invalid;
  else if(!defending&&w.x>M.clickRegions.westX&&w.x<M.clickRegions.wallX&&picked().every(a=>a.role==='cavalry'))look=CURSORS.invalid;
  else look='move';
 }
 canvas.style.cursor=look;
}
function syncClash(a,n){
 const val=a?Math.max(0,Math.min(1,a.integrity??1)):1;
 const el=$('#integrity');
 el.hidden=!a||!B.count(a);
 const posture=a?.pullRisk>.3?' · EXPOSED WITHDRAWAL':a?.moraleShockUntil>s.time?' · SAW ALLIES ROUT':a?.stairActive?' · TWO FILES':a?.stairWidth>.025?' · REFORMING '+Math.round((1-a.stairWidth)*100)+'%':a?.role==='cavalry'&&s.time<(a.chargeUntil||0)?' · MOMENTUM '+Math.round((a.chargeRun||0)/82*100)+'%':'';
 el.textContent='Integrity '+Math.round(val*100)+'%'+(a?.brokenFormation?' · BROKEN FORMATION':posture);
 el.classList.toggle('broken',!!a?.brokenFormation);
 const clash=a&&B.count(a)?B.clash?.(s,a):null;
 $('#clashDetails').hidden=!clash;
 if(clash){
  const foe=s.squads.find(v=>v.id===clash.opponent),edge=Math.max(0,Math.min(1,clash.advantage??.5));
  const call=edge>=.59?'Your edge':edge<=.41?'Rival edge':'Even';
  $('#clashTitle').textContent=(foe?.name||'Enemy')+' · '+call;
  $('#clashPressure').textContent='Pressure '+Math.round((clash.pressure??0)*100)+'%';
  $('#clashMeter').value=edge;
  $('#clashMeter').setAttribute('aria-valuetext',call+' against '+(foe?.name||'enemy')+'; pressure '+Math.round((clash.pressure??0)*100)+'%');
  $('#clashTitle').title='Pressure '+Math.round((clash.pressure??0)*100)+'%';
 }
 const rally=$('#rally'),team=picked();
 const ready=team.filter(v=>!v.rout&&!v.travel&&(v.integrity??1)<=.76&&!(v.rallyUntil>s.time)&&v.units.some(u=>u.i===0&&u.hp>0));
 const cd=Math.min(...team.filter(v=>v.rallyUntil>s.time).map(v=>Math.ceil(v.rallyUntil-s.time)));
 rally.disabled=s.mode!=='battle'||!ready.length||!B.rally;
 rally.querySelector('span').textContent=!ready.length&&Number.isFinite(cd)?'Rally · '+cd+'s':'Rally';
 rally.title=ready.length?'Recover formation cohesion under a living officer':team.length&&team.every(v=>!v.units.some(u=>u.i===0&&u.hp>0))?'No standing officers':team.length&&team.every(v=>v.rout||v.travel)?'Routed or crossing squads cannot rally':Number.isFinite(cd)?'Rally cooldown: '+cd+' seconds':'Rally becomes available when cohesion drops';
 const will=$('#atWill'),able=team.filter(v=>!v.rout&&B.count(v));
 const all=able.length>0&&able.every(v=>v.will&&!v.will.quiet),some=able.some(v=>v.will&&!v.will.quiet);
 const waiting=able.some(v=>v.will?.quiet);
 will.disabled=s.mode==='ended'||!able.length;
 will.dataset.active=all?'true':some?'mixed':'false';
 will.textContent=all?'At Will ✓':waiting?'At Will · Held':'At Will';
 will.title=all?'Edit standing orders':waiting?'Choose a standing order to resume':'Assign a mission and posture';
 $('#reinforce').disabled=s.mode!=='battle'||!n||!mine().some(v=>!group.includes(v.id)&&B.count(v));
 $('#reinforce').setAttribute('aria-pressed',String(armed==='reinforce'));
 const msg=note&&note.until>performance.now()&&note.support?note.text:armed==='reinforce'?'Click a friendly squad to form a supporting line behind it.':'';
 if($('#supportAdvice').textContent!==msg)$('#supportAdvice').textContent=msg;
 $('#supportAdvice').hidden=!msg;
}
function supportTell(text){note={text,until:performance.now()+3500,support:true};sync();}
function clock(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');}
function init(){
 for(const c of s.craft){const button=document.createElement('button');button.id='craft-'+c.id;button.innerHTML='<span><strong></strong><small></small></span><b></b>';button.onclick=()=>toggle(c.id);$('#craft').append(button);}
}
// A squad split by a lost crossing gets its card when it appears.
function addCard(troop){
 const button=document.createElement('button');button.id='card-'+troop.id;
 button.innerHTML='<strong></strong><small></small><small></small><div class="health"><span></span></div>';
 button.onclick=ev=>choose(troop.id,ev.shiftKey);$('#cards').append(button);return button;
}
const siteFallback={north:M.nodes.nwall,south:M.nodes.swall,gate:M.nodes.hold,keep:M.nodes.keep,inner:M.nodes.ig};
let defenseKey='',defenseDispatch='';
const defensePct=v=>Number.isFinite(v)?Math.round(Math.max(0,Math.min(1,v))*100)+'%':'—';
const readable=v=>typeof v==='string'?v.replace(/[-_]/g,' ').replace(/^./,a=>a.toUpperCase()):'';
const defenseReport=()=>B.defenseView?.(s);
function dispatchDefense(action,site){
 const selected=action==='reinforce'&&picked().find(q=>Array.isArray(site.reserveEligible)?site.reserveEligible.some(v=>(v?.id??v)===q.id):false);
 const ok=order('defense',{action,site:site.id,...(selected?{squad:selected.id}:{})});
 const happened=typeof ok==='object'?ok.ok:ok;
 defenseDispatch=ok?.message||(happened?(action==='reinforce'?'Reserve sent to ':action==='fallback'?'Fallback ordered at ':'Hold ordered at ')+site.name+'.':'Order unavailable at '+site.name+'.');
 sync();
}
function syncDefense(){
 const report=defenseReport(), sites=report?.sites||[], a=q();
 $('#defensePhase').textContent=(report?.phaseLabel||readable(report?.phase)||(defending?'Garrison muster':'Garrison watch'))+(report?.attackPhase?' · '+report.attackPhase:'');
 const remaining=report?.clock;
 $('#defenseClock').textContent=Number.isFinite(remaining)?clock(Math.max(0,Math.ceil(remaining)))+' to relief':typeof remaining==='string'?remaining:defending?'':'No time limit';
 $('#defenseBrief').textContent=defending?(s.campaignPreparation==='stores'?'Campaign stores: Court Bows start with 24 extra arrows; the ballista has 2 extra bolts. ':s.campaignPreparation==='rally'?'Campaign relief pact: hold for 62 seconds instead of 70. ':'')+(s.campaignTravel?.arrival==='late'?'Late arrival: relief takes 8 seconds longer. ':'')+(s.campaignColumn?'Rear column: hold with the garrison until the rest of your company reaches the river approach. ':!s.campaignTravel?.siegeColumn&&s.campaignTravel?.rear?.length?'Baggage guard: two bowmen are absent from Court Bows. ':'')+(s.campaignTravel?.scouted?'Early reconnaissance: Scouts start nearer the outer line. ':'')+'A breach is not defeat. Fall back to the gatehouse and keep if the outer line breaks.':'Watch the defenders’ pressure and cohesion as you push into Riverbend.';
 const muster=$('#campaignMuster'),campaignMuster=defending&&Boolean(s.campaignTravel?.siegeColumn),col=s.campaignColumn;
 muster.hidden=!campaignMuster||s.mode==='ended';
 if(campaignMuster){
  const onField=s.squads.filter(q=>q.campaignCompany).reduce((sum,q)=>sum+q.units.filter(u=>u.hp>0).length,0);
  const rear=col&&!col.arrived?col.main.reduce((sum,q)=>sum+q.n,0):0;
  $('#companyReady').textContent=onField;$('#companyReserve').textContent=rear;$('#companyReserveWrap').hidden=!rear;
  const eta=col?Math.max(0,Math.ceil(col.due-s.time)):0;
  $('#companyMusterMessage').textContent=rear?(eta?'Rear column expected at the river approach in '+clock(eta)+' battle time.':'Rear column waiting for a clear river approach.'):
   col?.arrived?'Rear column in position. Its squads are ready to select.':'Your company deploys here with Roderic’s garrison.';
 }

 const selected=sites.find(site=>(site.holder?.id??site.holder)===a?.id);
 const fallback=selected?(a.name+' holds '+selected.name+' · pressure '+defensePct(selected.pressure)+'.'):(defending?'Site orders use the current holder. Reinforce uses an eligible selected reserve or finds one.':'Garrison sites are shown for this assault.');
 $('#defenseDispatch').textContent=defenseDispatch||fallback;
 const root=$('#defenseSites'),key=sites.map(site=>site.id).join('|');
 if(defenseKey!==key){
  defenseKey=key;root.replaceChildren(...sites.map(site=>{
   const wrap=document.createElement('article');wrap.className='defense-site';wrap.dataset.defenseSite=site.id;
   const header=document.createElement('header'),title=document.createElement('strong'),status=document.createElement('span'),readings=document.createElement('div');
   title.className='site-name';status.className='site-state';readings.className='readings';
   header.append(title,status);wrap.append(header,readings);
   if(defending){
    const actions=document.createElement('div');actions.className='orders';
    for(const [action,label] of [['reinforce','Reinforce'],['fallback','Fall back'],['hold','Hold here']]){
     const b=document.createElement('button');b.type='button';b.dataset.defenseAction=action;b.textContent=label;
     b.onclick=()=>{const liveSite=defenseReport()?.sites.find(v=>v.id===site.id);if(liveSite)dispatchDefense(action,liveSite);};
     actions.append(b);
    }
    wrap.append(actions);
   }
   return wrap;
  }));
 }
 for(let i=0;i<sites.length;i++){
  const {name,pressure,cohesion,state,holder,reserveEligible}=sites[i],wrap=root.children[i];
  const soldier=s.squads.find(v=>v.id===(holder?.id??holder));
  wrap.querySelector('.site-name').textContent=name;
  wrap.querySelector('.site-state').textContent=readable(state)||'Watching';
  wrap.querySelector('.readings').textContent='Pressure '+defensePct(pressure)+' · Cohesion '+defensePct(cohesion)+(soldier?' · '+soldier.name:' · No holder');
  for(const b of wrap.querySelectorAll('[data-defense-action]')){
   b.setAttribute('aria-label',b.textContent+' at '+name);
   b.disabled=s.mode!=='battle'||(b.dataset.defenseAction==='reinforce'?(Array.isArray(reserveEligible)?!reserveEligible.length:reserveEligible===false):!soldier);
  }
 }
}
function drawDefensiveSites(labels=true){
 const report=defenseReport();
 for(const site of report?.sites||[]){
  const p=siteFallback[site.id],x=site.x??p?.[0],y=site.y??p?.[1];
  if(!Number.isFinite(x)||!Number.isFinite(y))continue;
  const pressing=(site.pressure??0)>.52,col=pressing?'#f2a48f':'#e7d19a';
  ctx.save();ctx.setLineDash([4,4]);circle(x,y,21,col,null,1.4*pinScale());ctx.restore();
  if(labels)badge(x,y+32,site.name+' · '+defensePct(site.pressure),pressing?'red':'gold');
 }
}
let townFeedback='',townKeys='';
const townPicking=()=>['townGarrison','townFire','townCatapult'].includes(armed);
const townList=()=>s.buildings||[];
const townArcher=()=>picked().find(q=>q.role==='archers'&&!q.rout);
const ownEngine=()=>s.siege?.engines.find(q=>q.team===playerTeam());
const buildingCenter=b=>b.pos||{x:b.x+b.w*.5,y:b.y+b.h*.5};
function townHit(x,y){
 return townList().find(b=>{
  const c=buildingCenter(b);return Math.abs(c.x-x)<=Math.max(9,(b.w||24)/2+5)&&Math.abs(c.y-y)<=Math.max(9,(b.h||20)/2+5);
 });
}
function townBlocked(b){
 if(!b||b.hp<=0)return 'Choose an intact house.';
 if(armed==='townFire'&&!(b.marked!==false))return 'Fire Arrows can only target marked roofs.';
 if(armed==='townGarrison'&&(b.burnUntil||0)>s.time)return 'This house is burning.';
 return '';
}
function targetTown(b){
 const blocked=townBlocked(b);
 if(blocked){townFeedback=blocked;sync();return;}
 const archer=townArcher(),e=ownEngine(),previous=s.log[0];
 const ok=armed==='townGarrison'?archer&&order('townGarrison',{squad:archer.id,building:b.id}):order('siegeShot',{kind:armed==='townFire'?'fire':'catapult',squad:armed==='townFire'?archer?.id:undefined,engine:armed==='townCatapult'?e?.id:undefined,building:b.id});
 if(ok){townFeedback=armed==='townGarrison'?'Garrison order: '+(b.name||b.id)+'.':'Shot ordered at '+(b.name||b.id)+'.';armed=null;}
 else townFeedback=s.log[0]!==previous?s.log[0].msg:'Order refused. Check the range, line of sight, and squad readiness.';
 sync();
}
function syncTown(){
 const archer=townArcher(),e=ownEngine(),can=s.mode==='battle',inside=picked().find(q=>q.inBuilding),modes={townGarrison:can&&archer&&!archer.inBuilding,townFire:can&&archer&&archer.ammo>=3&&!(archer.fireReadyAt>s.time),townCatapult:can&&e&&e.ammo>0&&!(e.readyAt>s.time)};
 for(const [id,valid] of Object.entries(modes)){const b=$('#'+id);b.disabled=!valid;b.setAttribute('aria-pressed',String(id===armed));}
 $('#townLeave').disabled=!can||!inside;
 $('#townCancel').hidden=!townPicking();
 const tip=townPicking()?'Pick a house on the map or below. Esc cancels targeting.':!can?'Begin the battle or use Plan first.':archer?archer.name+' selected.':'Select archers to use Garrison or Fire Arrows.';
 $('#townHint').textContent=[townFeedback||tip,e?'Catapult: '+e.ammo+' stones'+(e.readyAt>s.time?' · reloading '+Math.ceil(e.readyAt-s.time)+'s':''):''].filter(Boolean).join(' · ');
 const houses=townList(),key=houses.map(b=>b.id).join(':'),list=$('#townTargets');
 if(key!==townKeys){townKeys=key;list.replaceChildren(...houses.map(b=>{const t=document.createElement('button'),strong=document.createElement('strong'),small=document.createElement('small');t.type='button';t.dataset.townBuilding=b.id;strong.textContent=b.name||b.id;t.append(strong,small);t.onclick=()=>targetTown(townList().find(a=>a.id===t.dataset.townBuilding));return t;}));}
 for(let i=0;i<houses.length;i++){
  const b=houses[i],t=list.children[i],q=s.squads.find(q=>q.id===b.garrison),known=q&&spotted(q),hp=Math.ceil(b.hp);
  if(!t)continue;t.disabled=!townPicking()||!!townBlocked(b);
  t.lastChild.textContent=hp<=0?'Rubble':hp+'/'+b.maxHp+' HP'+((b.marked!==false)?' · Fire-arrow target':'')+((b.burnUntil||0)>s.time?' · Burning':'')+(known?(q.team===playerTeam()?' · '+q.name:' · Occupied contact'):'');
 }
}
for(const id of ['townGarrison','townFire','townCatapult'])$('#'+id).onclick=()=>{townFeedback='';armed=armed===id?null:id;sync();};
$('#townCancel').onclick=()=>{armed=null;townFeedback='Target cancelled.';sync();};
$('#townLeave').onclick=()=>{const q=picked().find(q=>q.inBuilding);townFeedback=q&&order('townLeave',{squad:q.id})?'Leave cover ordered.':'Could not leave cover.';sync();};
let syncedLog,syncedSession;
function sync(){
 if(!s)return;
 syncBattleResult();syncHeroes();syncBowOrders();syncCombatDock();syncManeuvers();
 const phase=championshipEnding()?(s.won?'Victory · the rival withdraws':'Defeat · your army withdraws')+ ' under the truce':s.mode==='deploy'?(defending?'Defense preparation · choose your posts':'Deployment · pick your engines and staging positions'):s.won?(defending?'Victory · Riverbend holds':'Victory · Riverbend is yours'):s.failed?(defending?'Defeat · Riverbend fell':'Defeat · the Ridge Watch has broken'):(defending?'Defense':'Assault')+(paused?' paused · ':' in progress · ')+clock(s.time);
 $('#phase').textContent=phase;$('#start').hidden=s.mode!=='deploy';$('#planFirst').hidden=s.mode!=='deploy';$('#planFirst').disabled=!defending&&O.cost(s)===0;$('#start').disabled=!defending&&cost()===0;
 $('#pause').disabled=s.mode!=='battle'||$('#captainScroll').open||$('#reserveArrival').open||challengeLocked();$('#pause').textContent=paused?'Resume':'Pause';$('#pause').setAttribute('aria-pressed',String(paused));
 $('#speed').textContent=CFG.time.speeds[speed]+'× speed';
 if($('#speedSelect').value!==String(CFG.time.speeds[speed]))$('#speedSelect').value=String(CFG.time.speeds[speed]);
 syncLayers();
 syncTown();
 fdSync();
 captainSync();championsSync();reserveSync();
 const a=q(),several=picked().length,state=a?(B.count(a)?B.label(s,a):'Destroyed'):'';
 $('#selection').textContent=a?(several>1?several+' squads · ':'')+a.name+' · '+state:'Select a friendly squad';
 $('#squadmeta').textContent=a?names[a.role]+' · '+B.count(a)+'/'+a.n+' · morale '+Math.round(a.morale)+' · '+formationName(a.formation)+(a.reformUntil>s.time?' · forming':'')+(a.layerTag?' · '+(layerNames[a.layerTag]||'Reserve committed'):'')+(a.will?' · '+a.will.activity:'')+(several>1&&picked().some(v=>v.formation!==a.formation)?' (mixed formations)':'')+(several>1?' · '+(independent?'independent pace':'group pace'):''):'';
 $('#drawHeroRoute').disabled=s.mode==='ended'||picked().length!==1;
 $('#drawHeroRoute').setAttribute('aria-pressed',String(fdPick==='draw'));
 $('#mapnote').textContent=fdPick==='draw'?'Draw on the map. Release to review your waypoints, then Submit plan. Esc cancels.':willPicking?'Tap a point for the standing order.':armed==='attackmove'?'Attack-move: click where to advance. Esc cancels.':armed==='guard'?'Guard: click a friendly squad or a spot. Esc cancels.':armed==='reinforce'?'Reinforce: click a friendly squad to form up behind it. Esc cancels.':armed==='layerPlace'?'Place the battle line on open ground. Esc cancels.':armed==='layerRelease'?'Click a front squad to release the reserve. Esc cancels.':note&&note.until>performance.now()?note.text:s.mode==='deploy'?(defending?'Open Defense to review your posts; Plan first starts paused.':'Click in the west field to deploy your selected squad.'):championshipEnding()?'Truce honored · choose Restart to try another plan.':s.won?'Victory · reload or choose Restart to try another plan.':paused?'Paused. Plan your orders; they start when you resume.':a?a.name+' · '+state:'Select a friendly squad, then click its destination.';
 $('#budget').textContent=s.mode==='deploy'?(budget-cost())+' / '+budget+' points left. Click an engine to add or remove it.':'Select a squad, then click an engine to crew or cross.';
 for(const c of s.craft){const el=$('#craft-'+c.id);if(!el)continue;
  el.setAttribute('aria-pressed',String(c.enabled));el.hidden=s.mode!=='deploy'&&!c.enabled;
  el.disabled=s.mode==='ended';el.querySelector('strong').textContent=c.name;el.querySelector('small').textContent=s.mode==='deploy'?words[c.id]:C.statusLabel(c);
  el.querySelector('b').textContent=s.mode==='deploy'?c.cost+' pts':Math.max(0,Math.round(c.hp/c.maxHp*100))+'%';
 }
 syncRam();
 for(const troop of mine()){const el=$('#card-'+troop.id)||addCard(troop);
  el.setAttribute('aria-pressed',String(group.includes(troop.id)));el.disabled=!B.count(troop);
  el.querySelector('strong').textContent=troop.name;const meta=el.querySelectorAll('small');meta[0].textContent=names[troop.role]+' · '+B.count(troop)+'/'+troop.n+(troop.role==='archers'?' · '+troop.ammo+' arrows':'');
  meta[1].textContent=formationName(troop.formation)+(troop.reformUntil>s.time?' · forming':' · '+B.label(s,troop))+(troop.will&&!troop.will.quiet?' · At Will':'');el.querySelector('.health span').style.width=troop.morale+'%';
 }
 syncFormations(picked());
 syncClash(a,several);syncWill();
 for(const f of document.querySelectorAll('[data-order]'))f.disabled=s.mode!=='battle'||!a;
 $('#hold').disabled=s.mode!=='battle'||!several;
 for(const id of ['#halt','#wait','#attackmove','#guard','#retreat'])$(id).disabled=s.mode==='ended'||!several;
 $('#attackmove').setAttribute('aria-pressed',String(armed==='attackmove'));$('#guard').setAttribute('aria-pressed',String(armed==='guard'));
 syncQueue();setCursor();
 const bows=a?.role==='archers'?window.SiegeShortKings.archerStatus(s,a):null;
 $('#special').disabled=s.mode!=='battle'||(bows?bows.busy||bows.cooldown>0||bows.ammo<2:!picked().some(v=>v.actionUntil<=s.time));
 $('#zoomMeter').textContent=Math.round(view.z*100)+'%';
 $('#angleView').textContent=view.mode==='battle'?'Short Kings':'Overhead';
 canvas.dataset.characterArt=view.mode!=='battle'?'command-markers':RIG.loaded()?'short-kings':'loading-short-kings';
 const hint=$('#rigStatus');
 hint.hidden=view.mode!=='battle'||RIG.loaded();
 hint.textContent=RIG.ready.complete?'Short Kings artwork couldn’t load. Reload or switch to Overhead.':'Loading Short Kings artwork…';
 $('#angleView').setAttribute('aria-pressed',String(view.mode==='battle'));
 $('#angleView').title=view.mode==='battle'?'Switch to north-up Overhead planning view':'Switch to lower battle view';
 $('#viewHeading').textContent=view.heading+' up';
 $('#viewRotate').hidden=view.mode!=='battle';
 $('#special span').textContent=bows?.busy?'Volley queued':bows?.cooldown>0?'Volley · '+Math.ceil(bows.cooldown)+'s':a?special[a.role]+(a.actionUntil>s.time?' · '+Math.ceil(a.actionUntil-s.time)+'s':' · F'):'Ability · F';
 syncDefense();
 const opening=s.gates.outer<=0||s.craft.some(c=>C.routeReady(c));
 $('#goal1').classList.toggle('hot',!opening);$('#goal2').classList.toggle('hot',opening&&s.gatehouse<1);$('#goal3').classList.toggle('hot',s.gatehouse>=1||s.gates.inner<=0);
 const ram=ramObject(), breach=s.gates.outer<=0;
 const next=s.mode==='ended'?'':
  defending?(s.gatehouse>=1?'The market has fallen. Hold the keep until relief.':'Hold until relief. Open Defense to reinforce a post or order a fallback. A breach alone does not lose the battle.'):
  s.gatehouse>=1?'Take the keep. Send foot through Infantry Stairs or use River Road for mounted troops.':
  opening?'Send a squad through the opening to secure Market Square. Holding it opens the inner approaches.':
  s.mode==='deploy'?'Choose engines in Siege, then Begin assault or Plan first.':
  ram?.enabled&&ram.hp>0&&!breach?'Open Ram, pick an eligible infantry crew, then choose Crew & Advance.':
  'Select infantry and target a ladder or siege tower crossing to get inside.';
 $('#siegeNext').hidden=!next;
 if($('#siegeNext').textContent!==next)$('#siegeNext').textContent=next;
 $('#objective').textContent=championshipEnding()?'The battle ended by agreement after the Champion’s Challenge.':s.won?(defending?'Relief arrived. Riverbend is secure.':'You held the keep. Riverbend is yours.'):s.failed?(defending?'The attackers took the keep or broke your garrison.':'Your force broke. Try a different deployment.'):'Outer gate '+Math.round(s.gates.outer)+' HP · Inner gate '+Math.round(s.gates.inner)+' HP · Gatehouse '+Math.floor(s.gatehouse*100)+'% · Keep '+Math.floor(s.keep*100)+'%';
 if(syncedLog!==s.log[0]||syncedSession!==session){syncedLog=s.log[0];syncedSession=session;
 const log=s.log.map(v=>{const li=document.createElement('li'), t=document.createElement('time');t.textContent=clock(v.time);li.append(t,document.createTextNode(v.msg));return li;});
 if(log.length)$('#log').replaceChildren(...log);else $('#log').innerHTML='<li>Awaiting deployment.</li>';
 }
}
const fill=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
function line(x,y,x2,y2,color,width=1){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();}
function circle(x,y,r,stroke,background,lw=1){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(background){ctx.fillStyle=background;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke();}}
// Draws at (x, y) on the map without letting the text grow with the zoom.
function pinScale(){return Math.min(view.scale,1.35)/view.scale;}
function pinned(x,y,paint){ctx.save();ctx.translate(x,y);
 if(view.mode==='battle')ctx.transform(...view.billboard);
 const k=pinScale();ctx.scale(k,k);paint();ctx.restore();}
function badge(wx,wy,text,type='gold'){pinned(wx,wy,()=>plate(0,0,text,type));}
function plate(x,y,text,type){
 ctx.font='800 10px system-ui';ctx.textAlign='center';const w=ctx.measureText(text).width;
 ctx.beginPath();ctx.roundRect(x-w/2-6,y-11,w+12,16,4);ctx.fillStyle='#131c1cee';ctx.fill();ctx.strokeStyle=type==='blue'?'#75bee9':type==='red'?'#d8816b':'#bca475';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle=type==='blue'?'#c2e6ff':type==='red'?'#ffc3a7':'#ffe0ab';ctx.fillText(text,x,y);
}
function drawCraft(c){
 const {x,y}=c;const ready=C.routeReady(c);const destroyed=c.hp<=0;
 ctx.save();ctx.translate(x,y);ctx.globalAlpha=destroyed?.48:1;
 if(ready){
  const p=[c.exitX,c.exitY], dx=p[0]-x;
  line(0,0,dx,p[1]-y,c.id==='tower'?'#32251c':'#2d2019',c.id==='tower'?20:13);
  line(0,0,dx,p[1]-y,'#bf9b65',c.id==='tower'?15:9);
  for(let i=1;i<=7;i++){let tx=dx*i/8;line(tx,-(c.id==='tower'?7:5),tx,c.id==='tower'?7:5,'#6c5137',2);}
 }
 ctx.save();
 if(c.id==='ladder'){
  line(-15,7,12,-7,'#36251b',11);line(-15,7,12,-7,'#d3b285',7);
  for(let i=0;i<6;i++)line(-15+i*4,3-i*2,-11+i*4,10-i*2,'#654832',2);
 }else{
  ctx.fillStyle='#10161573';ctx.beginPath();ctx.ellipse(0,8,24,10,0,0,7);ctx.fill();
  const h=c.id==='tower'?41:21;
  for(const x of [-14,14])for(const y of [-7,9])circle(x,y,5,'#372820','#a88657',2);
  fill(-16,-h,32,h,'#402f27');fill(-15,-h+3,27,h-5,'#74573b');
  for(let i=0;i<7;i++){fill(-15+i*4,-h+2,2,h-4,'#997449');}
  if(c.id==='ram'){fill(-20,-h-3,39,11,'#605b46');line(-18,-h-1,18,-h-1,'#d2bb85',2);line(-8,2,25,2,'#c8a26a',5);}
  else{fill(-18,-h-3,36,8,'#a99264');fill(-14,-h+8,19,9,'#252222');line(-11,-h+19,8,-5,'#3c2b24',3);line(2,-h,20,-h+9,'#e0bc78',3);}
 }
 ctx.restore();ctx.restore();
 // Named underneath, where no standard flies.
 badge(x,y+(c.id==='ram'?50:33),c.id==='ram'?'RAM':c.id==='ladder'?'LADDERS':'TOWER');
 if(s.mode!=='deploy'&&!destroyed){fill(x-16,y+18,32,3,'#192220');fill(x-16,y+18,32*Math.max(0,c.hp/c.maxHp),3,'#dbb57b');}
}
function objective(x,y,title,p){
 circle(x,y,21,'#ecce8fa8','#201c1038',1.5);
 if(p>0){ctx.strokeStyle='#9de0aa';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,22,-Math.PI/2,-Math.PI/2+Math.PI*2*p);ctx.stroke();}
 if(title)badge(x,y+39,title);
}
const OVERHEAD_MODE='overhead';
function overviewInset(){
 const {x,y,w,h}=MINI,k=w/W;
 ctx.save();ctx.translate(x,y);
 fill(-3,-3,w+6,h+6,'#131b19ee');ctx.scale(k,k);ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();A.draw(ctx,s,{mode:OVERHEAD_MODE,minimap:true});
 for(const t of s.squads.filter(t=>B.count(t)&&fieldFigure(t))){
  const v=t.team===s.playerTeam?t:K.shape(shownSquad(t));if(v)circle(v.x,v.y,group.includes(t.id)?20:14,null,t.team==='blue'?'#8fd0ff':'#ff9c86');
 }
 ctx.strokeStyle='#ffe4a1';ctx.lineWidth=7;
 const corners=[[0,0],[vw,0],[vw,vh],[0,vh]].map(p=>view.toWorld(...p));
 ctx.beginPath();corners.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.stroke();
 ctx.restore();
}
// Corner marks around the selected squad
function brackets(b,unformed=false){
 const x0=b.minX-9,x1=b.maxX+9,y0=b.minY-9,y1=b.maxY+9;
 if(!unformed){ctx.fillStyle='#90d7ff1f';ctx.fillRect(x0,y0,x1-x0,y1-y0);}
 for(const [x,dx] of [[x0,7],[x1,-7]])for(const [y,dy] of [[y0,7],[y1,-7]]){line(x+dx,y,x,y,'#ffe4a1',1.8);line(x,y,x,y+dy,'#ffe4a1',1.8);}
}
// The front a selected squad can strike and shield.
function frontArc(t){
 const b=K.shape(t),r=Math.max(b.maxX-b.minX,b.maxY-b.minY)/2+22;
 ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.arc(b.x,b.y,r,t.face-Math.PI/3,t.face+Math.PI/3);ctx.closePath();
 ctx.fillStyle='#ffe4a11c';ctx.fill();
 ctx.beginPath();ctx.arc(b.x,b.y,r,t.face-Math.PI/3,t.face+Math.PI/3);ctx.strokeStyle='#ffe4a1b0';ctx.lineWidth=1.6*pinScale();ctx.stroke();
 arrowTip({x:b.x+Math.cos(t.face)*(r+5),y:b.y+Math.sin(t.face)*(r+5)},t.face);
}
// A dashed line with a dark edge, so it reads on grass and stone alike.
function trail(points,color,dash){
 ctx.setLineDash(dash.map(v=>v*pinScale()));
 for(const [stroke,width] of [['#10181899',4.6],[color,2.4]]){
  ctx.strokeStyle=stroke;ctx.lineWidth=width*pinScale();ctx.lineJoin='round';ctx.beginPath();
  points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
 }
 ctx.setLineDash([]);
}
function arrowhead([ax,ay],[x,y],color){
 if(Math.hypot(x-ax,y-ay)<10)return;
 pinned(x,y,()=>{
  const dir=view.projectVector(x-ax,y-ay);ctx.rotate(Math.atan2(dir.y,dir.x));ctx.beginPath();ctx.moveTo(4,0);ctx.lineTo(-9,-7);ctx.lineTo(-5,0);ctx.lineTo(-9,7);ctx.closePath();
  ctx.strokeStyle='#101818cc';ctx.lineWidth=2.5;ctx.stroke();ctx.fillStyle=color;ctx.fill();
 });
}
function arrowTip({x,y},angle){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.beginPath();ctx.moveTo(6,0);ctx.lineTo(-8,-6);ctx.lineTo(-8,6);ctx.closePath();ctx.fillStyle='#ffe4a1';ctx.fill();ctx.restore();
}
// Route colours: blue for movement, red for attacks, green for guard and hold, yellow for retreat,
// dashed grey for orders still waiting their turn.
const ROUTE={ATTACK:'#ff745c',ATTACK_MOVE:'#ff745c',ASSAULT_GATE:'#ff745c',GUARD:'#8fe08a',HOLD:'#8fe08a',RETREAT:'#ffd84d',FLEE:'#ffd84d'};
const routeColor=type=>ROUTE[type]||'#8fd0ff';
const WAITING='#c6ccc8';
function waypoint([x,y],n,color){
 pinned(x,y,()=>{circle(0,0,8,color,'#14201f',2);ctx.font='800 10px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText(String(n),0,3.5);});
}
// Every standing order of your squads: where it goes, what follows it, and where it is stopped.
function drawOrders(){
 for(const t of mine()){
  const c=B.course(s,t),chosen=group.includes(t.id);if(!c||c.target&&!spotted(c.target))continue;
  const color=routeColor(c.type),end=c.points.at(-1),done=t.orders[0].status==='done';
  ctx.save();ctx.globalAlpha=chosen?1:.4;
  if(t.orders[0].type==='GUARD')circle(...end,CFG.orders.guardStay,'#8fe08a80',null,1.4*pinScale());
  if(c.points.length>1&&!done){
   trail(c.points,color,c.blocked?[3,6]:[9,5]);
   if(!c.queued.length)arrowhead(c.points.at(-2),end,color);
  }
  let from=end;
  const shownMark=m=>{const o=t.orders[m.index],target=o?.type==='ATTACK'&&s.squads.find(a=>a.id===o.params.target);return !target||spotted(target);};
  for(const m of c.marks.filter(m=>m.index>0&&shownMark(m))){
   trail([from,m.point],WAITING,[4,5]);
   if(routeColor(m.type)===ROUTE.ATTACK)arrowhead(from,m.point,ROUTE.ATTACK);
   from=m.point;
  }
  if(chosen&&(c.queued.length||c.marks.some(m=>m.movable)))for(const m of c.marks)if(shownMark(m)&&!(m.index===0&&done))waypoint(m.point,m.index+1,routeColor(m.type));
  if(c.blocked&&c.points.length>1){
   const [x,y]=c.points[0],d=Math.hypot(end[0]-x,end[1]-y)||1,reach=Math.min(.5,36/d);
   pinned(x+(end[0]-x)*reach,y+(end[1]-y)*reach,()=>{
    circle(0,0,8,'#ffb19c','#5b1d14',1.5);line(-3.5,-3.5,3.5,3.5,'#fff',2);line(3.5,-3.5,-3.5,3.5,'#fff',2);
   });
  }
  ctx.restore();
 }
}
// A leg that has been walked fades away rather than vanishing.
function drawFaded(){
 for(const t of mine()){
  const head=t.orders[0],was=seen.get(t.id);
  const arrived=was?.goal&&(was.order!==head||head.status==='done')&&!was.faded;
  if(arrived&&Math.hypot(t.x-was.goal[0],t.y-was.goal[1])<14){faded.push({from:was.start,to:was.goal,color:routeColor(was.order.type),age:0,at:s.time});was.faded=true;}
  const goal=head&&B.course(s,t)?.marks.find(m=>m.index===0)?.point;
  if(!was||was.order!==head)seen.set(t.id,{order:head,start:[t.x,t.y],goal,faded:false});
  else if(goal)was.goal=goal;
 }
 faded=faded.filter(f=>s.time-f.at<1.5);
 for(const f of faded){ctx.save();ctx.globalAlpha=.7*(1-(s.time-f.at)/1.5);trail([f.from,f.to],f.color,[9,5]);ctx.restore();}
}
// Where the ranks would stand if the right button were let go now.
function drawGhost(){
 if(!aim||nodeAt(aim.from)||!picked().length)return;
 const from=view.toWorld(aim.from.x,aim.from.y),to=aim.to&&view.toWorld(aim.to.x,aim.to.y);
 const angle=to?Math.atan2(to.y-from.y,to.x-from.x):null;
 const turning=to&&picked().some(a=>Math.hypot(a.x-from.x,a.y-from.y)<30);
 for(const d of destinations(from.x,from.y)){
  const at=turning?d.a:s.mode==='deploy'?d:B.landing(d.x,d.y);
  const face=angle??(Math.hypot(at.x-d.a.x,at.y-d.a.y)>4?Math.atan2(at.y-d.a.y,at.x-d.a.x):d.a.face);
  const {width,depth}=B.footprint(d.a);
  ctx.save();ctx.translate(at.x,at.y);ctx.rotate(face);
  ctx.setLineDash([4,3]);ctx.fillStyle='#bfe6ff2e';ctx.strokeStyle='#d8efff';ctx.lineWidth=1.4*pinScale();
  ctx.fillRect(-depth/2,-width/2,depth,width);ctx.strokeRect(-depth/2,-width/2,depth,width);ctx.setLineDash([]);
  arrowTip({x:depth/2+9,y:0},0);ctx.restore();
 }
}
// The waypoint being dragged.
function drawNodeDrag(){
 if(!nodeDrag?.to)return;
 const w=view.toWorld(nodeDrag.to.x,nodeDrag.to.y);
 trail([nodeDrag.node.point,[w.x,w.y]],WAITING,[4,5]);waypoint([w.x,w.y],nodeDrag.node.index+1,routeColor(nodeDrag.node.type));
}
// A crosshair on every squad you are attacking.
function drawTargets(){
 const targets=new Map();
 for(const t of mine()){const c=B.course(s,t);if(c?.target&&spotted(c.target))targets.set(c.target,targets.get(c.target)||group.includes(t.id));}
 for(const [target,lead] of targets){
  const b=K.shape(shownSquad(target)),r=Math.max(b.maxX-b.minX,b.maxY-b.minY)/2+11;
  ctx.save();ctx.globalAlpha=lead?1:.55;
  for(const [stroke,width] of [['#16100c',4],['#ff7a5c',2]]){
   circle(b.x,b.y,r,stroke,null,width*pinScale());
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])line(b.x+dx*(r-5),b.y+dy*(r-5),b.x+dx*(r+6),b.y+dy*(r+6),stroke,width*pinScale());
  }
  ctx.restore();
 }
}
// One standard per squad, above its rear rank; names only where they help.
function heroRoster(){
 return mine().flatMap(q=>q.units.filter(u=>window.FieldHeroes.read(u)||u.isKing).map(u=>({q,u,key:q.id+':'+u.i})));
}
function syncHeroes(){
 const roster=heroRoster(),key=roster.map(r=>r.key+(r.u.hp>0?'':'!')).join('|');
 if(key!==heroesRoster){
  heroesRoster=key;
  $('#heroChoice').replaceChildren(new Option('Choose a champion',''),...roster.map(({u,key})=>{
   const d=window.FieldHeroes.read(u);if(u.isKing)return new Option('♛ '+u.name+(u.hp>0?'':' (fallen)'),key);return new Option(d.emblem+' '+d.name+' · House '+d.family+(u.hp>0?'':' (fallen)'),key);
  }));
  $('#heroChoice').value=heroFocus?.key??'';
 }
 if(!heroFocus){
  $('#heroFollow').disabled=true;$('#heroFollow').textContent='Follow camera';$('#heroFollow').setAttribute('aria-pressed','false');
  $('#royalHero').hidden=true;
  $('#heroProfile').textContent='Choose a champion to see their family, role and signature.';
  $('#heroStatus').textContent='';return;
 }
 const {q,u}=heroFocus,h=window.FieldHeroes.read(u);
 if(u.hp<=0)heroFollow=false;
 $('#heroFollow').disabled=u.hp<=0;$('#heroFollow').textContent=heroFollow?'Stop following':'Follow camera';
 $('#heroFollow').setAttribute('aria-pressed',String(heroFollow));
 const royal=window.SiegeShortKings.royalStatus(s,q);
 $('#royalHero').hidden=!u.isKing;
 $('#royalHero').disabled=!royal?.ready||s.mode!=='battle';
 if(u.isKing){
  $('#heroProfile').textContent='♛ '+u.name+' · '+q.name+'. Royal Rally steadies nearby squads without changing their orders.';
  $('#heroStatus').textContent=u.hp<=0?'Fallen':royal?.cooldown>0?'Royal Rally in '+Math.ceil(royal.cooldown)+'s':(royal?.candidates??0)+' nearby squads can rally.';
  return;
 }
 $('#heroProfile').textContent=h.emblem+' '+h.name+' of House '+h.family+' · '+h.trait+' · '+q.name+'. '+h.signature+': '+h.description+(u.longSword?' · Two-handed longsword. More reach, no shield.':'');
 $('#heroStatus').textContent=u.hp<=0?'Fallen':u.heroEvent?u.heroEvent.text:'Signature ready · '+Math.ceil(u.hp)+' HP';
}
function drawHeroes(ranks){
 for(const {q,u} of ranks){
  const h=window.FieldHeroes.read(u)||(u.isKing?{emblem:'♛',color:'#ffe19b'}:null);
  if(!h||u.hp<=0||u.fall)continue;
  // ranks is already visibility-filtered. Never reveal a concealed rival.
  const raised=view.mode==='battle'?DEPTH.raised(view,u.x,u.y,DEPTH.height(M,q,u)+18):[u.x,u.y-12];
  const fresh=u.heroEvent&&s.time-u.heroEvent.t<1.5;
  pinned(...raised,()=>{
   circle(0,0,fresh?8:6.5,fresh?'#fff1a8':h.color,'#162322ec',fresh?1.8:1);
   ctx.font='700 10px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillStyle=h.color;ctx.fillText(h.emblem,0,.2);
  });
 }
}
$('#heroChoice').onchange=()=>{
 heroFocus=heroRoster().find(a=>a.key===$('#heroChoice').value)??null;heroFollow=false;
 if(heroFocus?.u.hp>0){group=[heroFocus.q.id];view.focus(heroFocus.u.x,heroFocus.u.y);}
 sync();
};
$('#heroFollow').onclick=()=>{
 if(!heroFocus||heroFocus.u.hp<=0)return;
 heroFollow=!heroFollow;
 if(heroFollow)view.focus(heroFocus.u.x,heroFocus.u.y);
 sync();
};
$('#royalHero').onclick=()=>{
 if(heroFocus?.u.isKing)order('shortkings',{squad:heroFocus.q.id,action:'royal-rally'});
 sync();
};
const bowButtons=['archer-aim','archer-volley','archer-skirmish','archer-hold'];
function syncBowOrders(){
 const chosen=q(), read=window.SiegeShortKings.archerStatus(s,chosen);
 $('#bowOrderStatus').textContent=read?read.title+' · '+read.ammo+' arrows'+(read.cooldown>0?' · Volley ready in '+Math.ceil(read.cooldown)+'s':''):'Select a friendly archer squad.';
 for(const action of bowButtons)$('#'+action).disabled=!read||s.mode!=='battle'||(read.ammo<=0&&action!=='archer-hold')||(action==='archer-volley'&&!!(read.busy||read.cooldown));
}
for(const action of bowButtons)$('#'+action).onclick=()=>{const chosen=q();if(chosen)order('combatStyle',{squad:chosen.id,style:action});sync();};
const DOCK=window.RiverCombatDock;
function readDuel(){return DOCK.duel(s,(enemy,person)=>fieldFigure(enemy,person));}
function syncCombatDock(){
 const leads=picked(),lead=leads[0],role=lead?.role,choices=DOCK.lists(lead);
 const actors=leads.every(v=>v.role===role)?leads:leads.slice(0,1);
 $('#combatTitle').textContent=role?(actors.length===1?lead.name:'Selected '+names[role].toLowerCase())+' · Combat':'Combat orders';
 const pending=s.nativeDispatches?.findLast(d=>!d.delivered&&['combatStyle'].includes(d.order.type)&&actors.some(a=>a.id===d.order.squad));
 const current=lead?.role==='archers'?window.SiegeShortKings.archerStatus(s,lead)?.title:DOCK.style(lead,lead?.combatStyle)?.[1];
 $('#combatStatus').textContent=pending?'Order en route':s.mode==='deploy'?'Available after battle starts':current||'Default tactics';
 const key=choices.map(o=>o[0]).join('|');
 if(combatKey!==key){
  combatKey=key;
  $('#combatChoices').replaceChildren(...choices.map(([id,title,tip])=>{
   const b=document.createElement('button');b.type='button';b.dataset.moveStyle=id;b.title=tip;
   b.textContent=title;b.setAttribute('aria-label',title);
   if(id==='pike-brace'||id==='lance-charge'||id==='archer-volley'||id==='shield-push'){
    const sub=document.createElement('small');sub.textContent=({ 'pike-brace':'Hold the front','lance-charge':'Needs a clear approach','archer-volley':'Fire together','shield-push':'At contact'})[id];b.append(sub);
   }
   return b;
  }));
 }
 for(const b of $('#combatChoices').children){
  const id=b.dataset.moveStyle;
  b.disabled=!!pending||!actors.some(a=>DOCK.offered(s,a,id));
  const archer=lead?.role==='archers'&&({'archer-aim':'aim','archer-skirmish':'skirmish'})[id]===lead.archerStyle;
  b.setAttribute('aria-pressed',String(lead?.combatStyle===id||archer||lead?.role==='archers'&&id==='archer-volley'&&!!lead.bowVolley));
 }
 duelReady=readDuel();
 if(duelFollow&&duelReady?.id!==duelFollow)duelFollow=null;
 $('#duelWatch').hidden=!duelReady;
 if(duelReady){
  const {u,v,outcome,exchange}=duelReady;
  $('#duelRead').textContent=(u.name||'Champion')+' vs '+(v.name||'rival')+' · '+(outcome||exchange);
  $('#duelView').textContent=duelReady.named?(lensDuel?'Skip close-up':'Watch close-up'):duelFollow?'Stop watching':'Watch duel';
  $('#duelView').setAttribute('aria-pressed',String(!!(duelFollow||lensDuel)));
 }
}
$('#combatChoices').onclick=e=>{
 const b=e.target.closest('button[data-move-style]');if(!b)return;
 const lead=picked()[0],people=picked().every(q=>q.role===lead?.role)?picked():[lead];
 const ok=people.filter(q=>DOCK.offered(s,q,b.dataset.moveStyle)).map(q=>order('combatStyle',{squad:q.id,style:b.dataset.moveStyle})).some(Boolean);
 const msg=ok?s.commandPost?.mode==='command'?'Combat order dispatched.':'Combat order received.':s.log[0]?.msg||'Combat order unavailable.';
 if(!ok)tell(msg);else sync();
};
$('#duelView').onclick=()=>{
 const d=readDuel();if(!d)return;
 if(d.named){if(lensDuel)closeLens();else showLens(d);sync();return;}
 if(duelFollow){duelFollow=null;sync();return;}
 heroFollow=false;duelFollow=d.id;view.setMode('battle');view.focus((d.u.x+d.v.x)/2,(d.u.y+d.v.y)/2);sync();
};
/* Optional close-up. It is only a second rendering of the confirmed field clash. */
const CHAMP=window.RiverChampions;
const challengeUI=document.createElement('dialog'),duelLens=document.createElement('aside'),practiceUI=document.createElement('dialog');
challengeUI.id='championsScroll';challengeUI.className='battle-dialogue';challengeUI.setAttribute('aria-labelledby','championsHeading');
challengeUI.innerHTML=`<header class="bd-header"><div><div class="bd-kicker">Riverbend · Parley</div><h2 id="championsHeading" tabindex="-1">Champion’s Challenge</h2></div><span class="bd-kicker bd-paused">Paused · Battle</span></header><div class="bd-stage"><figure class="bd-art" style="--bd-setting:url('./campaign/assets/locations/riverbend-castle.webp')" aria-hidden="true"><img class="bd-cutout" src="./campaign/assets/locations/dispatch-captain.webp" alt=""></figure><section class="bd-controls" aria-label="Parley terms">
 <div id="championsTerms"><div class="bd-kicker">Your answer · Choose the stakes</div><label for="championsPick">Send your champion</label><select id="championsPick"></select>
 <p class="bd-meta">First to three clean touches. No battlefield wounds in the bout.</p>
 <div class="bd-cards">
 <button id="championsAccept" type="button" data-tone="principled"><span class="bd-tag">1 · Accept</span><strong class="bd-line">Fight for Riverbend</strong><small class="bd-effect">The losing army withdraws and the battle ends. Positions and objectives stay as they are.</small></button>
 <button id="championsCounter" type="button" data-tone="pragmatic"><span class="bd-tag">2 · Counteroffer</span><strong class="bd-line">Fight for morale</strong><small class="bd-effect">The losing army drops 12 morale. The siege resumes on the same tick.</small></button>
 <button id="championsDecline" type="button" data-tone="guarded"><span class="bd-tag">3 · Decline</span><strong class="bd-line">Resume the siege</strong><small class="bd-effect">No bout. All current orders stay in place.</small></button>
 </div></div></section></div>
 <section id="championsBout" hidden><canvas id="championsStage" width="544" height="246" aria-label="Champion bout preview"></canvas>
 <p id="championsScore" role="status"></p><button id="championsFinish" type="button">Skip to result</button></section>
 <div class="bd-ribbon"><div class="bd-speaker"><b id="championsSpeaker"></b><small>Champion’s challenge</small></div><div class="bd-paper"><div><p id="championsLetter" class="bd-words"></p></div><div class="bd-rowan"><img alt="" src="./campaign/succession/portraits/rowan.webp"><span><small>Commanding</small>Rowan</span></div></div></div><p id="championsError" role="alert" hidden></p>`;
duelLens.id='championsLens';duelLens.hidden=true;duelLens.setAttribute('aria-label','Live champion duel close-up');
duelLens.innerHTML=`<div><strong id="championsLensTitle"></strong><button id="championsSkip" type="button">Skip close-up</button></div>
 <canvas id="championsLiveStage" width="360" height="142" aria-hidden="true"></canvas><p id="championsLensRead"></p>`;
practiceUI.id='championsPractice';practiceUI.setAttribute('aria-labelledby','practiceHeading');
practiceUI.innerHTML='<div class="dispatch-kicker">GATE WARD · SPARRING YARD</div><h2 id="practiceHeading">First to three</h2><p>Edwin and Mara. A staged practice match. No effect on the campaign or battle.</p><canvas id="championsPracticeStage" width="544" height="246" aria-label="Edwin and Mara practice duel"></canvas><p id="practiceRead" role="status"></p><button type="button" id="practiceReplay">Replay</button> <button type="button" id="practiceClose">Close</button>';
const championStyles=document.createElement('style');
championStyles.textContent=`
 #championsPractice{width:min(34rem,calc(100vw - 24px));max-height:calc(100dvh - 24px);box-sizing:border-box;padding:1.2rem;background:#291f16;color:#f9e5b5;border:1px solid #bb8951;border-radius:10px;box-shadow:0 12px 55px #080804b8}
 #championsPractice::backdrop{background:#090706a8} #championsPractice h2{font:1.65rem Georgia,serif;margin:.45rem 0}
 #championsPractice p{margin:.45rem 0;line-height:1.4} #championsScroll select{display:block;width:100%;margin:.4rem 0;background:#181812;color:#f9e5b5;padding:.55rem}
 #championsStage,#championsLiveStage,#championsPracticeStage{display:block;width:100%;height:auto;border-radius:5px;background:#26271c}
 #championsLens{position:fixed;top:clamp(4rem,13vh,9rem);right:.65rem;z-index:21;width:min(21rem,calc(100vw - 1.3rem));padding:.55rem;box-sizing:border-box;color:#f5dfae;background:#181811ef;border:1px solid #ae8a4b;border-radius:9px;box-shadow:0 6px 28px #0e110fa8;pointer-events:none}
 #championsLens>div{display:flex;align-items:center;justify-content:space-between;gap:.45rem;margin-bottom:.35rem}
 #championsLens strong{font:600 1rem Georgia,serif} #championsLens button{pointer-events:auto;min-height:34px;color:#f5dfae} #championsLens p{margin:.3rem 0 0}
 @media(max-width:600px){#championsLens{right:.45rem;top:5.8rem;width:min(16rem,calc(100vw - .9rem));}#championsPractice{padding:.8rem}}
`;
document.head.append(championStyles);document.body.append(challengeUI,duelLens,practiceUI);
let championsRendered=null,championsAnimation=null,lensDuel=null,lensSince=0;
const prefersQuiet=matchMedia('(prefers-reduced-motion: reduce)');
let practiceStart=0,practiceDuel=null,priorPause=false;
$('#duelPractice').onclick=()=>{
 if(challengeLocked()||practiceUI.open)return;
 priorPause=paused;paused=true;closeLens();
 practiceDuel=window.ShortKingsDuel.practice();practiceStart=performance.now();
 practiceUI.showModal();sync();
};
$('#practiceReplay').onclick=()=>{practiceStart=performance.now();};
$('#practiceClose').onclick=()=>practiceUI.close();
practiceUI.addEventListener('close',()=>{
 practiceDuel=null;paused=priorPause;last=performance.now();sync();
});
function paintPractice(now){
 if(!practiceUI.open||!practiceDuel)return;
 const a=arena($('#championsPracticeStage'),'SPARRING · NO BATTLE STAKES');
 const d=window.ShortKingsDuel.render(a,practiceDuel,(now-practiceStart)/1000,prefersQuiet.matches);
 if(!d.shown&&!d.failed)practiceStart=now;
 const text=d.failed?'Could not load the practice figures.':d.shown?d.done?d.line:d.score.join('–')+' · '+d.line:'Loading the Short Kings…';
 if($('#practiceRead').textContent!==text)$('#practiceRead').textContent=text;
}
function championshipEnding(){return /^champions (won|lost)$/.test(s.outcome||'');}
const challengeLocked=()=>CHAMP?.pending(s)===true;
function closeLens(){lensDuel=null;duelLens.hidden=true;$('#duelView').setAttribute('aria-pressed','false');}
$('#championsSkip').onclick=closeLens;
function showLens(d){
 duelFollow=null;heroFollow=false;lensDuel=d.id;lensSince=performance.now();
 $('#championsLensTitle').textContent=d.u.name+' vs '+d.v.name;duelLens.hidden=false;
}
function arena(el,title){
 const c=el.getContext('2d'),w=el.width,h=el.height,light=c.createLinearGradient(0,0,0,h);
 light.addColorStop(0,'#1f2b28');light.addColorStop(.65,'#3b3827');light.addColorStop(1,'#27281d');
 c.fillStyle=light;c.fillRect(0,0,w,h);
 c.strokeStyle='#9a835340';c.beginPath();c.ellipse(w*.5,h*.72,w*.42,h*.17,0,0,2*Math.PI);c.stroke();
 c.fillStyle='#d9be84';c.font='10px system-ui';c.fillText(title,10,15);
 return {c,w,h};
}
function paintLive(now){
 if(!lensDuel)return;
 const d=readDuel();
 if(!d?.named||d.id!==lensDuel||now-lensSince>8500||challengeLocked()){closeLens();return;}
 const {c,w,h}=arena($('#championsLiveStage'),'LIVE · FIELD ORDERS CONTINUE');
 const ready=RIG.loaded(),camera={heading:view.heading,slope:view.slope,skew:view.skew,projectVector:view.projectVector,billboard:[1,0,0,1,0,0]};
 const mid={x:(d.u.x+d.v.x)/2,y:(d.u.y+d.v.y)/2};
 const ranks=[{a:d.q,u:d.u},{a:d.opp,u:d.v}].map(({a,u})=>{
  const r=rigSteps.get(u),m=PX.sample(u,r,drawFraction);
  return {a,u,r,m,p:view.projectVector(m.x-mid.x,m.y-mid.y)};
 }).sort((a,b)=>a.p.y-b.p.y);
 c.save();c.translate(w/2,h*.74);c.scale(4,4);
 ranks.forEach(({a,u,r,m,p})=>RIG.draw(c,a,u,p.x,p.y,s.time,m.speed,m.gait,camera,s,{angle:m.angle,heading:r?.heading}));
 c.restore();
 const score=d.outcome||d.exchange;
 const text=ready?score+' · '+d.u.name+' '+Math.ceil(d.u.hp)+' HP · '+d.v.name+' '+Math.ceil(d.v.hp)+' HP':'Loading Short Kings…';
 if($('#championsLensRead').textContent!==text)$('#championsLensRead').textContent=text;
}
function championsReply(choice){
 const champion=$('#championsPick').value;
 if(!order('foundation',{action:'championsReply',choice,champion})){
  const error=$('#championsError');error.textContent='That reply is no longer available.';error.hidden=false;return;
 }
 if(!challengeLocked()){
  challengeUI.close();paused=false;last=performance.now();session.owed=0;
  if(s.champions?.terms==='morale'){
   const a=s.champions.won?s.champions.bout.ours:s.champions.bout.rival;
   note={text:a.name+' wins the challenge. The losing army loses 12 morale.',until:performance.now()+7000};
  }
 }
 sync();
}
$('#championsAccept').onclick=()=>championsReply('accept');
$('#championsCounter').onclick=()=>championsReply('counter');
$('#championsDecline').onclick=()=>championsReply('decline');
$('#championsFinish').onclick=()=>championsReply('finish');
challengeUI.addEventListener('cancel',e=>e.preventDefault());
function championsSync(){
 const c=s.champions;
 if(!challengeLocked()){
  if(challengeUI.open)challengeUI.close();
  championsRendered=null;championsAnimation=null;return;
 }
 paused=true;
 if($('#captainScroll').open||$('#reserveArrival').open)return;
 if(championsRendered===c.stage&&challengeUI.open)return;
 championsRendered=c.stage;closeLens();duelFollow=null;
 $('#championsError').hidden=true;
 const bout=c.stage==='bout';
 $('#championsTerms').hidden=bout;$('#championsBout').hidden=!bout;
 $('#championsHeading').textContent=bout?'Trial of Champions':'Champion’s Challenge';
 $('#championsSpeaker').textContent=bout?c.rival.name:'Rival command';
 $('#championsLetter').textContent=bout?
  c.bout.ours.name+' faces '+c.rival.name+'. '+(c.terms==='withdraw'?'The losing army withdraws.':'The losing army loses 12 morale.'):
  'The rival commander sends '+c.rival.name+' under a flag of truce. The siege has stalled. Will you answer with a champion of your own?';
 if(bout){
  championsAnimation={start:performance.now()};
  $('#championsScore').textContent='0–0 · First to three clean touches';$('#championsFinish').textContent='Skip to result';
 }else $('#championsPick').replaceChildren(...c.candidates.map(a=>new Option(a.name+' · '+Math.ceil(a.hp)+' HP · '+(a.longSword?'Longsword':'Sword and shield'),a.id)));
 if(!challengeUI.open)challengeUI.showModal();
 $('#championsHeading').focus({preventScroll:true});
}
function paintBout(now){
 const anim=championsAnimation,c=s.champions;
 if(!anim||c?.stage!=='bout'||!challengeUI.open)return;
 const pen=arena($('#championsStage'),'TRUCE BOUT · FIRST TO THREE');
 const result=window.ShortKingsDuel.render(pen,c.bout,(now-anim.start)/1000,prefersQuiet.matches);
 if(!result.shown&&!result.failed)anim.start=now;
 const line=result.shown||result.failed?result.done?result.line:result.score.join('–')+' · '+result.line:'Loading the Short Kings…';
 if($('#championsScore').textContent!==line)$('#championsScore').textContent=line;
 if(result.done)$('#championsFinish').textContent=c.terms==='withdraw'?'Honor the terms':'Resume siege';
}

let manFlash=null;
function syncManeuvers(){
 if(shown()!=='maneuvers')return;
 const Man=window.RiverManeuvers,eligible=mine().filter(q=>Man.usable(q,playerTeam())),pending=s.nativeDispatches?.findLast(o=>!o.delivered&&o.order.type==='maneuver');
 const active=Man.current(s),running=active&&!['Ended','Complete'].includes(active.phase);
 const fillChoices=(selector,values,fallback='')=>{
  const el=$(selector),key=JSON.stringify(values.map(q=>q.id));
  if(el.dataset.key!==key){
   const prior=el.value;el.dataset.key=key;el.replaceChildren(new Option('Choose…',''),...values.map(q=>new Option(q.name,q.id)));
   el.value=values.some(q=>q.id===prior)?prior:values.some(q=>q.id===fallback)?fallback:'';
  }
 };
 fillChoices('#manFront',eligible.filter(q=>['swords','spears'].includes(q.role)),picked()[0]?.id);
 fillChoices('#manSupport',eligible.filter(q=>q.role!=='archers'&&q.id!==$('#manFront').value),picked()[1]?.id);
 fillChoices('#manTarget',s.squads.filter(q=>q.team!==playerTeam()&&!q.z&&B.count(q)&&fieldFigure(q)&&B.canObserve(s,playerTeam(),q.x,q.y,q)));
 for(const b of document.querySelectorAll('[data-maneuver]'))b.disabled=s.mode!=='battle'||!!pending||
  (b.dataset.maneuver==='cancel'?!running:running||!$('#manFront').value||!$('#manSupport').value||b.dataset.maneuver==='flank'&&!$('#manTarget').value);
 $('#manStatus').textContent=pending?'Maneuver order in transit.':manFlash&&manFlash.until>performance.now()?manFlash.text:
  active?Man.names[active.kind]+' · '+active.phase+' · '+active.note:
  s.mode==='deploy'?'Begin or choose Plan first. Then give two squads a coordinated order.':'Pick a front squad and wing or reserve. Flanking also needs a visible target.';
}
$('#manFront').onchange=sync;
$('#manSupport').onchange=sync;
$('#manTarget').onchange=sync;
for(const b of document.querySelectorAll('[data-maneuver]'))b.onclick=()=>{
 const ok=order('maneuver',{kind:b.dataset.maneuver,front:$('#manFront').value,support:$('#manSupport').value,target:$('#manTarget').value,side:Number($('#manSide').value)});
 manFlash=ok?null:{until:performance.now()+3800,text:'Could not start that maneuver. Check the two squads and try a different side or route.'};
 sync();
};
function drawClashMarker(parties){
 const a=picked()[0],m=a&&B.clash?.(s,a),b=m&&s.squads.find(v=>v.id===m.opponent);
 if(!b||!B.count(b)||!fieldFigure(b)||s.mode!=='battle'||parties?.has(a.id)&&parties?.has(b.id))return;
 const edge=Math.max(0,Math.min(1,m.advantage??.5)),pct=Math.round((m.pressure??0)*100);
 const seenAt=K.shape(shownSquad(b));if(!seenAt)return;
 const x=(a.x+seenAt.x)/2,y=(a.y+seenAt.y)/2+29;
 pinned(x,y,()=>{
  ctx.beginPath();ctx.roundRect(-44,-10,88,25,4);ctx.fillStyle='#141d20ed';ctx.fill();
  ctx.strokeStyle='#bdab827c';ctx.lineWidth=1;ctx.stroke();
  ctx.font='800 10px system-ui';ctx.textAlign='center';ctx.fillStyle='#eee1c2';ctx.fillText('CLASH · '+pct+'%',0,1);
  fill(-37,5,74*edge,4,defending?'#f19580':'#7fcbf2');fill(-37+74*edge,5,74*(1-edge),4,defending?'#7fcbf2':'#f19580');
  line(0,4,0,10,'#ede6d5aa',.7);
 });
}
function drawStandards(parties){
 const own=mine(),pitched=view.mode==='battle',hudScale=pinScale()*view.scale;
 const occupied=[];
 const put=(x,y,w,h)=>occupied.push({x,y,w,h});
 const collision=(x,y,w,h)=>occupied.some(p=>Math.abs(p.x-x)<(w+p.w)/2+5&&Math.abs(p.y-y)<(h+p.h)/2+3);
 if(pitched)for(const e of A.depthScene(s).filter(e=>e.kind==='gear'||e.kind==='gate')){
  const x=e.x+(e.kind==='gate'?(e.w||0)*.5:0),y=e.y+(e.kind==='gate'?(e.d||0)*.5:0);
  const p=view.toScreen(...DEPTH.raised(view,x,y,e.h*.44));
  put(p.x,p.y,e.w*view.scale,(e.h+e.d*.68)*view.scale);
 }
 const spots=s.squads.filter(v=>B.count(v)&&fieldFigure(v)).map(t=>{const b=K.shape(shownSquad(t));const [x,y]=pitched?DEPTH.raised(view,b.x,b.y,DEPTH.height(M,t)+10):[b.x,b.minY-3];return {t,x,y};}).sort((a,b)=>a.y-b.y);
 for(const place of K.spread(spots,34*pinScale(),34*pinScale())){
  let {t,x,y}=place;
  if(pitched){
   const a=view.toScreen(x,y);
   // Center the small pennant above its rank unless it would cover a prop or another pennant.
   const moved=[[0,0],[0,-13],[-20,-7],[20,-7],[0,-27],[-32,-14],[32,-14]].find(([dx,dy])=>!collision(a.x+dx,a.y+dy-18*hudScale,22*hudScale,17*hudScale));
   const [dx,dy]=moved||[0,-35];const p=view.toWorld(a.x+dx,a.y+dy);
   x=p.x;y=p.y;put(a.x+dx,a.y+dy-18*hudScale,22*hudScale,19*hudScale);
  }
  const chosen=group.includes(t.id),general=t.id==='chief';
  pinned(x,y,()=>{
   if(view.mode==='battle'){
    ctx.save();if(parties?.has(t.id)&&!chosen&&t.id!==hover)ctx.globalAlpha=.60;ctx.translate(0,-2);ctx.scale(chosen?.77:.61,chosen?.77:.61);
    K.standard(ctx,t,{selected:chosen,number:own.indexOf(t)+1,general});ctx.restore();
   }else K.standard(ctx,t,{selected:chosen,number:own.indexOf(t)+1,general});
   if(pitched){
    if(t.id===(hover||group[0])){
     const label=t.name+(t.stairActive?' · TWO FILES':t.stairWidth>.025?' · REFORMING':'');
     ctx.font='800 10px system-ui';const w=(ctx.measureText(label).width+14)*hudScale,p=view.toScreen(x,y);
     for(const yy of [-35,-53,-71])if(!collision(p.x,p.y+(yy-4)*hudScale,w,16*hudScale)){
      plate(0,yy,label,t.team);put(p.x,p.y+(yy-4)*hudScale,w,16*hudScale);break;
     }
    }
   }else if(chosen||t.id===hover)plate(0,general?-50:-39,t.name+' · '+(t.stairActive?'TWO FILES':t.stairWidth>.025?'REFORMING':formationName(t.formation)),t.team);
   else if(t.stairActive||t.stairWidth>.025)plate(0,general?-50:-39,t.stairActive?'TWO FILES':'REFORMING',t.team);
   else if(enemy(t)&&view.mode!=='battle')plate(0,general?-50:-39,(general?'COMMANDER · ':'')+(shortForms[t.formation]||formationName(t.formation)),t.team);
  });
  const actual=view.toScreen(x,y);
  if(view.mode==='battle')flags.push({id:t.id,sx:actual.x,sy:actual.y-18*pinScale()*view.scale,sr:12*pinScale()*view.scale});
  else flags.push({id:t.id,x,y:y-23*pinScale(),r:17*pinScale()});
 }
}
function render(){
 const k=view.scale*density;
 const [a,b,c,d]=view.matrix,origin=view.projectVector(view.x,view.y);
 ctx.setTransform(a*k,b*k,c*k,d*k,-origin.x*k,-origin.y*k);
 const angle=view.mode==='battle'&&window.RiverAngleArt, mapLabels=!angle;
 A.surround(ctx);A.draw(ctx,s,view);flags=[];
 for(const b of townList()){
  const p=buildingCenter(b),q=s.squads.find(q=>q.id===b.garrison);
  if(q&&spotted(q)){
   const own=q.team===playerTeam();if(mapLabels||group.includes(q.id))badge(p.x,p.y-22,own?q.name+' · GARRISON':'OCCUPIED',own?q.team:'red');
   if(own){flags.push({id:q.id,x:p.x,y:p.y,r:19});if(group.includes(q.id))circle(p.x,p.y,23,'#f6da99',null,1.8);}
  }
  if(townPicking()&&!townBlocked(b))circle(p.x,p.y,Math.max(b.w,b.h)*.57,'#f5dc9c',null,1.5);
 }
 if(s.mode==='deploy'&&!defending){ctx.save();ctx.setLineDash([8,7]);line(M.deploy.maxX,M.deploy.line.y[0],M.deploy.maxX,M.deploy.line.y[1],'#ebc9989a',1.5);ctx.restore();badge(...M.deploy.label,'DEPLOYMENT FIELD');}
 const {gatehouse,keep}=M.objectives;
 objective(gatehouse.x,gatehouse.y,mapLabels&&!defending?'MARKET SQUARE':null,s.gatehouse);
 objective(keep.x,keep.y,mapLabels&&!defending?'KEEP':null,s.keep);
 if(view.mode!=='battle'){
  if((defending||s.gates.outer<=0)&&view.z>1.4)for(const stage of M.marketStaging?.slots||[]){
   circle(stage.x,stage.y,8,'#dcc6889c',null,1);badge(stage.x,stage.y+17,stage.label);
  }
  badge(...M.gateArt.outer.label,s.gates.outer?'OUTER GATE · '+Math.ceil(s.gates.outer):'OUTER GATE · OPEN');
  badge(...M.gateArt.inner.label,s.gates.inner?'INNER GATE · '+Math.ceil(s.gates.inner):'INNER GATE · OPEN');
 }
 if(shown()==='maneuvers'){const task=window.RiverManeuvers.current(s);if(task?.goal&&!['Ended','Complete'].includes(task.phase)){
   circle(task.goal.x,task.goal.y,11,'#f4d593','#f7d78b32',1.3);badge(task.goal.x,task.goal.y-13,'WING POST');
  }}
 const routes=s.craft.filter(c=>c.enabled&&C.routeReady(c)&&c.id!=='ram');
 for(const c of routes)circle(c.siteX,c.siteY,19,'#dfc18c9c',null,1.25);
 if(!angle)for(const c of s.craft.filter(c=>c.enabled))drawCraft(c);
 if(ramSelected){const ram=ramObject();if(ram?.enabled)circle(ram.x,ram.y,25,'#ffe0a4','#ffdb801b',1.8);}
 const far=view.scale<(angle ? .34 : BLOCK_SCALE),gateArt=window.RiverGatehouseArt;
 const gateBeat=angle?gateArt?.frame(s,fieldFigure):null;
 const unformed=q=>window.RiverMarch?.wheeling(q)||window.RiverMarch?.fieldMarching(q);
 if(!far)figures.marchDust(ctx,s.squads.filter(q=>fieldFigure(q)).map(shownSquad),s.time);
 for(const a of picked()){
  const post=a.will&&!a.will.quiet&&B.initiativePost(a);
  if(post&&s.mode==='battle'){
   ctx.save();ctx.setLineDash([3,4]);circle(post.x,post.y,Math.max(9,post.radius),'#cae9bca3',null,1.4);ctx.restore();
  }
  if(!a.inBuilding){
   const stepping=unformed(a),raised=view.mode==='battle'&&DEPTH.height(M,a)>0;
   if(raised){const h=DEPTH.height(M,a),[dx,dy]=DEPTH.raised(view,0,0,h);ctx.save();ctx.translate(dx,dy);brackets(K.shape(a),true);ctx.restore();}
   else {brackets(K.shape(a),stepping);if(!far&&!stepping)frontArc(a);}
  }
 }
 if(willMarker&&(shown()==='atwill'||willPicking)){circle(willMarker.x,willMarker.y,8,'#f2ce8d','#f2ce8d40',1.4);badge(willMarker.x,willMarker.y-12,'AT WILL');}
 if(s.mode!=='ended'){drawFaded();if(!angle)drawOrders();}
 if(angle)RIG.clearRoster(s);
 const ranks=s.squads.flatMap(q=>q.units.filter(u=>fieldFigure(q,u)).map(u=>({q,u}))).sort((a,b)=>(a.u.hp>0)-(b.u.hp>0)||a.u.z-b.u.z||a.u.y-b.u.y);
 // One painter-order list sorts people and architecture by their footprints.
 if(angle&&DEPTH){
  const friendly=ranks.filter(({q,u})=>q.team===s.playerTeam&&group.includes(q.id)&&u.hp>0&&u.z===0).map(({u})=>u);
  const scene=A.depthScene(s).map(e=>e.kind==='house'&&friendly.some(u=>DEPTH.roofCovers(view,e,u))?{...e,cut:true}:e);
  DEPTH.shadow(ctx,scene);
  const things=scene.map(sceneItem).filter(Boolean);
  for(const {q,u} of ranks){
   const r=rigSteps.get(u),m=PX.sample(u,r,drawFraction);
   const height=DEPTH.height(M,q,u),lift=u.fall?u.fallLift||0:0;
   const [x,y]=DEPTH.raised(view,m.x,m.y,height+lift);
   const p=view.toScreen(x,y),pad=52*view.scale;
   if(p.x<-pad||p.x>vw+pad||p.y<-pad||p.y>vh+pad)continue;
   things.push({depth:DEPTH.groundDepth(view,m.x,m.y)+(height>0?23:0),paint:()=>{
    // Never substitute the previous character art while this atlas is loading.
    RIG.draw(ctx,q,u,x,y,s.time,m.speed,m.gait,view,s,{angle:m.angle,heading:r?.heading});
   }});
  }
  for(const hit of gateBeat?.effects||[])things.push({depth:DEPTH.groundDepth(view,hit.x,hit.y)+.25,paint:()=>gateArt.paint(ctx,view,DEPTH,hit,s.time)});
  for(const thing of DEPTH.painter(things))thing.paint();
  if(s.mode!=='ended')drawOrders();
 }else{
  for(const {q,u} of ranks)figures.watch(u,s.time);
  for(const t of s.squads.filter(t=>fieldFigure(t)).sort((a,b)=>a.z-b.z))K.block(ctx,shownSquad(t),s.time,{individual:true});
 }
 for(const ar of s.projectiles)paintProjectile(ar,Boolean(angle&&DEPTH));
 paintArrowLandings(Boolean(angle&&DEPTH));
 A.siegeEffects?.(ctx,s,view,p=>paintProjectile(p,Boolean(angle&&DEPTH),true));
 if(angle&&mapLabels){
  badge(M.gateArt.outer.x-26,M.gateArt.outer.y+33,s.gates.outer?'OUTER GATE · '+Math.ceil(s.gates.outer):'OUTER GATE · OPEN');
  badge(M.gateArt.inner.x+9,M.gateArt.inner.y+25,s.gates.inner?'INNER GATE · '+Math.ceil(s.gates.inner):'INNER GATE · OPEN');
 }
 if(s.mode==='battle')drawTargets();
 if(defending)drawDefensiveSites(mapLabels);
 drawStandards(gateBeat?.parties);
 drawHeroes(ranks);
 drawClashMarker(gateBeat?.parties);
 drawGhost();drawNodeDrag();drawLayerPreview();fdDraw();
 ctx.setTransform(density,0,0,density,0,0);
 if(aim?.to){const {from,to}=aim,a=Math.atan2(to.y-from.y,to.x-from.x);line(from.x,from.y,to.x,to.y,'#ffe4a1',2.4);arrowTip(to,a);}
 if(drag?.to){const {from,to}=drag;fill(from.x,from.y,to.x-from.x,to.y-from.y,'#90d7ff26');ctx.strokeStyle='#bfe6ff';ctx.lineWidth=1.2;ctx.strokeRect(from.x,from.y,to.x-from.x,to.y-from.y);}
 if(view.z>1)overviewInset();
 if(s.mode==='ended'){
  ctx.translate(vw/2-550,vh/2-330);
  fill(315,252,470,156,'#131b19ed');ctx.strokeStyle='#dab574';ctx.strokeRect(315.5,252.5,469,155);ctx.textAlign='center';ctx.fillStyle='#eeddb5';ctx.font='46px Georgia';ctx.fillText(championshipEnding()?(s.won?'Their line withdraws':'Your line withdraws'):s.won?(defending?'Riverbend holds':'Riverbend falls'):(defending?'Riverbend falls':'The line breaks'),550,329);ctx.font='16px system-ui';ctx.fillText(championshipEnding()?'Champion’s Challenge · the truce is honored':s.won?(defending?'Victory · the garrison held until relief':'Victory · the Ridge Watch holds the keep'):'Defeat · reorganize and try a different approach',550,362);
 }
}
// The squad at a map point: its standard first, then its ground.
function squadAt(x,y){
 const screen=view.toScreen(x,y);
 const flag=[...flags].reverse().find(f=>f.sr?Math.hypot(screen.x-f.sx,screen.y-f.sy)<f.sr:Math.hypot(x-f.x,y-f.y)<f.r);
 if(flag)return s.squads.find(t=>t.id===flag.id&&B.count(t));
 if(view.mode==='battle'&&DEPTH){
  let best=null,d=11;
  for(const q of s.squads)for(const u of q.units)if(u.hp>0&&fieldFigure(q,u)){
   const p=view.toScreen(...DEPTH.raised(view,u.x,u.y,DEPTH.height(M,q,u)+4));
   const n=Math.hypot(p.x-screen.x,p.y-screen.y);if(n<d){best=q;d=n;}
  }
  if(best)return best;
 }
 return s.squads.filter(t=>B.count(t)>0&&fieldFigure(t)).map(t=>{const p=K.shape(shownSquad(t));return {t,d:Math.hypot(x-p.x,y-p.y)};}).filter(v=>v.d<25).sort((a,b)=>a.d-b.d)[0]?.t;
}
function screenPoint(ev){const r=canvas.getBoundingClientRect();return {x:ev.clientX-r.left,y:ev.clientY-r.top};}
function hit(ev,menu=false){
 ev.preventDefault();const at=screenPoint(ev);
 if(swallow&&!menu){swallow=false;return;}   // the click that ends a drag-box
 // A click on the small overview moves the view and gives no order.
 if(view.z>1&&at.x>=MINI.x&&at.y>=MINI.y&&at.x<=MINI.x+MINI.w&&at.y<=MINI.y+MINI.h){view.centre((at.x-MINI.x)/MINI.w*W,(at.y-MINI.y)/MINI.h*H);return;}
 let {x,y}=view.toWorld(at.x,at.y);
 if(s.mode==='ended')return;
 if(willPicking){
  willPicking=false;if(!menu){willMarker={x:Math.round(x),y:Math.round(y)};willStatus='Map marker set.';}
  openPanel('atwill');sync();return;
 }
 if(fdPick){if(menu)fdPick=null;else fdPoint({x,y});sync();return;}
 if(!menu&&!armed&&!defending&&!ev.shiftKey){
  const ram=ramObject(),p=ram&&view.toScreen(ram.x,ram.y),k=view.scale;
  const isRam=ram?.enabled&&(view.mode==='battle'?
   Math.abs(at.x-p.x)<=Math.max(15,23*k)&&at.y>=p.y-Math.max(17,32*k)&&at.y<=p.y+Math.max(6,8*k):
   Math.hypot(x-ram.x,y-ram.y)<25);
  if(isRam){openRam();return;}
 }
 const candidate=squadAt(x,y);
 const walk=defending&&!candidate&&!townPicking()&&picked().some(q=>q.z===1)?DEPTH?.pickWalk(M,s,view,x,y):null;
 if(walk){x=walk.x;y=walk.y;}
 // W held with the right button, or an order armed from the bar, takes the next click.
 const mode=armed||(menu&&wHeld?'attackmove':null);
 if(townPicking()){if(menu){armed=null;townFeedback='Target cancelled.';sync();}else targetTown(townHit(x,y));return;}
 if(mode==='layerPlace'){
  if(menu){armed=null;layerMessage='Placement cancelled.';sync();return;}
  const preview=layerPreview(x,y);
  if(!preview?.ok){layerMessage=preview?.reason||'Choose an available front squad and open staging area.';sync();return;}
  const slots={...layerSlots},anchor={x,y,face:layerAngle*Math.PI/4};
  if(order('layer',{slots,anchor})){
   mountedLayer={slots,fronts:[slots['front-left'],slots['front-right']],released:false};
   layerMessage=slots.reserve?'Battle line ordered. The reserve holds in its slot.':'Battle line ordered.';armed=null;
  }else layerMessage='Could not place the line here.';
  sync();return;
 }
 if(mode==='layerRelease'){
  if(menu){armed=null;layerMessage='Release cancelled.';sync();return;}
  if(!candidate||!mountedLayer.fronts.includes(candidate.id)){layerMessage='Click one of the two front squads in this line.';sync();return;}
  if(order('commitreserve',{id:mountedLayer.slots.reserve,target:candidate.id})){
   mountedLayer.released=true;armed=null;layerMessage='Reserve dispatched to '+candidate.name+'.';
  }else layerMessage='The reserve could not be released.';
  sync();return;
 }
 if(mode==='reinforce'){
  if(!ally(candidate)||group.includes(candidate.id)){supportTell('Choose another friendly squad.');return;}
  const detail={friend:candidate.id,reinforce:true,append:ev.shiftKey};
  const changed=each('guard',detail).filter(Boolean).length;armed=null;
  supportTell(changed?(ev.shiftKey?'Queued support for ':'Reinforcing ')+candidate.name+'.':'These squads could not reinforce.');return;
 }
 if(mode){aimed(mode,x,y,candidate,ev.shiftKey);armed=null;sync();return;}
 if(menu&&removeAt(at))return;
 if(ally(candidate)&&!menu){choose(candidate.id,ev.shiftKey);return;}
 if(!menu&&ev.shiftKey)return;
 const queued=menu&&ev.shiftKey;
 if(enemy(candidate)&&(s.mode==='battle'||queued)){if(queued){each('queue',{target:candidate.id});sync();}else clear(candidate.id);return;}
 if(!defending&&s.mode==='battle'&&!menu){
  const c=s.craft.find(c=>{
   if(!c.enabled||c.id==='ram')return false;
   if(view.mode!=='battle')return Math.hypot(x-c.x,y-c.y)<27;
   const p=view.toScreen(c.x,c.y),h=c.id==='tower'?51:c.id==='ram'?27:7;
   return Math.abs(at.x-p.x)<24*view.scale&&at.y>=p.y-(h+10)*view.scale&&at.y<=p.y+12*view.scale;
  });
  if(c){clear(c.id);return;}
  for(const [id,a,b] of M.clickTargets)if(Math.hypot(x-a,y-b)<M.clickRadius){clear(id);return;}
 }
 moveTo(x,y,queued?'queue':'move');
}
canvas.addEventListener('click',hit);
// Double-click takes every squad of the same kind.
canvas.addEventListener('dblclick',ev=>{
 const at=screenPoint(ev),w=view.toWorld(at.x,at.y),one=squadAt(w.x,w.y);
 if(ally(one)){group=mine().filter(a=>a.role===one.role&&B.count(a)).map(a=>a.id);sync();}
});
// The right button is read on release, so that dragging it can set a facing.
let aim=null,slide=null,lastPointer='mouse';
canvas.addEventListener('contextmenu',ev=>{if(lastPointer==='mouse')ev.preventDefault();else hit(ev,true);});
function zoom(factor,at){view.zoomAt(view.z*factor,at?.x,at?.y);sync();}
function focusSquad(){duelFollow=null;const a=q();if(a&&B.count(a)){view.focus(a.x,a.y);sync();}}
function overview(){duelFollow=null;heroFollow=false;view.overview();sync();}
canvas.addEventListener('wheel',ev=>{ev.preventDefault();zoom(Math.exp(-Math.max(-120,Math.min(120,ev.deltaY))*.0031),screenPoint(ev));},{passive:false});
const inMini=p=>view.z>1&&p.x>=MINI.x&&p.y>=MINI.y&&p.x<=MINI.x+MINI.w&&p.y<=MINI.y+MINI.h;
canvas.addEventListener('pointerdown',ev=>{
 swallow=false;lastPointer=ev.pointerType;
 if(fdPick==='draw'&&ev.isPrimary&&ev.button===0){
  const at=screenPoint(ev);fdGesture={last:at,points:[view.toWorld(at.x,at.y)]};canvas.setPointerCapture(ev.pointerId);ev.preventDefault();return;
 }
 const at=screenPoint(ev);
 // Control-click is a right-click on a Mac.
 if(ev.pointerType==='mouse'&&(ev.button===2||ev.button===0&&ev.ctrlKey)){
  canvas.setPointerCapture(ev.pointerId);aim={from:at,to:null};swallow=ev.button===0;return;
 }
 if(ev.pointerType==='touch'){slide={from:at,at,moved:false};return;}
 if(ev.button===1){ev.preventDefault();canvas.setPointerCapture(ev.pointerId);pan=at;return;}
 const node=ev.button===0&&!armed&&s.mode!=='ended'?nodeAt(at):null;
 if(node?.movable){canvas.setPointerCapture(ev.pointerId);nodeDrag={node,from:at,to:null};return;}
 else if(ev.button===0&&ev.pointerType==='mouse'&&s.mode!=='ended'&&!townPicking()&&!inMini(at)){canvas.setPointerCapture(ev.pointerId);drag={from:at,to:null,add:ev.shiftKey};}
});
function boxSelect(){
 const a=drag.from,b=drag.to;
 const inside=(q,u)=>{const raised=view.mode==='battle'&&DEPTH?DEPTH.raised(view,u.x,u.y,DEPTH.height(M,q,u)+4):[u.x,u.y],p=view.toScreen(...raised);return u.hp>0&&p.x>=Math.min(a.x,b.x)&&p.x<=Math.max(a.x,b.x)&&p.y>=Math.min(a.y,b.y)&&p.y<=Math.max(a.y,b.y);};
 const found=mine().filter(t=>t.units.some(u=>inside(t,u))).map(t=>t.id);
 if(found.length){group=drag.add?[...new Set([...group,...found])]:found;sync();}
}
canvas.addEventListener('pointerleave',()=>{hover=null;pointer=null;});
canvas.addEventListener('pointermove',ev=>{const p=screenPoint(ev);
pointer=p;setCursor();
 if(fdGesture){if(Math.hypot(p.x-fdGesture.last.x,p.y-fdGesture.last.y)>22){fdGesture.points.push(view.toWorld(p.x,p.y));fdGesture.last=p;}return;}
if(nodeDrag){if(nodeDrag.to||Math.hypot(p.x-nodeDrag.from.x,p.y-nodeDrag.from.y)>6)nodeDrag.to=p;return;}
if(slide){if(slide.moved||Math.hypot(p.x-slide.from.x,p.y-slide.from.y)>12){view.panScreen(slide.at.x-p.x,slide.at.y-p.y);slide.moved=true;}slide.at=p;return;}
if(aim&&(aim.to||Math.hypot(p.x-aim.from.x,p.y-aim.from.y)>14))aim.to=p;if(drag&&(drag.to||Math.hypot(p.x-drag.from.x,p.y-drag.from.y)>8))drag.to=p;if(!pan){const w=view.toWorld(p.x,p.y);hover=squadAt(w.x,w.y)?.id??null;return;}view.panScreen(pan.x-p.x,pan.y-p.y);pan=p;});
canvas.addEventListener('pointerup',ev=>{
 if(fdGesture){const p=screenPoint(ev),points=fdGesture.points;
  if(Math.hypot(p.x-fdGesture.last.x,p.y-fdGesture.last.y)>5)points.push(view.toWorld(p.x,p.y));
  const clean=window.RiverDrawnRoute.sample(points,9);
  // A drag begins at the pen, not at a target waypoint. Tap for one point.
  const route=clean.length>1?clean.slice(1):clean;
  for(const point of route)fdPoint(point);
  fdGesture=null;fdPick=null;swallow=true;
  fdNotice=fdDraft.length?'Review '+fdDraft.length+' waypoint'+(fdDraft.length===1?'':'s')+' and submit the plan.':'No route drawn.';
  openPanel('foundation');sync();return;
 }
 if(slide){swallow=slide.moved;slide=null;return;}
 if(nodeDrag){
  const {node,to}=nodeDrag;nodeDrag=null;swallow=true;
  if(to){const w=view.toWorld(to.x,to.y);order('edit',{squad:node.squad,index:node.index,x:w.x,y:w.y});sync();}
  return;
 }
 if(aim){
  const {from,to}=aim;aim=null;
  if(!to||townPicking())hit(ev,true);
  else if(s.mode!=='ended')dragFacing(view.toWorld(from.x,from.y),view.toWorld(to.x,to.y),ev.shiftKey);
  return;
 }
 if(drag?.to){boxSelect();swallow=true;}drag=null;pan=null;
});
canvas.addEventListener('pointercancel',()=>{fdGesture=null;drag=null;pan=null;aim=null;slide=null;nodeDrag=null;});
$('#zoomIn').onclick=()=>zoom(1.26);$('#zoomOut').onclick=()=>zoom(1/1.26);$('#angleView').onclick=()=>{view.setMode(view.mode==='battle'?'overhead':'battle');sync();};$('#focusView').onclick=focusSquad;$('#overview').onclick=overview;
function rotateView(step){if(view.rotate(step)){hover=null;sync();}}
$('#viewLeft').onclick=()=>rotateView(-1);
$('#viewRight').onclick=()=>rotateView(1);
window.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||/^(input|textarea|select)$/i.test(e.target.tagName))return;
 if($('#captainScroll').open||$('#reserveArrival').open||challengeUI.open)return;
 if(e.key==='['||e.key===']'){e.preventDefault();rotateView(e.key==='['?-1:1);}
});
$('#start').onclick=shuffle;$('#pause').onclick=pause;$('#speed').onclick=cycleSpeed;$('#reset').onclick=reset;
function act(type,detail){each(type,detail);sync();}
$('#speedSelect').onchange=e=>{const i=CFG.time.speeds.indexOf(Number(e.currentTarget.value));if(i>=0)speed=i;sync();};
$('#layerRotateLeft').onclick=()=>rotateLayer(-1);$('#layerRotateRight').onclick=()=>rotateLayer(1);
$('#layerPlace').onclick=()=>layerMode('layerPlace');$('#layerRelease').onclick=()=>layerMode('layerRelease');
$('#layerPreset').onclick=()=>{layerSlots=layerDefaults();layerMessage='';sync();};
$('#layerClear').onclick=()=>{layerSlots=Object.fromEntries(layerIds.map(id=>[id,'']));if(armed==='layerPlace')armed=null;layerMessage='Draft cleared. Existing orders stay in place.';sync();};
for(const select of document.querySelectorAll('[data-layer-slot]'))select.onchange=()=>{layerSlots[select.dataset.layerSlot]=select.value;layerMessage='';sync();};
function cycleSpeed(){speed=(speed+1)%CFG.time.speeds.length;sync();}
// Shift queues a formation change behind the other orders.
function reform(name,append){
 const squads=picked(),eligible=squads.filter(a=>F.eligible(a,name));
 if(s.mode==='ended'||!eligible.length){
  formFeedback=!squads.length?'Select a friendly squad first.':(roleNotes[name]||'That drill is not available for this selection.')+'.';tell(formFeedback);return;
 }
 const queued=append||queueFormation;
 const applied=eligible.reduce((n,a)=>n+Number(!!order('formation',{squad:a.id,name,append:queued})),0);
 if(applied)queueFormation=false;
 formFeedback=applied?(queued?'Queued ':'Ordered ')+formationName(name)+' for '+applied+' '+(applied===1?'squad':'squads')+(squads.length===applied?'':'; '+(squads.length-applied)+' unchanged')+'.':'Could not change formation here.';
 tell(formFeedback);
}
$('#formQueue').onclick=()=>{queueFormation=!queueFormation;formFeedback='';sync();};
$('#special').onclick=()=>act('ability');$('#hold').onclick=()=>act('hold');$('#halt').onclick=()=>act('halt');$('#wait').onclick=()=>act('wait',{seconds:CFG.orders.waitSeconds});
$('#rally').onclick=()=>{
 const done=each('rally',{}).filter(Boolean).length;
 supportTell(done?'Rally ordered for '+done+' '+(done===1?'squad.':'squads.'):'Rally unavailable. Choose weakened ranks with a living officer.');
};
let willMarker=null,willPicking=false,willStatus='',willRosterKey='';
function syncWill(){
 const a=picked(),mission=$('#willMission').value,stance=$('#willPosture').value;
 $('#willObjectiveRow').hidden=mission!=='objectives';
 $('#willPick').hidden=mission==='objectives';
 $('#willPoint').hidden=mission==='objectives'||!willMarker;
 if(willMarker)$('#willPoint').textContent='Marker set on the map.';
 $('#willFriends').hidden=stance!=='cautious';
 const live=mine().filter(v=>B.count(v)&&!v.rout), key=live.map(v=>v.id).join(':')+'|'+group.join(':');
 if(willRosterKey!==key){
  willRosterKey=key;
  const roster=$('#willRoster'),prior=new Set([...roster.querySelectorAll('input:checked')].map(x=>x.value));
  roster.replaceChildren(...live.map(v=>{
   const b=document.createElement('input');b.type='checkbox';b.value=v.id;b.checked=prior.has(v.id)||a.length>1&&a.some(t=>t===v);
   const row=document.createElement('label');row.append(b,document.createTextNode(v.name));return row;
  }));
 }
 $('#willHint').textContent=({objectives:'Advance, fight what you can see, then resume the objective. “Next” moves on as objectives are secured.',hunt:'Search for visible enemies, then resume the sweep when contact is lost.',guard:'Move to a point and defend it. Without a marker, guard your current position.'})[mission];
 $('#willApply').disabled=s.mode==='ended'||!a.length;
 $('#willOff').disabled=!a.some(v=>v.will);
 const active=a.filter(v=>v.will?.mission).map(v=>v.name+': '+v.will.activity);
 $('#willStatus').textContent=active.length?active.join(' · '):(willStatus||'Select a squad, then apply a mission.');
}
$('#willMission').onchange=sync;$('#willPosture').onchange=sync;
$('#willPick').onclick=()=>{willPicking=true;armed=null;fdPick=null;openPanel(null);sync();};
$('#willApply').onclick=()=>{
 const a=picked(),mission=$('#willMission').value,posture=$('#willPosture').value;
 const support=[...$('#willRoster').querySelectorAll('input:checked')].map(x=>x.value);
 const spec={mission,posture,group:support,objective:mission==='objectives'?$('#willObjective').value:'next',
  point:mission==='objectives'?null:willMarker};
 const n=each('atwill',{on:true,spec}).filter(Boolean).length;
 willStatus=n?(s.commandPost?.mode==='command'&&s.mode==='battle'?'Standing order dispatched.':'Standing order applied.'):'That squad or destination cannot take the mission.';
 sync();
};
$('#willOff').onclick=()=>{each('atwill',{on:false});willStatus='At Will off. Squads are under direct control.';sync();};
$('#planFirst').onclick=()=>{shuffle();if(s.mode==='battle'){paused=true;sync();}};
$('#reinforce').onclick=()=>{note=null;arm('reinforce');};
$('#attackmove').onclick=()=>arm('attackmove');$('#guard').onclick=()=>arm('guard');$('#retreat').onclick=ev=>act('retreat',{append:ev.shiftKey});
$('#queuetoggle').onclick=()=>{queueShut=!queueShut;sync();};
for(const x of document.querySelectorAll('[data-panel]'))x.onclick=()=>{
 if(x.dataset.panel==='atwill'&&shown()!=='atwill'){
  const w=picked()[0]?.will;
  if(w?.mission){$('#willMission').value=w.mission;$('#willPosture').value=w.posture;$('#willObjective').value=w.objective;willMarker=w.point;}
 }
 togglePanel(x.dataset.panel);sync();
};
for(const x of document.querySelectorAll('.close'))x.onclick=()=>{openPanel(null);sync();};
for(const x of document.querySelectorAll('[data-f],[data-formation-option]'))x.onclick=ev=>reform(x.dataset.f||x.dataset.formationOption,ev.shiftKey);
for(const x of document.querySelectorAll('[data-order]'))x.onclick=()=>clear(x.dataset.order);
window.addEventListener('keydown',e=>{
 // By physical key, so Ctrl or Shift with a number still reads as that number.
 const digit=/^Digit([1-9])$/.exec(e.code)?.[1];
 if(e.ctrlKey&&digit&&picked().length){e.preventDefault();groups[digit]=picked().map(a=>a.id);tell('Group '+digit+' saved.');return;}
 if(e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.target.matches?.('select,input,textarea')&&e.key!=='Escape')return;
 // Tab sets the speed, except while someone is moving between controls with the keyboard.
 if($('#captainScroll').open||$('#reserveArrival').open||challengeUI.open)return;
 if(e.key==='Tab'){if(!e.shiftKey&&!document.activeElement?.matches(':focus-visible')){e.preventDefault();cycleSpeed();}return;}
 const arrow={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
 if(arrow&&view.z>1){e.preventDefault();view.panScreen(arrow[0]*47,arrow[1]*41);return;}
 if(e.repeat)return;
 if(e.key==='Home'){e.preventDefault();overview();}
 if(e.key.toLowerCase()==='c')focusSquad();
 if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();pause();}
 if(digit)pickGroup(digit,e.shiftKey);
 const formationKey={F1:'line',F2:'guard',F3:'column'}[e.key];
 if(formationKey){e.preventDefault();reform(formationKey,e.shiftKey);}
 if(['q','e','r'].includes(e.key.toLowerCase()))reform({q:'line',e:'guard',r:'column'}[e.key.toLowerCase()],e.shiftKey);
 if(e.key.toLowerCase()==='f')act('ability');
 if(e.key.toLowerCase()==='h')act('hold');
 if(e.key.toLowerCase()==='x')act('halt');
 if(e.key.toLowerCase()==='w'){wHeld=true;setCursor();}
 if(e.key.toLowerCase()==='g')arm('guard');
 if(e.key.toLowerCase()==='b')act('retreat',{append:e.shiftKey});
 if(e.key.toLowerCase()==='i'){independent=!independent;tell(independent?'Groups move independently.':'Groups keep the pace of their slowest squad.');}
 if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();deleteOrder();}
 if(e.key==='?'){togglePanel('help');sync();}
 // Esc backs out one step: an armed order, then a panel, then the selection.
 if(e.key==='Escape'){if(lensDuel){closeLens();}else if(duelFollow){duelFollow=null;}else if(fdPick){fdPick=null;fdGesture=null;fdNotice='Drawing stopped.';openPanel('foundation');}else if(armed){armed=null;note=null;layerMessage='';}else if(shown())openPanel(null);else group=[];sync();}
});
window.addEventListener('keyup',e=>{if(e.key.toLowerCase()==='w'){wHeld=false;setCursor();}});
window.addEventListener('blur',()=>{wHeld=false;});
window.addEventListener('resize',layout);
const foundation=()=>B.foundationView?.(s);
let fdView=null;
let fdDraft=[],fdAlt=null,fdEdit=-1,fdGesture=null,fdPick=null,fdNotice='',fdKey={};
function fdAction(action,detail={}){
 const before=s.log[0];const result=order('foundation',{action,...detail});
 fdNotice=result?'Order accepted.':(s.log[0]!==before?s.log[0]?.msg:null)||'Not available. Check the selected squad, target, or battle phase.';
 sync();return !!result;
}
function fdPoint(p){
 const x=Math.round(p.x),y=Math.round(p.y);
 if(fdPick==='fallback'){fdAlt={x,y};fdPick=null;openPanel('foundation');}
 else if(fdEdit>=0){fdDraft[fdEdit]={x,y};fdEdit=-1;fdPick=null;openPanel('foundation');}
 else if(fdDraft.length<9&&!fdDraft.some((u,i)=>i===fdDraft.length-1&&Math.hypot(x-u.x,y-u.y)<5))fdDraft.push({x,y});
}
function fdMap(){heroFollow=false;fdPick=fdPick?null:$('#fdInput').value;fdNotice=fdPick==='draw'?'Draw or tap the route on the map, then reopen Foundation to review.':fdPick?'Tap map points in order, then reopen Foundation.':'Map input stopped.';if(fdPick){armed=null;openPanel(null);}sync();}
function fdList(id,items,renderer){
 const key=JSON.stringify(items);if(fdKey[id]===key)return;fdKey[id]=key;
 $('#'+id).replaceChildren(...items.map(renderer));
}
function fdText(value){const p=document.createElement('p');p.textContent=value;return p;}
function fdButton(label,run){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=run;return b;}
function fdSave(){
 const a=picked();if(a.length!==1||!fdDraft.length){fdNotice='Select one squad and set at least one point.';sync();return;}
 const id=$('#fdOpening').value,kind=$('#fdLeg').value;
 const fallback=$('#fdFallback').value;
 if(fallback==='alternate'&&!fdAlt){fdNotice='Pick the alternate point on the map first.';sync();return;}
 const legs=fdDraft.map((p,i)=>({kind:i===fdDraft.length-1?kind:'move',params:p}));
 const last=legs.at(-1);
 if(id||kind==='charge')last.conditions=[...(id?[{type:'opening-usable',id}]:[]),{type:'route-usable',...(id?{id}:{})}];
 if(fallback==='walk')last.fallback={kind:'move',params:last.params};
 if(fallback==='alternate')last.fallback={kind:'move',params:fdAlt};
 if(fdAction('plan',{squadId:a[0].id,source:$('#fdInput').value,legs})){fdDraft=[];fdAlt=null;fdPick=null;fdEdit=-1;sync();}
}
function fdSync(){
 const v=fdView=foundation(),own=playerTeam(),depl=s.mode==='deploy';
 $('[data-panel=foundation]').hidden=!v;
 if(!v)return;
 $('#fdEnable').hidden=v.enabled||!depl;
 $('#fdOff').hidden=!!v.enabled;
 $('#fdBody').hidden=!v.enabled;
 if(!v.enabled){$('#fdBadge').hidden=true;return;}
 $('#fdNotice').textContent=fdNotice;
 $('#fdWeather').disabled=!depl;
 $('#fdWeather').value=v.weather?.mode||'dry';
 const condition=v.weather?.label||v.weather?.mode||'Dry';
 const wind=v.weather?.wind;
 const chosen=picked()[0];
 $('#fdBadge').hidden=false;$('#fdBadge').textContent=condition+(wind&&v.weather?.windDirection?' · '+v.weather.windDirection:'');
 $('#fdConditions').textContent=condition+(wind&&Number.isFinite(wind.x)?' · Wind '+(wind.x>=0?'east':'west')+(Math.abs(wind.y)>.3?(wind.y>0?' / south':' / north'):''):'')+(chosen?.fatigue>0?' · '+chosen.name+' fatigue '+Math.round(chosen.fatigue*(chosen.fatigue<=1?100:1))+'%':'');
 const keys=(v.openings||[]).map(a=>[a.id,a.label]);
 const k=JSON.stringify(keys);
 if(fdKey.openings!==k){fdKey.openings=k;const select=$('#fdOpening'),prev=select.value;select.replaceChildren(new Option('No trigger',''),...keys.map(([id,label])=>new Option(label||id,id)));if(keys.some(x=>x[0]===prev))select.value=prev;}
 $('#fdMap').textContent=fdPick?'Stop adding points':$('#fdInput').value==='draw'?'Draw or tap route on map':'Add waypoint on map';
 $('#fdAlt').hidden=$('#fdFallback').value!=='alternate';
 $('#fdAlt').textContent=fdAlt?'Change alternate ('+fdAlt.x+', '+fdAlt.y+')':'Pick alternate point';
 $('#fdDraftLabel').textContent=picked().length===1?picked()[0].name+' · '+fdDraft.length+' waypoint'+(fdDraft.length===1?'':'s'):'Select one friendly squad';
 fdList('fdWaypoints',fdDraft.map((u,i)=>({...u,i})),u=>fdButton('Edit '+(u.i+1)+' · '+u.x+', '+u.y,()=>{fdEdit=u.i;fdPick='direct';openPanel(null);sync();}));
 fdList('fdPlans',[...(v.plans||[]),...(v.nativeDispatches||[]).map((d,i)=>({squadId:d.order?.squad,status:'Dispatch in transit',id:'native-'+i}))],p=>{const el=fdText((s.squads.find(q=>q.id===p.squadId)?.name||p.squadId||'Plan')+' · '+p.status+(p.reason?' · '+p.reason:''));if(!['done','cancelled','failed','complete','Dispatch in transit'].includes(p.status)){el.append(' ',fdButton('Cancel',()=>fdAction('cancelPlan',{planId:p.id})));}return el;});
 const d=v.dispatch||{};
 $('#fdModeStatus').textContent='Command: '+(d.mode||'direct')+(d.ride?' · riding forward':'');
 $('#fdRide').hidden=d.mode!=='command';
 $('#fdCaptain').hidden=d.mode==='command'||!depl;
 $('#fdAcademy').disabled=!depl;
 fdList('fdReports',(d.reports||[]).slice(-5),r=>fdText((r.title?r.title+': ':'')+(r.text||r.message||r.label||'')+((r.observedAt!=null)?' · seen '+clock(r.observedAt):'')+(((r.receivedAt??r.deliveredAt)!=null)?' · received '+clock(r.receivedAt??r.deliveredAt):'')));
 const replies=(d.choices||[]).flatMap(c=>Array.isArray(c.choices)?c.choices:[c]);
 fdList('fdReplies',d.mode==='command'?[]:replies,c=>fdButton(c.label||c.text||c.id,()=>fdAction('reply',{choiceId:c.id||c.choiceId})));
 const ac=d.academy;
 $('#fdAcademyStatus').textContent=ac?.takeaway||ac?.debrief?.text||ac?.debrief?.summary||ac?.prompt||'Practice a fork: predict the rival reserve’s reply and test two credible threats.';
 $('#fdReplay').hidden=d.mode!=='academy';$('#fdVariant').hidden=d.mode!=='academy';
 fdList('fdPredictions',ac?.anchor&&!ac.prediction?(ac.routes||[]):[],p=>fdButton('Predict reply at '+p.label,()=>fdAction('academyNote',{routeId:p.id})));
 const wallStatus=$('#fdWallStatus');
 if(wallStatus){wallStatus.hidden=!Number.isFinite(v.wall?.occupied);wallStatus.textContent=wallStatus.hidden?'':'Outer wall walk: '+v.wall.occupied+' / '+v.wall.capacity+(v.wall.partial?' known occupied':' occupied');}
 fdList('fdCrossings',(v.crossings||[]).map(c=>({...c,name:s.squads.find(q=>q.id===c.squad)?.name})),c=>fdText((c.name||c.squad)+' · '+c.crossed+' across, '+c.queued+' waiting'+(c.contested?' · landing contested':'')));
 $('#fdBallistaStatus').textContent=v.ballista?((v.ballista.label||'Ballista')+' · '+v.ballista.ammo+' bolts'+(v.ballista.reloading?' · reloading':'')):'';
 $('#fdGroundStatus').textContent=gText(v.ground);

 const g=v.ground||{};
 const gs=(g.smokeSites||[]).map(x=>({...x,kind:'smoke',verb:'Screen'})).concat(
 (g.barricadeSites||[]).map(x=>({...x,kind:'barricade',verb:'Prepare barricade'})),
 (g.barricades||[]).filter(x=>x.active!==false).map(x=>({...x,kind:'clear',verb:'Clear'})),
 (g.fallbackSites||[]).map(x=>({...x,kind:'fallback',verb:'Fall back to'}))
 );
 fdList('fdGround',gs,x=>fdButton(x.verb+' '+(x.label||x.id),()=>fdAction('ground',{kind:x.kind,siteId:x.id,squadId:picked()[0]?.id})));
 const bs=[...(own==='red'&&depl?(v.ballistaPosts||[]).map(p=>({...p,action:'ballistaPost',title:'Post at '+(p.label||p.id)})):[])];
 if(own==='red'&&!depl&&v.ballista)for(const p of v.craft||[])bs.push({...p,action:'ballistaShoot',title:'Ballista: '+(p.label||p.id)},{...p,action:'bombard',title:'Catapult: '+(p.label||p.id)});
 if(v.breach&&own==='blue'&&v.breach.hp>0)bs.push({...v.breach,action:'bombard',title:'Bombard '+v.breach.label+' · '+Math.ceil(v.breach.hp)+' HP'});
 fdList('fdSiege',bs,p=>fdButton(p.title,()=>fdAction(p.action,{id:p.id})));
}
function gText(g){if(!g)return '';return [g.smokeCharges!=null?g.smokeCharges+' smoke screens':null,g.barricadeCharges!=null?g.barricadeCharges+' barricades':null,g.notice].filter(Boolean).join(' · ');}
function fdDraw(){const v=fdView;if(!v?.enabled)return;
 const g=v.ground||{};
 for(const p of g.clouds||[])circle(p.x,p.y,p.radius||18,p.phase==='warning'?'#f4ca8b':'#cccac299',p.phase==='warning'?'#c0a57335':'#aab0a25e',1.4);
 for(const plan of (v.plans||[]).filter(x=>x.status==='waiting'||x.status==='planned'||x.status==='executing')){
  const start=s.squads.find(q=>q.id===plan.squadId);
  const legs=(plan.legs||[]).slice(plan.index||0);
  if(start)fdTrails(B.previewPlan(s,start,legs));
  if(start&&plan.status==='waiting')badge(start.x,start.y+15,'WAIT');
 }
 for(const bolt of s.crossings?.bolts||[]){const a=bolt.time/bolt.life,x=bolt.x+(bolt.tx-bolt.x)*a,y=bolt.y+(bolt.ty-bolt.y)*a;line(x-5,y,x,y,'#f9db97',1.8);}
 const b=v.ballista;
 if(b&&shown()==='foundation'&&Number.isFinite(b.face)&&Number.isFinite(b.arc)){
  const reach=Math.min(100,b.range||90);
  ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.arc(b.x,b.y,reach,b.face-b.arc/2,b.face+b.arc/2);ctx.closePath();ctx.fillStyle='#f0c36a22';ctx.fill();ctx.strokeStyle='#f0c36a88';ctx.stroke();
 }
 const selected=picked()[0];
 if(selected&&window.RiverWeather){
  const spot=window.RiverWeather.terrain(s,selected.x,selected.y,selected.z),fatigue=window.RiverWeather.fatigueRead(s,selected);
  if(spot.kind==='mud'||spot.rubble||fatigue.level!=='Fresh'){
   const issue=[spot.kind==='mud'?'MUD':spot.rubble?'RUBBLE':null,fatigue.level==='Fresh'?null:fatigue.level.toUpperCase()].filter(Boolean);
   badge(selected.x,selected.y+28,issue.join(' · '));
  }
 }
 for(const p of g.barricades||[])if(p.active!==false){fill(p.x-6,p.y-4,12,8,'#5b3524');line(p.x-7,p.y+4,p.x+7,p.y-4,'#e0a066',2);}
 if(fdAlt)badge(fdAlt.x,fdAlt.y,'ALTERNATE');
 if(v.breach&&(view.mode!=='battle'||s.mode==='deploy'||shown()==='foundation')){const p=v.breach;badge(p.x,p.y,p.hp>0?'MARKED BREACH · '+Math.ceil(p.hp):'BREACH OPEN');}
 if(fdDraft.length){
  const q=picked()[0];
  if(q){const legs=fdDraft.map(p=>({kind:'move',params:p}));
   if($('#fdOpening').value)legs.at(-1).conditions=[{type:'opening-usable',id:$('#fdOpening').value}];
   fdTrails(B.previewPlan(s,q,legs),true);
  }
 }
}
function fdTrails(segments,numbered=false){
 const colors={open:'#a7e5fa',conditional:'#f4c082',blocked:'#ff8978'};
 segments.forEach(({status,points},i)=>{
  const color=colors[status],n=points.length;if(n<2)return;
  trail(points,color,status==='open'?[7,4]:[3,6]);
  arrowhead(points[n-2],points[n-1],color);
  if(numbered)waypoint(points[n-1],i+1,color);
 });
}
let captainRendered=null;
const reserveDialog=$('#reserveArrival');
reserveDialog.addEventListener('cancel',event=>event.preventDefault());
function reserveSync(){
 const col=s.campaignColumn;
 if(s.mode!=='battle'||!col?.notice){if(reserveDialog.open)reserveDialog.close();return;}
 if($('#captainScroll').open||challengeUI.open||reserveDialog.open)return;
 const arrived=col.main.reduce((sum,q)=>sum+q.n,0);
 $('#reserveArrivalSpeaker').textContent=col.rook?'Rook':'Company rider';
 $('#reserveArrivalLine').textContent=col.rook?'I saw the gate from the quay. Leave the wagons to me. The rest are here. Put them where you need them.':'The rear column made the river road, Captain. We’re clear of the wagons and waiting on your word.';
 $('#reserveArrivalUnits').textContent=arrived+' soldiers · '+col.main.length+' '+(col.main.length===1?'squad':'squads')+' · River approach';
 $('#reserveArrivalContinue').onclick=()=>{
  if(!order('foundation',{action:'acknowledgeReserve'}))return;
  reserveDialog.close();paused=false;session.owed=0;last=performance.now();sync();
 };
 paused=true;reserveDialog.showModal();$('#reserveArrivalHeading').focus();
}
function captainSync(){
 const dialog=$('#captainScroll'),state=s.commandPost,cap=window.RiverCaptain;
 const on=state?.mode==='command',active=state?.captain;
 const button=$('#captainMode');
 button.textContent=s.mode==='deploy'?'Captain mode: '+(on?'On':'Off'):'Captain log';
 button.setAttribute('aria-pressed',String(on));button.hidden=!s.foundation||s.mode!=='deploy'&&!active;
 const view=cap.read(s,M),sent=view.lastOrder,lesson=view.debrief;
 $('#captainProgress').textContent=sent?sent.title+' · '+sent.status+(sent.status==='In transit'?' · '+Math.max(0,sent.arrives-s.time).toFixed(1)+'s to arrive':''):'';
 $('#captainLesson').textContent=lesson?lesson.model+' · '+lesson.text:'';
 const msg=view.incoming;
 if(msg&&($('#reserveArrival').open||challengeUI.open))return;
 if(!msg){if(dialog.open)dialog.close();captainRendered=null;return;}
 paused=true;
 if(captainRendered===msg.id&&dialog.open)return;
 captainRendered=msg.id;
 $('#captainSpeaker').textContent=msg.from;
 $('#captainForecast').open=false;
 $('#captainWhen').textContent='Observed '+clock(msg.observedAt)+' · Received '+clock(msg.deliveredAt)+' ('+Math.max(0,msg.deliveredAt-msg.observedAt).toFixed(1)+'s old)';
 $('#captainLetter').textContent=msg.message;
 $('#captainKnowledge').textContent=msg.knowledge;
 $('#captainTravel').textContent='On reply the battle resumes. Orders take '+state.orderDelay+'s to arrive; riding takes '+state.rideDelay+'s. The captain holds to the last orders until then.';
 const error=$('#captainError');error.hidden=true;
 const choose=choice=>{
  const guess=$('#captainPrediction input:checked')?.value;
  if(!order('foundation',{action:'captainReply',reportId:msg.id,choice,prediction:guess})){
   error.textContent='That reply is no longer available. Choose another option.';error.hidden=false;return;
  }
  dialog.close();captainRendered=null;paused=false;last=performance.now();session.owed=0;sync();
 };
 $('#captainPrediction').replaceChildren(...msg.predictions.map(v=>{
  const label=document.createElement('label'),input=document.createElement('input');
  input.type='radio';input.name='captain-prediction';input.value=v.id;label.append(input,document.createTextNode(v.title));return label;
 }));
 $('#captainChoices').replaceChildren(...msg.options.map((v,i)=>{
  const b=fdButton('',()=>choose(v.id)),title=document.createElement('strong'),body=document.createElement('span');
  const tag=document.createElement('span'), tones={scout:'Guarded',reinforce:'Pragmatic',fork:'Sharp',reform:'Principled'};
  tag.className='bd-tag';tag.textContent=(i+1)+' · '+(tones[v.id]||'Order');
  b.dataset.tone=(tones[v.id]||'').toLowerCase();title.className='bd-line';title.textContent=v.title;
  body.className='bd-effect';body.textContent=v.body+(v.available?'':' Not available with the current squads.');b.append(tag,title,body);b.disabled=!v.available;return b;
 }));
 $('#captainJoin').onclick=()=>choose('ride');
 if(!dialog.open)dialog.showModal();
 $('#captainHeading').focus({preventScroll:true});
}
$('#captainScroll').addEventListener('cancel',e=>e.preventDefault());
$('#captainMode').onclick=()=>{
 if(s.mode==='deploy')fdAction('mode',{mode:s.commandPost?.mode==='command'?'direct':'command'});
 else {openPanel('foundation');$('#captainLogPanel').open=true;sync();}
};
function fdBind(){
 if(!$('#fdEnable'))return;
 $('#fdEnable').onclick=()=>fdAction('enable');
 $('#fdWeather').onchange=e=>fdAction('weather',{mode:e.currentTarget.value});
 $('#fdInput').onchange=()=>sync();
 $('#fdFallback').onchange=()=>sync();
 $('#fdAlt').onclick=()=>{fdEdit=-1;fdPick='fallback';armed=null;openPanel(null);sync();};
 $('#drawHeroRoute').onclick=()=>{
  if(s.mode==='ended'||picked().length!==1)return;
  if(fdPick==='draw'){fdPick=null;fdGesture=null;openPanel('foundation');sync();return;}
  $('#fdInput').value='draw';
  $('#fdRouteDetails').open=true;fdDraft=[];fdAlt=null;fdEdit=-1;fdPick=null;
  fdMap();
 };
 $('#fdMap').onclick=fdMap;
 $('#fdUndo').onclick=()=>{fdDraft.pop();fdEdit=-1;sync();};
 $('#fdClearDraft').onclick=()=>{fdDraft=[];fdAlt=null;fdPick=null;fdEdit=-1;sync();};
 $('#fdSave').onclick=fdSave;
 $('#fdCaptain').onclick=()=>fdAction('mode',{mode:'command'});
 $('#fdRide').onclick=()=>fdAction('ride');
 $('#fdAcademy').onclick=()=>fdAction('mode',{mode:'academy'});
 $('#fdVariant').onclick=()=>{const variant=(foundation()?.drillVariant||0)?0:1;reset();fdAction('enable');fdAction('mode',{mode:'academy',variant});openPanel('foundation');sync();};
 $('#fdReplay').onclick=()=>{
  const anchor=foundation()?.dispatch?.academy?.anchor;
  if(anchor&&s.mode!=='deploy'&&O.forkAt){
   const t=Math.ceil(anchor.at/O.TICK-.01), prior=O.record(session);
   session=O.forkAt(prior,t);s=session.state;paused=true;fdDraft=[];fdAlt=null;fdNotice='Rewound to the breach. Try another order.';
   openPanel('foundation');sync();return;
  }
  reset();fdAction('enable');fdAction('mode',{mode:'academy'});openPanel('foundation');sync();
 };
}

fdBind();view.setMode('battle');reset();init();sync();layout();
RIG.ready.addEventListener('load',sync,{once:true});RIG.ready.addEventListener('error',sync,{once:true});
// The bar at the bottom grows when the cards or buttons wrap.
new ResizeObserver(layout).observe($('.hud'));
// For checks and bug reports: the battle so far as data, with a fingerprint of the live state.
window.stoneReplay=()=>({record:O.record(session),hash:O.hash(s)});
window.stoneView=()=>({z:view.z,x:view.x,y:view.y,mode:view.mode});
window.stoneScreen=(wx,wy)=>{const p=view.toScreen(wx,wy),r=canvas.getBoundingClientRect();return [r.x+p.x,r.y+p.y];};
window.stoneMini=()=>({...MINI});
window.stoneSquad=id=>{const t=s.squads.find(v=>v.id===id);return {x:t.x,y:t.y,orders:t.orders.map(o=>o.type)};};
window.stoneFlags=()=>flags.map(f=>({...f}));
window.stoneSelection=()=>[...group];
window.stoneLayers=()=>({slots:{...layerSlots},facing:layerAngle*Math.PI/4,mounted:mountedLayer&&{...mountedLayer},speed:CFG.time.speeds[speed]});
window.stoneWaypoints=()=>waypoints().map(m=>({squad:m.squad,index:m.index,x:m.point[0],y:m.point[1],movable:m.movable}));
let lastCanvasPaint=-Infinity;
function loop(now){const elapsed=(now-last)/1000;last=now;if(!paused&&s.mode==='battle'){O.advance(session,elapsed,CFG.time.speeds[speed],(state,dt)=>{rigTick(state,dt);return !window.RiverCaptain.pending(state)&&!CHAMP?.pending(state)&&!state.campaignColumn?.notice;});if(window.RiverCaptain.pending(s)||challengeLocked()||s.campaignColumn?.notice){paused=true;sync();}drawFraction=Math.max(0,Math.min(1,.5+session.owed/O.TICK));}else drawFraction=1;if(duelFollow&&!fdPick&&!pan&&!aim&&!drag&&!slide){
 const d=readDuel();
 if(d?.id===duelFollow)view.centre((d.u.x+d.v.x)/2,(d.u.y+d.v.y)/2);
 else duelFollow=null;
 }else if(heroFollow&&heroFocus?.u.hp>0&&!fdPick&&!pan&&!aim&&!drag&&!slide)view.centre(heroFocus.u.x,heroFocus.u.y);
 // Keep order previews and camera responsive while idle without redrawing the town at 60+ Hz.
 if((s.mode==='battle'&&!paused)||drag||slide||pan||aim||fdGesture||now-lastCanvasPaint>=40){render();lastCanvasPaint=now;}
 paintLive(now);paintBout(now);paintPractice(now);if(now-dirty>165){sync();dirty=now;}requestAnimationFrame(loop);}
requestAnimationFrame(loop);
if(params.get('practice')==='1')$('#duelPractice').click();
})();