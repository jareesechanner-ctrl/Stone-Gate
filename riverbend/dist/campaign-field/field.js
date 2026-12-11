(()=>{
'use strict';
const T=window.CampaignTerrain,G=window.RiverGeometry,B=window.StoneBattle,F=window.StoneForm,S=window.CampaignField,R=window.RigMotion;
const by=id=>document.getElementById(id),qs=new URL(location.href).searchParams;
let storage;
try{storage=window.localStorage;}catch{}
const artKey='riverbend.character-display.v1';
let display='figures';
try{if(storage?.getItem(artKey)==='dots')display='dots';}catch{}
const artButtons=()=>document.querySelectorAll('[data-art]');
for(const b of artButtons())b.onclick=()=>{
 display=b.dataset.art==='dots'?'dots':'figures';
 try{storage?.setItem(artKey,display);}catch{}
 sync();
};
const receipt=window.CampaignFieldReceipt,War=window.RiverWar,requested=qs.get('run'),warPage=qs.has('war');
const active=warPage?War.active(War.read(storage),requested,T.id):receipt.active(storage,requested,T.id);
const run=active?requested:null;
const returnPath=warPage?'../campaign/war/':active?.chapter==='succession'?'../campaign/succession/':active?.chapter==='claim'?'../campaign/claim/':'../campaign/';
const returnParams=active?.crisis?'?crisis=1':'';
by('leave').href=returnPath+returnParams;
if(warPage)by('leave').textContent='War map';
const prep=['guides','charter'].includes(active?.prep)?active.prep:'';
const posture=(active?.stance??qs.get('stance'))==='aggressive'?'aggressive':'cautious',im=new Image(),canvas=by('field'),cx=canvas.getContext('2d'),view={heading:'N',slope:1,skew:0,billboard:[1,0,0,1,0,0],projectVector:(x,y)=>({x,y})};
const W=T.W,H=T.H,DW=canvas.width/W,DH=canvas.height/H;
im.src='art/'+(T.scene.art??T.id)+'.webp';
let zoom=1, camX=W/2,camY=H/2,routes=prep==='guides'||active?.riverWarning===true||active?.travel?.scouted===true,orderMode='Move',last=0,owed=0,reported=false,dirty=0, marks=new WeakMap();
const Fallback=window.RiverFallback, fallbackUI=by('fallbackScroll'), roadParleyUI=by('roadParley'), playerBreakUI=by('playerBreak');
for(const scroll of [fallbackUI,roadParleyUI,playerBreakUI])
 scroll.querySelector('.bd-art').style.setProperty('--bd-setting','url("'+im.src+'")');
const fieldPortraits={Rook:'rook',Nessa:'nessa',Tarin:'tarin',Isel:'isel'};

const millerArt=new Image();if(active?.chapter==='claim')millerArt.src='../campaign/assets/locations/residents/watch.webp';

const report=()=>Fallback?.make(storage,run,active?.company?.rookSpeakUp);
let m=S.make(posture,prep,active??{}),selection='blue-line',paused=false,formKey='',skillKey='';
// Each campaign chapter can keep one unfiled report. Its run and map must still match.
const debriefKey=run?'riverbend.field.debrief.'+(active.war?'war':active.chapter??'one')+(active.crisis?'.crisis':''):null;
let restoredDebrief=null;
if(debriefKey)try{
 const draft=JSON.parse(storage.getItem(debriefKey));
 if(draft?.run===run&&draft.map===T.id&&['won','lost'].includes(draft.done?.outcome)
    &&Number.isFinite(draft.done.elapsedSeconds)&&draft.display?.metrics&&draft.display?.squads){
  restoredDebrief=draft;
  m.done=draft.done;m.mode='ended';
  document.body.classList.add('restored-debrief');
 }
}catch{/* Unavailable browser storage leaves the normal live report available. */}
function clearDebrief(){
 if(debriefKey)try{
  if(JSON.parse(storage.getItem(debriefKey))?.run===run)storage.removeItem(debriefKey);
 }catch{/* A different report or unavailable storage needs no cleanup here. */}
 restoredDebrief=null;document.body.classList.remove('restored-debrief');
}

const firstDeployment=()=>S.available(m.s,'blue')[0]?.id??'blue-line';
selection=firstDeployment();m.report=report();
const ranks=document.createElement('details');
ranks.className='briefing';ranks.innerHTML='<summary>Deployed soldiers</summary><p id="deployedRanks" class="brief"></p>';
document.querySelector('.field-manual').append(ranks);ranks.hidden=!m.record.company;
const sq=()=>m.s.squads.find(a=>a.id===selection), chosen=()=>sq()?.team==='blue'?sq():null;
const heroes=window.RiverFieldHeroes?.mount({host:document.querySelector('.command-console'),focus:(q,u)=>{resetPlan();selection=q.id;setZoom(Math.max(zoom,1.6),u.x,u.y);}});
let planMode='',planSquad=null,groupIds=new Set(),waypoints=[],picksKey='';
function resetPlan(){planMode='';planSquad=null;groupIds.clear();waypoints=[];}
function planClick(pt){
 if(!planMode)return false;
 if(planMode==='group'){
  if(groupIds.size<2){B.say(m.s,'Choose at least two squads before picking a destination.');return true;}
  if(S.groupMove(m,[...groupIds],pt))resetPlan();
 }else if(planMode==='regroup'){
  if(S.issue(m,planSquad,'Regroup here',pt))resetPlan();
 }else if(planMode==='waypoints'&&paused&&waypoints.length<3){
  const q=m.s.squads.find(q=>q.id===planSquad);
  const from=waypoints.at(-1)??q;
  if(q&&T.media(q,pt.x,pt.y)&&T.path(q,from,pt)?.length)waypoints.push(pt);
  else B.say(m.s,'That waypoint is not reachable from the last point.');
 }
 return true;
}
function syncPlans(usable){
 if(m.done||planMode==='waypoints'&&!paused)resetPlan();
 for(const [id,mode] of [['groupMode','group'],['regroupMode','regroup'],['waypointMode','waypoints']]){
  by(id).disabled=m.mode!=='running'||!usable||mode==='waypoints'&&!paused;
  by(id).setAttribute('aria-pressed',String(planMode===mode));
 }
 by('groupPicks').hidden=planMode!=='group';
 by('waypointTools').hidden=planMode!=='waypoints';
 by('undoWaypoint').disabled=by('confirmWaypoints').disabled=!waypoints.length;
 const friends=m.s.squads.filter(q=>q.team==='blue'&&B.count(q)&&!q.rout);
 const key=JSON.stringify(friends.map(q=>[q.id,q.name,!!q.fieldCover,!!q.fieldEscort]));
 if(planMode==='group'){
  for(const id of groupIds)if(!friends.some(q=>q.id===id&&!q.fieldCover&&!q.fieldEscort))groupIds.delete(id);
  if(key!==picksKey){
   picksKey=key;
   by('groupChecks').replaceChildren(...friends.map(q=>{
    const label=document.createElement('label'),input=document.createElement('input');
    input.type='checkbox';input.value=q.id;
    label.append(input,document.createTextNode(q.name+(q.fieldCover?' · covering':q.fieldEscort?' · escorting':'')));
    input.onchange=()=>{if(input.checked&&groupIds.size<3)groupIds.add(q.id);else groupIds.delete(q.id);sync();};
    return label;
   }));
  }
  for(const input of by('groupChecks').querySelectorAll('input')){
   const q=friends.find(q=>q.id===input.value);
   input.checked=groupIds.has(q.id);input.disabled=!!(q.fieldCover||q.fieldEscort)||groupIds.size>=3&&!input.checked;
  }
 }
 text('planningHint',planMode==='group'?groupIds.size+' selected · tap a destination on the map':
  planMode==='regroup'?'Tap where '+(friends.find(q=>q.id===planSquad)?.name??'the squad')+' should pull back and reform.':
  planMode==='waypoints'?waypoints.length+' / 3 marked · Tap the map, then give the route order.':
  paused?'Choose a field order while the clock is stopped.':'Pause to mark waypoints.');
}

let eventKey='',reserveKey='';
function showFieldNotes(q){
 const log=by('battleEvents'),ranks=by('fieldReserves');
 const key=m.battleNotes.map(x=>x.id).join(',');
 if(key!==eventKey){
  eventKey=key;log.replaceChildren(...m.battleNotes.slice().reverse().map(a=>{
   const b=document.createElement('button');b.type='button';b.textContent=a.text;
   b.onclick=()=>{setZoom(1.65,a.x,a.y);canvas.focus({preventScroll:true});};return b;
  }));
 }
 log.hidden=!m.battleNotes.length;
 const list=m.reserves.filter(r=>!r.committed),id=list.map(r=>r.id).join(',');
 if(id!==reserveKey){
  reserveKey=id;ranks.replaceChildren(...list.map(r=>{
   const b=document.createElement('button');b.type='button';b.textContent='Call '+r.unit.name+' · '+m.s.squads.find(q=>q.id===r.squad)?.name;b.dataset.reserve=r.id;
   b.onclick=()=>{S.commit(m,r.id);sync();};return b;
  }));
 }
 ranks.hidden=!list.length;
 for(const b of ranks.querySelectorAll('button')){
  const r=list.find(a=>a.id===b.dataset.reserve),target=m.s.squads.find(a=>a.id===r?.squad);
  b.disabled=m.mode!=='running'||!!m.done||paused||!target||target.rout||!B.count(target);
 }
}
function installment(){
 if(m.contract?.terms!=='staged')return '';
 return m.progress>=.55?'4 silver earned on report':'4 silver installment at 55%';
}
const stamp=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const color={blue:'#73b3ec',red:'#e08370'}, known={guard:'Shield Wall',line:'Line',column:'Column',pike:'Pike Block',stagger:'Staggered',loose:'Loose Order',square:'Square',wedge:'Wedge',testudo:'Testudo'};
const text=(id,val)=>{const n=by(id);if(n.textContent!==val)n.textContent=val;};
function setup(){
 text('title',T.scene.name);document.title=T.scene.name+' | Houses of Riverbend';text('theatre',(warPage?'WAR MODE  /  ':'SHORT KINGS CAMPAIGN  /  ')+T.scene.tag.toUpperCase());
 const note=m.war==='Ambush'?'Start on both sides of the road. Break the enemy patrol or accept its withdrawal.':m.special?.type==='linked'?'Hold the crossroads and either approach together for 12 seconds. A tied zone does not count. Divide the company to hold both.':
  m.special?.ledger?'Keep two infantry with Hal. Enemy contact can break the seal even if you deliver the chest.':m.special?.type==='escort'?'Escort the wagon to the far bank. Keep two infantry nearby and clear the bridge before the wagon moves.':
  m.special?.type==='dispatch'?'Secure the bridge landing, seize the dispatch with foot soldiers, then walk the carrier back to the west-road extraction circle.':'';
 text('brief',(note||[T.scene.orders,T.scene.note].filter(Boolean).join(' '))+' '+(posture==='aggressive'?'Forced march: a short opening movement boost.':'Cautious stance: Longbows carry extra arrows.'));
 const prepNotes=[
  active?.travel?.arrival==='late'?'Late arrival · rival relief gets an 8-second head start.':'',
  active?.travel?.scouted?'Early reconnaissance · approach paths are marked.':'',
  active?.travel?.rear?.length?'Baggage guard · two Longbows are off this field, not lost.':'',
  active?.riverWarning?'Nessa’s river warning · approach routes shown from the start.':'' ,
  m.roadParley?.policy==='venn'?'Venn’s foragers and Millbrook staffmen. Work clothes, not royal armour.':m.roadParley?.policy==='road-levy'?'A small hired road watch stands at the glade.':'',
  prep==='guides'?'Local guides · routes charted, wider scouting through brush.':
   prep==='charter'?m.record.charter?'War charter · +1 contract pikeman available and +18 seconds.':'War charter · +18 seconds. The original contract pikeman is unavailable.':'',
  m.heroActive?(m.hero==='mara'?'Mara’s counsel · Ward Infantry take 20% less frontal melee damage while their Shield Wall is settled.':'Edwin’s counsel · Ward Infantry recover 18% faster in the first 12 seconds of melee.'):
   m.hero?'The Ward officer is unavailable; the retainer’s counsel cannot be applied.':'',
  m.regional?.penalty?'A rival watch cuts '+m.regional.penalty+' seconds from the relief clock.':'',
  m.drilled?'Drilled foot · Ward Infantry and Pike Guard lose 25% less morale per casualty.':'',
  m.investment==='hire'?(m.record.hire?'Contract Longbow available.':'The original Contract Longbow is unavailable. No replacement spawned.'):'',
  m.record.company?m.record.ready+' deployed · '+m.record.unavailable+' wounded or fallen unavailable.':'',
  m.record.trust||m.record.drill?'Camp: '+(m.record.trust*2.5)+'% less casualty morale loss, '+(m.record.drill*4)+'% shorter formation settling.':''
 ].filter(Boolean);
 text('preparation',prepNotes.join(' '));
 by('preparation').hidden=!prepNotes.length;by('routes').setAttribute('aria-pressed',String(routes));
 for(const q of m.s.squads.filter(q=>q.team==='blue')){
  const el=document.createElement('button');el.type='button';el.id='card-'+q.id;el.dataset.id=q.id;el.setAttribute('aria-pressed',String(q.id===selection));
  const name=document.createElement('strong'),count=document.createElement('small');name.textContent=q.name;el.append(name,count);
  el.addEventListener('click',()=>{resetPlan();selection=q.id;sync();});by('roster').append(el);
 }
 sync();
}
function bounds(){
 const r=W/(2*zoom), b=H/(2*zoom);camX=clamp(camX,r,W-r);camY=clamp(camY,b,H-b);
}
function setZoom(k,x=camX,y=camY){zoom=clamp(k,1,2.55);camX=x;camY=y;bounds();sync();}
function atEvent(e){
 const rect=canvas.getBoundingClientRect(),u=(e.clientX-rect.left)/rect.width-.5,v=(e.clientY-rect.top)/rect.height-.5;
 return {x:camX+u*W/zoom,y:camY+v*H/zoom,z:0};
}
const visible=q=>q.team==='blue'||G.visible(m.s,q);
const figureDistance=(q,pt)=>Math.min(dist(q,pt),...q.units.filter(u=>u.hp>0&&(q.team==='blue'||G.visible(m.s,q,u))).map(u=>dist(u,pt)));
const mapModes=['Move','Attack','Advance'];
function clickAt(pt,e){
 const q=chosen();if(m.done)return;
 if(planClick(pt)){sync();return;}
 const rect=canvas.getBoundingClientRect(),r=clamp((e?.pointerType==='touch'?23:18)*W/Math.max(rect.width,1)/zoom,22,66);
 const candidates=m.s.squads.filter(a=>visible(a)&&B.count(a)>0&&!a.rout);
 const nearest=(teams)=>candidates.filter(a=>teams.includes(a.team)).map(a=>({a,d:figureDistance(a,pt)})).sort((a,b)=>a.d-b.d)[0];
 if(orderMode==='Attack'&&q){
  const rival=nearest(['red']);
  if(rival&&rival.d<r)S.issue(m,q.id,'Attack',{target:rival.a.id});
  else {const friend=nearest(['blue']);if(friend&&friend.d<r){selection=friend.a.id;}else B.say(m.s,'Attack needs a visible rival. Select another order to tap ground.');}
 }else{
  const target=nearest(orderMode==='Advance'?['blue']:['blue','red']);
  if(target&&target.d<r){
   if(target.a.team==='blue')selection=target.a.id;
   else if(q)S.issue(m,q.id,'Attack',{target:target.a.id});
  }else if(q){
   if(S.issue(m,q.id,orderMode,pt))marks.set(q,{...pt,when:performance.now()});
  }
 }
 sync();
}
const pointers=new Map();
let gesture=null,suppressClick=0;
const mid=(a,b)=>({clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2});
const gap=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
const pinching=()=>{
 const [a,b]=pointers.values();if(!a||!b)return;
 const at=mid(a,b);
 gesture={type:'pinch',fromZoom:zoom,span:Math.max(8,gap(a,b)),anchor:atEvent(at),moved:true};
};
canvas.addEventListener('pointerdown',e=>{
 if(e.button>0)return;
 if(pointers.size>1)return;
 pointers.set(e.pointerId,e);
 try{canvas.setPointerCapture(e.pointerId);}catch{}
 if(pointers.size===2)pinching();
 else gesture={type:'pan',x:e.clientX,y:e.clientY,cx:camX,cy:camY,moved:false};
});
canvas.addEventListener('pointermove',e=>{
 if(!gesture||!pointers.has(e.pointerId))return;
 pointers.set(e.pointerId,e);
 const rect=canvas.getBoundingClientRect();
 if(gesture.type==='pinch'){
  const [a,b]=pointers.values();if(!b)return;
  const at=mid(a,b);
  zoom=clamp(gesture.fromZoom*gap(a,b)/gesture.span,1,2.55);
  camX=gesture.anchor.x-((at.clientX-rect.left)/rect.width-.5)*W/zoom;
  camY=gesture.anchor.y-((at.clientY-rect.top)/rect.height-.5)*H/zoom;
 }else{
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
  if(Math.hypot(dx,dy)<8&&!gesture.moved)return;
  gesture.moved=true;
  camX=gesture.cx-dx*W/zoom/rect.width;camY=gesture.cy-dy*H/zoom/rect.height;
 }
 bounds();
});
function pointerEnd(e){
 if(!pointers.has(e.pointerId))return;
 const tap=e.type==='pointerup'&&pointers.size===1&&gesture?.type==='pan'&&!gesture.moved;
 pointers.delete(e.pointerId);suppressClick=performance.now()+500;
 if(tap)clickAt(atEvent(e),e);
 if(!pointers.size)gesture=null;
 sync();
}
for(const n of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(n,pointerEnd);
// Keyboard/synthetic activation is still a click; valid pointer taps already ran.
canvas.addEventListener('click',e=>{if(performance.now()>suppressClick)clickAt(atEvent(e),e);});
canvas.addEventListener('wheel',e=>{e.preventDefault();const p=atEvent(e);setZoom(zoom*Math.exp(-e.deltaY*.002),p.x,p.y);},{passive:false});
by('zoomIn').onclick=()=>setZoom(zoom*1.25);
by('zoomOut').onclick=()=>setZoom(zoom/1.25);
by('zoomReset').onclick=()=>setZoom(1,W/2,H/2);
by('focusSquad').onclick=()=>{const q=chosen();if(q)setZoom(Math.max(zoom,1.65),q.x,q.y);};
by('findObjective').onclick=()=>{const {point}=window.RiverFieldGuide.read(m,chosen());if(point){setZoom(1.65,point.x,point.y);canvas.focus({preventScroll:true});}};
by('routes').onclick=()=>{routes=!routes;sync();};
document.querySelectorAll('[data-order]').forEach(b=>b.addEventListener('click',()=>{
 resetPlan();
 const id=b.dataset.order,q=chosen();if(mapModes.includes(id)){orderMode=id;}
 else if(q)S.issue(m,q.id,id);
 sync();
}));
for(const [id,mode] of [['groupMode','group'],['regroupMode','regroup'],['waypointMode','waypoints']])by(id).onclick=()=>{
 const was=planMode;resetPlan();
 if(was!==mode&&chosen()){
  planMode=mode;planSquad=selection;
  if(mode==='group'&&!chosen().fieldCover&&!chosen().fieldEscort)groupIds.add(selection);
 }
 sync();
};
by('fieldPlans').ontoggle=()=>{if(!by('fieldPlans').open&&planMode){resetPlan();sync();}};
by('undoWaypoint').onclick=()=>{waypoints.pop();sync();};
by('confirmWaypoints').onclick=()=>{if(paused&&S.issue(m,planSquad,'Waypoints',{points:waypoints}))resetPlan();sync();};
by('coverSquad').onchange=e=>{resetPlan();if(chosen())S.issue(m,selection,'Cover squad',{target:e.target.value});sync();};
let coverOptions='';
function syncCover(q,usable){
 const panel=by('coverPanel'),pick=by('coverSquad');
 panel.hidden=q?.role!=='archers';
 if(panel.hidden)return;
 const friends=S.available(m.s,'blue').filter(a=>a!==q);
 const key=JSON.stringify([!!q.fieldCover,friends.map(a=>[a.id,a.name])]);
 if(key!==coverOptions){
  coverOptions=key;
  pick.replaceChildren(new Option(q.fieldCover?'Stop covering':'Choose a friendly squad…',''),...friends.map(a=>new Option(a.name,a.id)));
 }
 const target=S.coverTarget(m,q);
 if(pick.value!==(target?.id??''))pick.value=target?.id??'';
 pick.disabled=!usable||(!q.ammo&&!target)||!friends.length;
 text('coverStatus',target?q.fieldCover.status+' · '+target.name+(q.ammo?' · Fires at nearby threats when clear.':''):'Bow squads follow at range and fire only at threats near the squad they cover.');
}
by('formation').onchange=e=>{if(chosen())S.issue(m,selection,'formation',{name:e.target.value});sync();};
by('skills').onclick=e=>{const t=e.target.closest('button[data-skill]');if(t&&chosen())S.issue(m,selection,'skill',{name:t.dataset.skill});sync();};
function begin(plan){if(m.mode==='ready'&&S.available(m.s,'blue').length){m.mode='running';paused=plan;}sync();}
by('start').onclick=()=>begin(false);by('planFirst').onclick=()=>begin(true);
by('pause').onclick=()=>{if(m.mode==='running')paused=!paused;sync();};
by('leave').onclick=e=>{
 if(m.mode!=='running'||m.done)return;
 e.preventDefault();text('withdrawCopy','Withdrawal ends this battle. '+(installment()?(m.progress>=.55?'Your agreed 4 silver installment will still be paid.':'You have not yet reached the paid checkpoint. '):'Your survivors return to the company.'));by('withdraw').showModal();paused=true;sync();
};
by('fightOn').onclick=()=>{by('withdraw').close();paused=false;sync();};
by('withdraw').addEventListener('cancel',e=>{e.preventDefault();by('fightOn').click();});
by('withdrawNow').onclick=()=>{by('withdraw').close();S.withdraw(m);sync();};
by('retry').onclick=()=>{clearDebrief();resetPlan();m=S.make(posture,prep,active??{});m.report=report();selection=firstDeployment();paused=false;reported=false;eventKey=reserveKey='!';marks=new WeakMap();orderMode='Move';owed=0;by('result').close();sync();};
by('result').addEventListener('cancel',e=>e.preventDefault());
by('save').onclick=()=>{
 if(!m.done)return;
 const status=run?(active.war?War.file(storage,run,T.id,m.done):receipt.save(storage,run,T.id,m.done)):'trial';
 if(status==='error'){by('resultError').hidden=false;text('resultError','Couldn’t safely save this result. Check browser storage.');return;}
 clearDebrief();
 location.href=returnPath+returnParams+(['saved','existing'].includes(status)?(returnParams?'&':'?')+'result='+encodeURIComponent(run):'');
};
document.addEventListener('keydown',e=>{
 if(e.repeat||fallbackUI.open||roadParleyUI.open||playerBreakUI.open||['BUTTON','SELECT','A'].includes(document.activeElement.tagName)||m.done)return;
 if(e.code==='Space'){e.preventDefault();if(m.mode==='ready')by('start').click();else by('pause').click();}
 if(/^[1-4]$/.test(e.key)){selection=m.s.squads.filter(q=>q.team==='blue')[Number(e.key)-1].id;sync();}
 if(e.key.toLowerCase()==='h'&&chosen()){S.issue(m,selection,'Hold');sync();}
});
function flag(name,p,fill){
 cx.save();cx.translate(p.x,p.y);cx.font='bold 11px system-ui';cx.textAlign='center';
 const w=cx.measureText(name).width+12;cx.fillStyle='#161b16ee';cx.fillRect(-w/2,-15,w,16);cx.fillStyle=fill;cx.fillText(name,0,-3);cx.restore();
}
function specialPaint(){
 const o=m.special;if(!o)return;
 if(o.type==='linked'){
  for(const [i,z] of o.zones.entries()){
   if(i===0)continue;
   const a=o.read?.[i],c=a?.held?'#bfe4b6':a?.red?'#eaa291':'#f7d286';
   cx.save();cx.setLineDash([6,4]);cx.lineWidth=1.7;cx.strokeStyle=c;cx.fillStyle=a?.held?'#a0cf8a22':'#e5c27718';
   cx.beginPath();cx.arc(z.pt.x,z.pt.y,z.r,0,Math.PI*2);cx.fill();cx.stroke();cx.restore();
   flag(z.name,z.pt,c);
  }
 }else if(o.type==='escort'){
  const w=o.wagon;
  if(m.contract?.terms==='staged'){
   let remaining=w.total*.55, point=o.road[0];
   for(let i=1;i<o.road.length;i++){
    const a=o.road[i-1],b=o.road[i],length=dist(a,b);
    if(remaining<=length){const k=remaining/length;point={x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k};break;}
    remaining-=length;
   }
   cx.save();cx.strokeStyle=m.progress>=.55?'#c7eaa7':'#ffdf88';cx.lineWidth=2;cx.beginPath();cx.arc(point.x,point.y,8,0,Math.PI*2);cx.stroke();cx.restore();
   flag('55% pay checkpoint',{x:point.x,y:point.y-11},'#ffdf88');
  }
  if(m.contract&&w.blockedAt){
   const p=w.blockedAt;cx.save();cx.fillStyle='#a350404d';cx.strokeStyle='#ffc0a2';cx.setLineDash([4,4]);cx.lineWidth=2;cx.beginPath();cx.arc(p.x,p.y,19,0,Math.PI*2);cx.fill();cx.stroke();cx.restore();
   flag('Route contested',{x:p.x,y:p.y-20},'#ffc0a2');
  }
  cx.save();cx.beginPath();cx.strokeStyle='#f6cf7b9d';cx.lineWidth=1.7;cx.setLineDash([3,5]);
  cx.moveTo(w.x,w.y);for(const p of o.road.slice(w.i))cx.lineTo(p.x,p.y);cx.stroke();cx.restore();
  cx.save();cx.translate(w.x,w.y);cx.fillStyle='#241b12da';cx.beginPath();cx.ellipse(1,4,10,5,0,0,Math.PI*2);cx.fill();
  cx.fillStyle='#997142';cx.strokeStyle='#332317';cx.lineWidth=1.8;cx.fillRect(-10,-6,18,9);cx.strokeRect(-10,-6,18,9);
  for(const x of [-6,5]){cx.beginPath();cx.arc(x,4,3.7,0,Math.PI*2);cx.fillStyle='#321f12';cx.fill();}
  cx.fillStyle=o.ledger?'#3a3028':'#ecd394';cx.fillRect(-7,-8,10,4);
  if(o.ledger){cx.fillStyle=w.sealBroken?'#a87448':'#8d292d';cx.fillRect(0,-8,3,2);if(!w.halDown){cx.fillStyle='#c19a70';cx.fillRect(-8,-11,2,2);}}
  cx.restore();
  flag(o.ledger?(w.halDown?'Ledger · Hal down':w.sealBroken?'Ledger · seal cracked':'Hal · sealed ledger'):'Supply wagon',{x:w.x,y:w.y-9},'#f9e1a3');
 }else if(m.objective>=1&&o.dispatch){
  const w=o.dispatch, at=w.cache;
  if(!w.secured){
   cx.fillStyle='#f5c67b';cx.strokeStyle='#2b2315';cx.lineWidth=1.4;
   cx.beginPath();cx.roundRect(at.x-5,at.y-6,10,8,1.5);cx.fill();cx.stroke();
   flag(w.pickup?'Dispatch · '+w.pickup.name:'Dispatch packet',{x:at.x,y:at.y-10},'#f8dda2');
  }
 }
}
function paint(now){
 const s=m.s,goal=m.goals[m.objective],sel=chosen(),t=s.time;
 cx.setTransform(1,0,0,1,0,0);cx.fillStyle='#232b21';cx.fillRect(0,0,canvas.width,canvas.height);
 cx.setTransform(DW*zoom,0,0,DH*zoom,(W/2-zoom*camX)*DW,(H/2-zoom*camY)*DH);
 if(im.complete&&im.naturalWidth)cx.drawImage(im,0,0,W,H);
 if(routes){
  cx.save();cx.strokeStyle='#ffeea5be';cx.lineWidth=2;cx.setLineDash([4,6]);
  for(const points of T.scene.lanes||[]){
   cx.beginPath();for(const [i,p] of points.entries()){const at=T.p(p);if(i)cx.lineTo(at.x,at.y);else cx.moveTo(at.x,at.y);}cx.stroke();
  }
  cx.restore();
 }
 cx.save();cx.beginPath();cx.ellipse(goal.pt.x,goal.pt.y,goal.r,goal.r,0,0,Math.PI*2);cx.fillStyle='#f5d57512';cx.fill();cx.setLineDash([6,4]);cx.lineWidth=2;cx.strokeStyle='#ffe5a4c0';cx.stroke();cx.setLineDash([]);
 if(m.progress>0) {cx.beginPath();cx.arc(goal.pt.x,goal.pt.y,goal.r,-Math.PI/2,(m.progress/goal.hold)*Math.PI*2-Math.PI/2);cx.strokeStyle='#bcf2b9';cx.lineWidth=4;cx.stroke();}
 cx.font='bold 11px system-ui';cx.textAlign='center';cx.strokeStyle='#17180f';cx.lineWidth=3;cx.strokeText(goal.name,goal.pt.x,goal.pt.y-goal.r+14);cx.fillStyle='#fff1be';cx.fillText(goal.name,goal.pt.x,goal.pt.y-goal.r+14);cx.restore();
 if(T.id==='briar'||T.id==='briar-remnant'){
  cx.save();const p=T.p([747,340]);cx.translate(p.x,p.y);cx.globalAlpha=.82;
  for(const [x,y,w,h] of [[-91,-46,31,13],[-68,-56,41,17],[-37,-60,51,18],[4,-64,56,20],[43,-60,52,17],[73,-55,22,13]]){
   cx.fillStyle='#504c45';cx.beginPath();cx.moveTo(x,y);cx.lineTo(x+w,y-3);cx.lineTo(x+w-3,y+h);cx.lineTo(x+4,y+h+1);cx.fill();
   cx.fillStyle='#969080';cx.beginPath();cx.moveTo(x,y);cx.lineTo(x+7,y-8);cx.lineTo(x+w,y-3);cx.lineTo(x+w-9,y+4);cx.fill();
  }
  cx.restore();
 }
 specialPaint();
 if(sel)for(const archer of s.squads){
  const f=S.coverTarget(m,archer);
  if(!f||(archer!==sel&&f!==sel)||!B.count(archer))continue;
  cx.save();cx.beginPath();cx.moveTo(archer.x,archer.y);cx.lineTo(f.x,f.y);
  cx.setLineDash([2,5]);cx.strokeStyle='#f5d483';cx.lineWidth=2;cx.stroke();cx.restore();
 }
 if(planMode==='waypoints'&&waypoints.length){
  const q=s.squads.find(q=>q.id===planSquad);
  if(q){
   cx.save();cx.strokeStyle='#f6d894';cx.lineWidth=1.8;cx.setLineDash([3,4]);cx.beginPath();cx.moveTo(q.x,q.y);
   for(const p of waypoints)cx.lineTo(p.x,p.y);cx.stroke();cx.setLineDash([]);
   cx.font='bold 10px system-ui';cx.textAlign='center';cx.textBaseline='middle';
   for(const [i,p] of waypoints.entries()){cx.fillStyle='#292b24';cx.beginPath();cx.arc(p.x,p.y,9,0,Math.PI*2);cx.fill();cx.stroke();cx.fillStyle='#f6d894';cx.fillText(i+1,p.x,p.y);}
   cx.restore();
  }
 }
 if(sel?.follow?.path?.length){
  cx.save();cx.beginPath();cx.moveTo(sel.x,sel.y);for(const p of sel.follow.path.slice(sel.follow.idx))cx.lineTo(p.x,p.y);
  cx.setLineDash([4,4]);cx.strokeStyle='#b9e0ff';cx.lineWidth=1.6;cx.stroke();cx.restore();
 }
 const sprites=[];
 for(const q of s.squads)if(visible(q))for(const u of q.units)if(q.team==='blue'||G.visible(s,q,u))sprites.push({q,u});
 sprites.sort((a,b)=>a.u.y-b.u.y);
 R?.clearRoster(s);
 const ready=display==='figures'&&R?.loaded();
 const art=display==='dots'?'dots':ready?'short-kings':R?.ready?.complete||!R?'markers':'loading';
 if(canvas.dataset.characterArt!==art){
  canvas.dataset.characterArt=art;
  text('figureStatus',art==='dots'?'Dots selected':art==='short-kings'?'Short Kings figures':art==='loading'?'Loading Short Kings…':'Figure art unavailable · reload to retry');
 }
 for(const {q,u} of sprites){
  if((q===sel||planMode==='group'&&groupIds.has(q.id))&&u.hp>0){
   cx.strokeStyle='#fff5bf';cx.lineWidth=.85;cx.beginPath();cx.ellipse(u.x,u.y+1.6,5.5,2.35,0,0,Math.PI*2);cx.stroke();
  }
  cx.save();if(q.team==='blue'&&T.cover(u.x,u.y))cx.globalAlpha=.76;
  if(ready&&!q.lightPatrol&&q.roadCloth&&millerArt.complete&&millerArt.naturalWidth){
   if(u.hp>0)cx.drawImage(millerArt,u.x-6,u.y-22+Math.sin(u.fieldGait||0)*Math.min(1,(u.fieldSpeed||0)/12),12,23);
   else{cx.save();cx.globalAlpha*=.75;cx.translate(u.x,u.y);cx.rotate(Math.PI*.4);cx.drawImage(millerArt,-6,-12,12,22);cx.restore();}
  }else if((!ready||!R.draw(cx,q,u,u.x,u.y,t,u.fieldSpeed??0,u.fieldGait??0,view,s,{angle:u.angle}))&&u.hp>0){cx.fillStyle=color[q.team];cx.strokeStyle='#17211b';cx.lineWidth=1.2;cx.beginPath();cx.arc(u.x,u.y,q===sel?3.7:3.1,0,Math.PI*2);cx.fill();cx.stroke();}
  cx.restore();
 }
 for(const q of s.squads){
  if(!visible(q)||!B.count(q))continue;
  const top=Math.min(...q.units.filter(u=>u.hp>0).map(u=>u.y))-18;
  cx.save();cx.translate(q.x,top);cx.fillStyle='#17201c';cx.beginPath();cx.roundRect(-12,-11,24,14,4);cx.fill();
  cx.strokeStyle=color[q.team];cx.lineWidth=1.25;cx.stroke();
  cx.fillStyle=q===sel?'#fff0b4':color[q.team];cx.font='bold 10px system-ui';cx.textAlign='center';cx.fillText(B.count(q).toString(),0,-1);
  cx.restore();
 }
 if(m.turnCue&&s.time-m.turnCue.at<.85){
  const a=m.turnCue, k=clamp((s.time-a.at)/.85,0,1);
  cx.save();cx.lineWidth=2;cx.strokeStyle='rgba(255,200,118,.88)';
  for(let j=0;j<5;j++){
   const f=(v)=>({x:a.from.x+(a.to.x-a.from.x)*v,y:a.from.y+(a.to.y-a.from.y)*v-Math.sin(Math.PI*v)*(12+j*4)+j*2});
   const u=f(Math.max(0,k-.12)),v=f(k);
   cx.beginPath();cx.moveTo(u.x,u.y);cx.lineTo(v.x,v.y);cx.stroke();
  }
  cx.restore();
 }
 heroes?.paint(cx,m,sprites,{zoom,dots:display==='dots'});
 for(const a of s.projectiles){
  if(a.tx===undefined||a.ty===undefined)continue;
  const paint=window.RiverPresentation,t=a.time/a.life;
  if(!paint)continue;
  const f=paint.flight(a,t,10,3,undefined,4.6),d=paint.flight(a,t<.98?t+.014:t-.014,10,3,undefined,4.6);
  const head={x:f.x,y:f.y-f.h},next={x:d.x,y:d.y-d.h};
  const tangent=t<.98?{x:2*head.x-next.x,y:2*head.y-next.y}:next;
  paint.drawArrow(cx,head,tangent,.8,!!a.fire);
 }
}
const element=(tag,copy='')=>{const e=document.createElement(tag);e.textContent=copy;return e;};
function statRows(parent,rows){
 parent.replaceChildren(...rows.map(([label,value])=>{
  const row=element('div');row.append(element('dt',label),element('dd',String(value)));return row;
 }));
}
const roleArt={swords:'rook',spears:'nessa',archers:'isel',cavalry:'tarin'};
const roleLabel={swords:'Frontline',spears:'Pike guard',archers:'Ranged',cavalry:'Mounted'};
let musterKey='';
const draftKey=run?'riverbend.field-muster.'+run:null;
function restoreDraft(){
 if(!draftKey)return;
 try{
  const draft=JSON.parse(window.sessionStorage.getItem(draftKey));
  if(!Array.isArray(draft))return;
  // Put soldiers back in the line first, then move others out of it.
  for(const order of ['field','camp','reserve'])for(const [squad,id,value] of draft)if(value===order)S.assignMuster(m,squad,id,order);
 }catch{}
}
function saveDraft(){
 if(!draftKey)return;
 try{
  const draft=m.s.squads.filter(q=>q.team==='blue').flatMap(q=>(S.muster(m,q.id)??[]).map(p=>[q.id,p.id,p.order]));
  window.sessionStorage.setItem(draftKey,JSON.stringify(draft));
 }catch{}
}
restoreDraft();
function drawMusterAssignments(rows){
 const panel=by('musterAssignments'),q=chosen();
 panel.replaceChildren(element('h3',q?.name??'Soldier assignments'));
 if(!rows?.length){panel.append(element('p','No fit soldiers in this squad.'));return;}
 panel.append(element('p','Keep two fit soldiers deployed where possible. One reserve per squad can be called during battle.'));
 for(const p of rows){
  const row=element('label'),sel=element('select');
  const person=element('span',p.name);
  if(active?.war)person.append(element('small',' · '+Number(p.hp.toFixed(1))+' / '+Number(p.maxHp.toFixed(1))+' HP'));
  sel.setAttribute('aria-label',p.name);
  row.append(person,sel);
  for(const [value,label] of [['field','Deploy'],['reserve','Reserve'],['camp','Stay in camp']]){
   const choice=element('option',label);choice.value=value;sel.append(choice);
  }
  sel.dataset.musterPerson=p.id;sel.value=p.order;
  sel.onchange=()=>{
   const error=S.assignMuster(m,q.id,p.id,sel.value);
   if(error){sel.value=p.order;text('musterFeedback',error);return;}
   const label=sel.selectedOptions[0].textContent;
   saveDraft();sync();
   text('musterFeedback',p.name+' · '+label);
   panel.querySelector('[data-muster-person="'+CSS.escape(p.id)+'"]')?.focus({preventScroll:true});
  };
  panel.append(row);
 }
}
function syncMuster(){
 const visible=m.mode==='ready';
 by('muster').hidden=!visible;document.querySelector('main').classList.toggle('is-muster',visible);
 if(!visible)return;
 const squads=m.s.squads.filter(q=>q.team==='blue'), ready=squads.reduce((n,q)=>n+B.count(q),0);
 const reserves=m.reserves.filter(r=>!r.committed), unavailable=m.record.unavailable??0;
 const rows=S.muster(m,selection);
 const key=JSON.stringify([selection,rows,unavailable,reserves.map(r=>r.id),squads.map(q=>[q.id,q.name,B.count(q),q.formation])]);
 if(key===musterKey)return;
 musterKey=key;
 text('musterObjective',T.scene.name+' · '+(by('brief').textContent||T.scene.note));
 text('musterMode',active?.war?'War company deployment':run?'Campaign deployment':'Practice muster');
 text('musterReserve',reserves.length?'Hold in reserve: '+reserves.map(r=>r.unit.name).join(' · ')+'. Commit them from the battle command panel.':'No separate field reserves.');
 by('musterDeploy').disabled=by('musterPlan').disabled=!ready;
 statRows(by('musterTotals'),[['Squads fielded',squads.filter(q=>B.count(q)).length],['Deploying',ready],['In reserve',reserves.length],['Staying in camp',squads.reduce((n,q)=>n+(S.muster(m,q.id)??[]).filter(p=>p.order==='camp').length,0)],['Unavailable',unavailable],...(m.record.granary?[['On Granary Watch',m.record.granary]]:[])]);
 by('musterSquads').replaceChildren(...squads.map(q=>{
  const b=element('button');b.type='button';b.dataset.musterSquad=q.id;b.setAttribute('aria-pressed',String(selection===q.id));b.disabled=!B.count(q);
  const img=document.createElement('img');img.alt='';img.loading='lazy';img.width=54;img.height=54;
  const portrait=roleArt[q.role]??(/pike/i.test(q.name)?'nessa':/vanguard|horse/i.test(q.name)?'tarin':'rook');
  img.src='../campaign/camp/portraits/'+portrait+'.webp';img.title='Class illustration';
  const copy=element('span');copy.append(element('small',roleLabel[q.role]??'Company squad'),element('strong',q.name),element('span',B.count(q)+' ready · '+(active?.war?'Level '+q.warLevel+' · +'+War.hpBonus(q.warLevel)+'% max HP':known[q.formation]??'Deploys in field formation')));
  b.append(img,copy);b.onclick=()=>{selection=q.id;text('musterFeedback','');sync();by('musterSquads').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});};return b;
 }));
 drawMusterAssignments(rows);
}
function openFromMuster(plan){
 begin(plan);if(m.mode==='running')by('field').focus();
}
by('musterPlan').onclick=()=>openFromMuster(true);
by('musterDeploy').onclick=()=>openFromMuster(false);
function sync(){
 const s=m.s,q=chosen(),goal=m.goals[m.objective];
 syncMuster();
 text('objName',goal.name);
 text('clock',m.mode==='ready'?'Muster':stamp(Math.max(0,m.limit-s.time))+' left');
 by('meter').max=goal.hold;by('meter').value=m.progress;
 const {blue=0,red=0}=m.occupancy||{};
 const defaultRead=m.mode==='ready'?'Hold for '+goal.hold+' seconds':blue&&red&&blue===red?'Contested':blue>=2&&blue>red?'Holding · '+m.progress.toFixed(1)+' / '+goal.hold+' s':(paused?'Paused · ':'')+'Hold for '+goal.hold+' seconds';
 const special=m.special;
 let stateText=m.war==='Ambush'?'Patrol dispersed · '+Math.floor(m.progress*100)+'%':defaultRead;
 if(special?.type==='linked'){
  const read=special.read||[];
  stateText='Hold crossroads + one approach · '+m.progress.toFixed(1)+' / '+goal.hold+' s';
  text('objectivePlan',special.zones.map((z,i)=>z.name+': '+(read[i]?.held?'held':read[i]?.contested?'contested':read[i]?.red?'rival':'open')).join(' · '));
 }else if(special?.type==='escort'){
  stateText=special.wagon.status+' · '+Math.floor(m.progress*100)+'%';
  const w=special.wagon;
  text('objectivePlan','');
  if(m.contract&&w.blockedAt)stateText=(special.ledger?'Hal stopped:':'Wagon stopped:')+' route contested · '+Math.floor(m.progress*100)+'%';
  else if(m.contract&&w.status.startsWith('Waiting'))stateText=(special.ledger?'Hal waiting for infantry':'Wagon waiting for infantry')+' · '+Math.floor(m.progress*100)+'%';
 }else if(special?.type==='dispatch'){
  if(m.objective===2)stateText=special.dispatch.pickup?'Carrier: '+special.dispatch.pickup.name:'Dispatch dropped · recover with foot';
  text('objectivePlan','');
 }
 text('control',stateText);
 const guide=window.RiverFieldGuide.read(m,q), pay=installment();
 text('nextOrder',guide.hint);by('findObjective').hidden=!guide.point;if(guide.point)text('findObjective',guide.label);
 text('installment',pay);by('installment').hidden=!pay;showFieldNotes(q);
 by('objectivePlan').hidden=!special||!by('objectivePlan').textContent;
 if(q?.departed){selection=firstDeployment();formKey='';skillKey='';}
 const empty=!S.available(s,'blue').length;
 by('start').disabled=m.mode!=='ready'||empty;by('planFirst').disabled=by('start').disabled;by('planFirst').hidden=m.mode!=='ready';
 const reserveButton=by('markReserve');reserveButton.hidden=!m.report?.active;
 reserveButton.disabled=!q||!!m.done||!Fallback?.available(q)||q.moving||q.contactRead?.engaged||q.fieldEscort;
 text('markReserve',q&&m.report?.reserve===q.id?'Clear reserve':'Mark as reserve');reserveButton.setAttribute('aria-pressed',String(!!q&&m.report?.reserve===q.id));
 by('pause').disabled=m.mode!=='running'||fallbackUI.open||roadParleyUI.open||playerBreakUI.open;text('pause',paused?'Resume':'Pause');
 by('routes').setAttribute('aria-pressed',String(routes));text('routes',routes?'Hide paths':'Show paths');
 text('selected',q?.name||'Select a squad');
 text('squadState',q?S.describe(s,q)+' · Morale '+Math.floor(q.morale)+(q.fieldDeputy?.hp>0?' · Acting lead: '+q.fieldDeputy.name:'')+(q.role==='archers'?' · '+q.ammo+' arrows':'')+(active?.war?' · Level '+q.warLevel+' · +'+War.hpBonus(q.warLevel)+'% max HP':''):'');
 text('message',m.mode==='ready'&&empty?'No company soldiers can muster. Return to camp to recover.':s.log[0]?.msg||'');
 if(m.record.company&&q)text('deployedRanks',q.units.map(u=>u.name+(u.hp<=0?' (down)':'')).join(' · ')||'No soldiers fit to deploy in this squad.');
 text('zoomValue',Math.round(zoom*100)+'%');by('zoomOut').disabled=zoom<1.005;by('zoomIn').disabled=zoom>2.545;by('focusSquad').disabled=!q;
 text('mapHint',planMode?'Follow the instructions in Field planning.':({Move:'Tap ground to move. Tap a visible rival to attack.',Attack:'Tap a visible rival to order a direct attack.',Advance:'Tap ground to advance and engage enemies along the way.'})[orderMode]);
 for(const b of artButtons())b.setAttribute('aria-pressed',String(display===b.dataset.art));
 for(const el of by('roster').querySelectorAll('button')){
  const a=s.squads.find(q=>q.id===el.dataset.id),label=a.fieldYielded?'Withdrew · Needs regrouping':a.departed?'Departed':B.count(a)+' / '+a.n+(a.rout?' · Routed':a.campWounded||a.campDead?' · '+(a.campWounded+a.campDead)+' unavailable':'');
  el.setAttribute('aria-pressed',String(a===q));el.disabled=!B.count(a)||a.rout;
  if(el.lastChild.textContent!==label)el.lastChild.textContent=label;
 }
 const usable=q&&B.count(q)>0&&!q.rout&&!m.done;
 syncCover(q,usable);syncPlans(usable);heroes?.sync(m);
 document.querySelectorAll('[data-order]').forEach(el=>{
  el.disabled=!usable;
  if(el.dataset.order==='Escort caravan'){
   el.hidden=m.special?.type!=='escort';
   el.textContent=m.special?.ledger?'Escort Hal':'Escort wagon';
   el.disabled=!usable||!['swords','spears'].includes(q?.role);
   el.setAttribute('aria-pressed',String(Boolean(q?.fieldEscort)));
  }
  if(mapModes.includes(el.dataset.order))el.setAttribute('aria-pressed',String(el.dataset.order===orderMode));});
 const choices=Object.keys(known).filter(a=>q&&F.eligible(q,a));
 if(choices.join('|')!==formKey){formKey=choices.join('|');by('formation').replaceChildren(...choices.map(a=>new Option(known[a],a)));}
 by('formation').disabled=!usable;if(q)by('formation').value=q.formation;
 if(q?.role!==skillKey){skillKey=q?.role;by('skills').replaceChildren(...(S.unitActions()[skillKey]||[]).map(([label,id])=>{
  const b=document.createElement('button');b.textContent=label;b.type='button';b.dataset.skill=id;return b;
 }));}
 const bow=q?.role==='archers'?window.CampaignFieldBow.read(m,q):null;
 text('skillStatus',bow?.title||window.RiverCombatDock.style(q,q?.combatStyle)?.[1]||'');
 for(const b of by('skills').children){
  b.disabled=!usable||(q?.role==='archers'?!window.CampaignFieldBow.enabled(m,q,b.dataset.skill):!window.RiverCombatDock.offered(s,q,b.dataset.skill));
  const on=q?.role==='archers'?b.dataset.skill==='archer-volley'?bow?.busy:q.archerStyle===b.dataset.skill.replace('archer-',''):q?.combatStyle===b.dataset.skill;
  b.setAttribute('aria-pressed',String(Boolean(on)));
 }
 if(m.done&&!reported){
  reported=true;
  if(m.report?.results.length)m.done.fallbackReports=m.report.results.slice(0,8);
  const warResult=active?.war?War.preview(War.read(storage),{...m.done,map:T.id,runId:run}):null;
  const after=warResult?warResult.after:run?window.RiverCompany?.aftermath(storage,m.done):null;
  const d=restoredDebrief?.display??window.RiverDebrief.read(m,Boolean(run),after,window.MillbrookContract?.settle,stamp);
  if(debriefKey&&!restoredDebrief)try{
   storage.setItem(debriefKey,JSON.stringify({run,map:T.id,done:m.done,display:d}));
  }catch{/* The live report remains available to file. */}
  const preview=warResult?warResult.money:run?window.RiverDebrief.rewards(storage,active,{...m.done,map:T.id,runId:run,companyAftermath:after}):[];
  by('result').style.setProperty('--result-art','url("art/'+(T.scene.art??T.id)+'.webp")');
  text('resultStatus',run?'Awaiting filing':'Practice · not filed');
  text('resultSpoilsNote',!run?'Practice leaves your campaign ledger unchanged.':preview.some(([label])=>label==='silver'||label==='gold')?'Expected changes when this report is filed.':'Full contract settlement appears in the campaign ledger after filing.');
  statRows(by('resultSpoils'),preview.map(([label,value])=>[label,value>0?'+'+value:String(value)]));
  statRows(by('resultInjuries'),d.injuries);
  text('resultField',T.scene.name+' · After-action debrief');text('resultTitle',d.title);text('resultReason',d.reason);
  by('result').dataset.outcome=m.done.outcome;
  by('resultMetrics').replaceChildren(...d.metrics.map(([label,value])=>{
   const row=element('div','');row.append(element('dt',label),element('dd',value));return row;
  }));
  by('resultSquads').replaceChildren(...d.squads.map(({name,ready,total})=>{
   const row=element('li','');row.append(element('strong',name),element('span',total?ready+' / '+total+' still standing':'Not deployed'));return row;
  }));
  text('resultCarry',d.carry);by('resultError').hidden=true;if(warPage)text('save','Return to War Map');by('result').showModal();
 }
}
function displayFallback(event){
 if(!event||fallbackUI.open||by('withdraw').open||by('result').open)return;
 paused=true;owed=0;
 by('fallbackPortrait').hidden=event.who.name!=='Rook';
 fallbackUI.querySelector('.bd-cutout').toggleAttribute('hidden',event.who.name==='Rook');
 text('fallbackSpeaker',event.who.name);text('fallbackWords','“'+event.line+'”');text('fallbackStatus','');
 const q=m.s.squads.find(p=>p.id===event.id), spare=Fallback.reserve(m.report,m,q=>T.media(q,event.goal.x,event.goal.y)&&T.path(q,q,event.goal)?.length);
 const rows=[
  ['reserve','Pragmatic · Send the reserve','Send '+(spare?.name??'the reserve')+' to their mark. Hold it until we know more.','Commits the named reserve here. It won’t be free to cover another position.',!spare],
  ['hold','Principled · Hold where they are','Stop pulling '+event.name+' across the field. Hold the ground they’re on.','Replaces their move with Hold. The fallback point remains uncovered.',false],
  ['direct','Take direct control','','Selects '+event.name+' and centers the camera. No new order. The map stays paused.',false],
  ['keep','Keep the existing order','','Dismiss the scroll and resume the current orders.',false]
 ];
 by('fallbackStrategy').open=false;by('fallbackStrategy').hidden=!spare;
 by('fallbackChoices').replaceChildren(...rows.map(([id,label,line,cost,disabled],index)=>{
  const b=document.createElement('button');b.type='button';b.disabled=disabled;
  const [tone,action]=label.includes(' · ')?label.split(' · '):[id==='keep'?'Guarded':'Direct',label];
  b.dataset.tone=tone.toLowerCase();const tag=document.createElement('span');tag.className='bd-tag';tag.textContent=(index+1)+' · '+tone;
  const a=document.createElement('strong');a.textContent=action;b.append(tag,a);
  if(line){const l=document.createElement('span');l.className='bd-effect';l.textContent='“'+line+'”';b.append(l);}
  const c=document.createElement('small');c.textContent=disabled?'No marked reserve is free and able to reach the point.':cost;b.append(c);
  b.onclick=()=>{
   if(!Fallback.answer(m.report,m,id,(q,order,p)=>S.issue(m,q.id,order,p))){text('fallbackStatus','That order isn’t available. Choose another reply.');return;}
   fallbackUI.close();paused=id==='direct';
   if(id==='direct'&&q){selection=q.id;setZoom(Math.max(zoom,1.45),q.x,q.y);}
   canvas.focus({preventScroll:true});sync();
  };
  return b;
 }));
 fallbackUI.showModal();by('fallbackHeading').focus({preventScroll:true});sync();
}
fallbackUI.addEventListener('cancel',e=>e.preventDefault());
by('markReserve').onclick=()=>{
 const q=chosen();if(!q||!m.report)return;
 m.report.reserve=m.report.reserve===q.id?null:q.id;sync();
};
function showRoadParley(){
 if(roadParleyUI.open)return;paused=true;owed=0;
 const p=m.roadParley,venn=p.policy==='venn',ridge=p.policy==='briar',early=venn||ridge||p.policy==='road-levy';
 text('roadParleyKicker',T.scene.name+' · '+({ 'leader-down':'Patrol leader down', 'patrol-loss':'Patrol taking losses', 'overwhelmed':'Patrol overwhelmed' }[p.cause]??'White cloth'));
 text('roadParleySpeaker',ridge?(p.leaderAlive?'Bandit leader':'Surviving deserter'):venn&&p.leaderAlive?'Sergeant Venn':venn?'Surviving forager':p.policy==='sable'?'Grey Company lieutenant':p.policy==='crossing-levy'?'Road levy speaker':'Hired watch leader');
 text('roadParleyLine',ridge?'“Hold up! We didn’t know the carter hired a whole company. Let us grab our packs and clear off the ridge, and you can keep the mules.”':venn?(p.leaderAlive?'“Hold, hold! Nobody here’s paid enough to die over Riverbend flour. Let us load our wounded and clear the planks.”':'“Enough! Drop your points. We’re not dying in the mud for a bridge toll. Let us take our wounded and go.”'):
  p.policy==='sable'?'“The captain pays us to come home. Let us take the people we can carry, and we’ll leave you the road.”':'“Open the road behind us, Captain. We’ll take the people we can carry and leave you the crossing.”');
 by('roadParley-disarmed').hidden=!early;by('roadParley-guarded').hidden=!early;
 text('roadParleySpare',ridge?'“Drop the stolen tack and the bows, then get off my ridge.”':venn?'“Take your wounded and get off the bridge. Leave the flour.”':'“Take your wounded and go. Leave the road clear.”');
 text('roadParleyTerms',ridge?'End the fight and claim the camp. The deserters go north.':early?(venn?'Fighting stops; no extra battle injuries. You still have to escort the wagon to the far bank.':'The patrol leaves. No extra battle injuries. The clearing is secured.'):'Let these fighters withdraw. Your current objective still has to be completed.');
 text('roadParleyLoot',ridge?'“Leave the boots, the packs, and the steel. Walk out in your shirts.”':venn?'“Leave your sticks, blades and spare provisions on the planks. Then walk back to Cael’s camp.”':'“Leave your gear and spare provisions, then walk home.”');
 text('roadParleyPress',early?'Fighting continues. Risks more injuries and raises Crown Heat when the report is filed.':'Fighting continues and risks more injuries.');
 text('roadParleyGuard',ridge?'“Bind them for Riverbend’s town watch.”':'“Move fast. My spears stay up until you’re past the hedgerow.”');
 text('roadParleyGuardCost',ridge?'Bring them to the watch · 1 energy · +1 Riverbend standing.':'Hold position until the patrol is clear. No extra battle injuries.');
 text('roadParleySharp','“You don’t get to rob a road and ask for terms when you lose. Finish them.”');
 roadParleyUI.showModal();by('roadParleyHeading').focus({preventScroll:true});sync();
}
for(const id of ['spared','disarmed','guarded','pressed'])by('roadParley-'+id).onclick=()=>{
 if(!S.answerRoadParley(m,id))return;
 roadParleyUI.close();paused=false;owed=0;last=performance.now();canvas.focus({preventScroll:true});sync();
};
roadParleyUI.addEventListener('cancel',e=>e.preventDefault());
function showPlayerBreak(){
 if(playerBreakUI.open)return;const p=m.playerBreak.pending;paused=true;owed=0;
 text('playerBreakHeading',p.name+' is wavering');
 text('playerBreakSpeaker',p.by);
 text('playerBreakLine','“'+p.name+' is wavering '+(p.flank?'on the flank':'at the line')+'. They’re taking hits and looking for the rear road. Tell them what to do before they break on their own.”');
 const portrait=by('playerBreakPortrait'), known=Object.hasOwn(fieldPortraits,p.by);
 portrait.hidden=!known;
 if(known)portrait.src='../campaign/camp/portraits/'+fieldPortraits[p.by]+'.webp';
 by('playerBreak-cover').disabled=!p.end;by('playerBreak-yield').disabled=!p.canYield;
 playerBreakUI.showModal();by('playerBreakHeading').focus({preventScroll:true});sync();
}
for(const id of ['cover','yield','tighten','hold'])by('playerBreak-'+id).onclick=()=>{
 const status=by('playerBreakStatus');status.textContent='';
 if(!S.answerPlayerBreak(m,id)){status.textContent='That order isn’t available. Choose another reply.';return;}
 playerBreakUI.close();paused=false;owed=0;last=performance.now();canvas.focus({preventScroll:true});sync();
};
playerBreakUI.addEventListener('cancel',e=>e.preventDefault());
function frame(now){
 if(last&&m.mode==='running'&&!paused){
  owed+=Math.min(.1,(now-last)/1000)*Number(by('speed').value);
  let i=0;while(owed>=1/45&&i++<10&&!m.done){
   S.next(m,1/45);owed-=1/45;
   if(m.roadParley?.status==='offered'){showRoadParley();break;}
   if(m.playerBreak?.pending){showPlayerBreak();break;}
   const incoming=Fallback?.observe(m.report,m,line=>B.say(m.s,line));
   if(incoming){displayFallback(incoming);break;}
  }
 }else owed=0;
 last=now;if(now-dirty>125){sync();dirty=now;}paint(now);requestAnimationFrame(frame);
}
setup();
requestAnimationFrame(frame);
})();
