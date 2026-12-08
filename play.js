(()=>{
'use strict';
const CFG=window.StoneConfig,B=window.StoneBattle,C=window.StoneCraft,A=window.StoneArt,O=window.StoneOrders,M=window.StoneMap,F=window.StoneForm, $=s=>document.querySelector(s);
const Fog=window.StoneConcealment,X=M.castleX;
const scenario=window.STONE_SCENARIO==='defense'?'defense':'assault',defending=scenario==='defense';
document.body.classList.toggle('defending',defending);
$(defending?'#scenarioDefense':'#scenarioAssault').setAttribute('aria-current','page');
$('#editionName').textContent='Break the Line · '+(defending?'Hold Stonegate':'Assault Stonegate');
document.title=(defending?'Hold Stonegate':'Assault Stonegate')+' | Break the Line';
$('#start').textContent=defending?'Begin defense':'Begin assault';
$('#playerRole').textContent=defending?'YOU: RED GARRISON':'YOU: BLUE ASSAULT';
$('#objectiveTitle').textContent=defending?'Hold the castle':'Take the castle';
if(defending){for(const key of ['siege','layers'])$('[data-panel="'+key+'"]').hidden=true;
 for(const b of document.querySelectorAll('[data-order]'))b.hidden=true;
 $('#field').setAttribute('aria-label','Stonegate map. You lead the red garrison. Select friendly squads or open Defense to issue site orders.');
}
const canvas=$('#field'), ctx=canvas.getContext('2d'), budget=O.BUDGET;
// The canvas fills the screen and is drawn at its pixel density so zoomed figures stay sharp.
const {x0:OX,x1:EX,y0:OY,y1:EY}=M.bounds,W=EX-OX,H=EY-OY;
let density=1,vw=W,vh=H;
const view=window.StoneCamera.create(W,H,{x:OX,y:OY,max:M.scaleArt.detailZoom,focus:M.scaleArt.focusZoom}),
 MINI={w:176,h:176*H/W,x:0,y:0,worldX:OX,worldY:OY,worldW:W,worldH:H};
let figures, pan=null, hover=null, flags=[], drag=null, swallow=false;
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
let layerSlots=layerDefaults(), layerAngle=0, layerMessage='', mountedLayer=null, orderFeedback=null;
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
let queueShut=window.innerWidth<760, queueFormation=false, formFeedback='';
const formationIds=['line','guard','column','pike','wedge','square','loose','testudo'];
const roleNotes={guard:'Swords and spears only',pike:'Spears only',wedge:'Cavalry only',square:'Spears only',testudo:'Swords and spears only'};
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
 const rivals=battleView().filter(v=>enemy(v)&&B.count(v));
 const el=$('#rivalForms');el.hidden=!rivals.length;
 const readout=rivals.map(v=>v.name+': '+formationName(v.formation)).join(' · ');
 if(el.dataset.readout!==readout){
  el.dataset.readout=readout;const label=document.createElement('strong');label.textContent='Rival formations · ';el.replaceChildren(label,readout);
 }
}
const words={ram:'Break the outer gate',ladder:'Narrow crossing · can be repelled',tower:'Fast crossing · longer approach'};
const attackModes=window.StoneAttackModes, optionsFor=role=>attackModes?.forRole(role)||[];
let attackMenuKey='',attackSelectionKey='',attackFeedback='';
const profileOf=q=>{
 const profiles=optionsFor(q?.role);
 return profiles.find(p=>p.id===q?.attackProfile);
};
function setAttackProfile(role,id){
 const squads=picked().filter(q=>q.role===role&&!q.rout);
 const mode=optionsFor(role).find(p=>p.id===id);
 if(!squads.length||!mode)return;
 const count=squads.filter(q=>order('attackprofile',{squad:q.id,id})).length;
 attackFeedback=count?mode.name+' selected for '+count+' '+(count===1?'squad.':'squads.'):'That attack profile is unavailable.';
 feedbackOrder(attackFeedback,!count);
}
function syncAttackProfiles(squads){
 const roles=[...new Set(squads.map(q=>q.role))], cabinet=$('#attackProfileOptions');
 const key=roles.join('|'),selectionKey=squads.map(q=>q.id).join('|');
 if(attackSelectionKey!==selectionKey){attackSelectionKey=selectionKey;attackFeedback='';}
 if(attackMenuKey!==key||(!cabinet.children.length&&roles.length)){
  attackMenuKey=key;
  cabinet.replaceChildren(...roles.map(role=>{
   const fs=document.createElement('fieldset'),legend=document.createElement('legend');
   fs.dataset.attackRole=role;legend.textContent=names[role];const tip=document.createElement('p');tip.className='muted troop-tradeoff';tip.textContent=window.StoneTerrain.tips[role];fs.append(legend,tip);
   for(const mode of optionsFor(role)){
    const b=document.createElement('button'),n=document.createElement('strong'),d=document.createElement('small');
    b.type='button';b.dataset.attackProfile=mode.id;b.dataset.role=role;
    b.setAttribute('aria-pressed','false');b.setAttribute('aria-label',mode.name);n.textContent=mode.name;d.textContent=mode.description;
    b.append(n,d);b.onclick=()=>setAttackProfile(role,mode.id);fs.append(b);
   }
   return fs;
  }));
 }
 const active=squads.map(q=>profileOf(q)?.name||'Normal attack'),distinct=[...new Set(active)];
 const current=!squads.length?'Select a friendly squad to see its attack profiles.':!distinct.length?'Attack profiles are not available.':distinct.length===1?'Selected profile: '+distinct[0]:'Selected profiles: '+distinct.join(' · ');
 const label=$('#attackProfileCurrent');if(label.textContent!==current)label.textContent=current;
 for(const b of cabinet.querySelectorAll('[data-attack-profile]')){
  const team=squads.filter(q=>q.role===b.dataset.role),matches=team.filter(q=>profileOf(q)?.id===b.dataset.attackProfile).length;
  b.disabled=s.mode==='ended'||team.every(q=>q.rout);
  b.setAttribute('aria-pressed',String(matches>0&&matches===team.length));
  b.dataset.partial=String(matches>0&&matches<team.length);
 }
 const info=$('#attackProfileStatus');if(info.textContent!==attackFeedback)info.textContent=attackFeedback;
}
const names={swords:'Infantry',spears:'Spears',archers:'Archers',cavalry:'Cavalry'}, special={swords:'Steel wall',spears:'Brace',archers:'Volley',cavalry:'Charge'};
function reset(){session=O.create({scenario});s=session.state;cine=window.StoneCinema.create();cine.observe(s);defenseDispatch='';defenseKey=null;withdrawalDraft=null;orderFeedback=null;attackFeedback='';figures=window.StoneSoldiers.create();view.overview();group=[s.squads.find(a=>a.team===playerTeam())?.id].filter(Boolean);groups={};queueFormation=false;formFeedback='';armed=null;nodeDrag=null;faded=[];seen=new Map();note=null;drag=null;paused=false;speed=baseSpeed;layerSlots=layerDefaults();layerAngle=0;layerMessage='';mountedLayer=null;$('#cards').replaceChildren();openPanel(defending?'defense':'siege');sync();}
// Fits the canvas to the window and keeps the field clear of the bars.
function layout(){
 vw=window.innerWidth;vh=window.innerHeight;density=Math.min(2,window.devicePixelRatio||1);
 const top=$('.top').offsetHeight,bottom=$('.hud').offsetHeight,root=document.documentElement.style;
 root.setProperty('--top',top+'px');root.setProperty('--bottom',bottom+'px');
 if(canvas.width!==Math.round(vw*density)||canvas.height!==Math.round(vh*density)){canvas.width=Math.round(vw*density);canvas.height=Math.round(vh*density);}
 view.fit(vw,vh,{top,bottom});
 MINI.x=12;MINI.y=vh-bottom-MINI.h-44;
}
// One panel at a time, opened from the bar at the bottom.
function openPanel(name){
 if(name!=='defense'){if(armed==='withdrawalRally')armed=null;withdrawalDraft=null;}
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
const visible=t=>Fog.squadVisible(s,playerTeam(),t);
const battleView=()=>s.squads.filter(visible).map(t=>Fog.project(s,playerTeam(),t));
// The selected squads that still stand. The first leads: the command bar describes it.
const picked=()=>group.map(id=>s.squads.find(v=>v.id===id)).filter(v=>v&&B.count(v));
function q(){return picked()[0]||s.squads.find(v=>v.id===group[0]);}
function cost(){return O.cost(s);}
// Every change to the battle goes through here, so it is recorded for replay.
function order(type,detail){return O.issue(session,{type,...detail});}
const each=(type,detail)=>picked().map(a=>order(type,{squad:a.id,...detail}));
function feedbackOrder(message,refused=false){
 orderFeedback={message,refused,until:performance.now()+6000};sync();
}
function reportOrder(label,attempted,results){
 if(!attempted.length){feedbackOrder('Select a friendly squad first.',true);return;}
 const ok=results.filter(Boolean).length;
 if(ok){feedbackOrder(label+(attempted.length>1?' · '+ok+'/'+attempted.length+' squads':'.')+(paused?' Waiting for resume.':''),ok<attempted.length);return;}
 const reasons=attempted.every(q=>q.rout)?'These squads are routing.':attempted.every(q=>q.travel)?'These squads are already crossing.':'Check the chosen squad, route and target.';
 feedbackOrder('Order refused. '+reasons,true);
}
function clear(id){
 const selected=picked(), target=s.squads.find(v=>v.id===id&&enemy(v)&&visible(v));
 if(!selected.length){feedbackOrder('Select a friendly squad first.',true);return;}
 if(s.mode!=='battle'){feedbackOrder('Begin the battle or use Plan first to issue target orders.',true);return;}
 if(defending&&!target){feedbackOrder('Use the Defense panel to direct the garrison at this site.',true);return;}
 const c=s.craft.find(m=>m.id===id),name=target?.name||c?.name||readable(id);
 // An engine takes one crew, so a group stops at the first squad able to man it.
 if(c&&!C.routeReady(c)&&!(id==='ram'&&s.gates.outer===0)){
  const accepted=selected.find(q=>order('command',{squad:q.id,target:id}));
  feedbackOrder(accepted?accepted.name+': crew '+name+(paused?' · waiting for resume.':'.'):'Crew order refused. Select available swords or spears.',!accepted);
 }else{
  const results=each('command',{target:id});
  if(c&&results.every(v=>!v)&&selected.every(q=>q.role==='cavalry')){
   feedbackOrder('Mounted troops use the gates, not ladders or towers.',true);return;
  }
  reportOrder((target?'Attack ':c?'Cross at ':'Order accepted: ')+name,selected,results);
 }
}
// A right-drag: from a selected squad it turns where it stands, from open ground it moves there
// and ends facing the way you dragged.
function dragFacing(from,to,queued){
 const angle=Math.atan2(to.y-from.y,to.x-from.x),turning=picked().some(a=>Math.hypot(a.x-from.x,a.y-from.y)<30);
 if(!turning){moveTo(from.x,from.y,queued?'queue':'move',angle);return;}
 const us=picked(),results=s.mode==='battle'?each('face',{angle}):us.map(a=>order('move',{squad:a.id,x:a.x,y:a.y,face:angle}));
 reportOrder('Facing set',us,results);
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
 const ds=destinations(x,y);
 const results=ds.map(d=>order(type,{squad:d.a.id,x:d.x,y:d.y,...together(),...(face===undefined?{}:{face})}));
 if(type==='move'&&s.mode==='deploy'&&ds.length&&!results.some(Boolean)){
  feedbackOrder(defending?'Deploy inside the castle. Mounted units cannot start on the walls.':'Deploy in the marked west field, outside the castle.',true);return;
 }
 reportOrder(type==='queue'?'March queued':s.mode==='deploy'?'Deployment set':'March ordered',ds.map(d=>d.a),results);
}
// The click that completes an attack-move or a guard order.
function aimed(mode,x,y,friend,append){
 const ds=destinations(x,y), team=ally(friend)&&mode==='guard'?picked().filter(a=>a!==friend):ds.map(d=>d.a);
 let results;
 if(mode==='attackmove')results=ds.map(d=>order('attackmove',{squad:d.a.id,x:d.x,y:d.y,append,...together()}));
 else if(ally(friend)){
  if(!team.length){feedbackOrder('Click a different friendly squad to guard it.',true);return;}
  results=team.map(a=>order('guard',{squad:a.id,friend:friend.id,append}));
 }else results=ds.map(d=>order('guard',{squad:d.a.id,x:d.x,y:d.y,append}));
 reportOrder(mode==='attackmove'?(append?'Advance queued':'Advance ordered'):(append?'Guard queued':'Guard ordered'),team,results);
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
function toggle(id){if(s.mode!=='deploy'){clear(id);return;}order('engine',{id});sync();}
function shuffle(){order('start');openPanel(null);sync();}
function pause(){if(s.mode==='battle'){paused=!paused;sync();}}
function choose(id,add=false){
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
  item.firstChild.textContent=B.describe(s,o)+(index===0&&a.blocked?' · blocked':'');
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
  if(armed==='withdrawalRally')look='crosshair';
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
 el.textContent='Integrity '+Math.round(val*100)+'%'+(a?.brokenFormation?' · BROKEN FORMATION':'');
 el.classList.toggle('broken',!!a?.brokenFormation);
 const clash=a&&B.count(a)?B.clash?.(s,a):null;
 $('#clashDetails').hidden=!clash;
 if(clash){
  const foe=s.squads.find(v=>v.id===clash.opponent),edge=Math.max(0,Math.min(1,clash.advantage??.5));
  const call=edge>=.59?'Your edge':edge<=.41?'Rival edge':'Even';
  $('#clashTitle').textContent=(foe?.name||'Enemy')+' · '+call;
  const stage={probing:'First contact',committing:'Pressure building',engaged:'Engaged'}[clash.phase]||'Engaged';
  $('#clashPressure').textContent=stage+' · '+Math.round((clash.pressure??0)*100)+'%';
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
 will.setAttribute('aria-pressed',all?'true':some?'mixed':'false');
 will.textContent=all?'At Will ✓':waiting?'At Will · Held':'At Will';
 will.title=all?'Turn initiative off':waiting?'Resume local initiative':'Allow local initiative; squads return to their assigned post';
 $('#reinforce').disabled=s.mode!=='battle'||!n||!mine().some(v=>!group.includes(v.id)&&B.count(v));
 $('#reinforce').setAttribute('aria-pressed',String(armed==='reinforce'));
 const msg=note&&note.until>performance.now()&&note.support?note.text:armed==='reinforce'?'Click another friendly squad to guard it.':'';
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
let frontLinesOn=true,frontReport=null,frontDraw={sectors:[],alert:null};
const FLine=window.StoneFrontLine;
let defenseKey='',defenseDispatch='',withdrawalDraft=null;
const defensePct=v=>Number.isFinite(v)?Math.round(Math.max(0,Math.min(1,v))*100)+'%':'—';
const readable=v=>typeof v==='string'?v.replace(/[-_]/g,' ').replace(/^./,a=>a.toUpperCase()):'';
const defenseReport=()=>frontReport??B.defenseView?.(s);
function refreshFrontLine(){
 frontReport=B.defenseView?.(s);
 const concealed=id=>id==='keep'?coveredKeep():id==='gate'&&coveredCourt();
 frontDraw=FLine.read(frontReport);
 const unknown={name:'Unseen',color:'#a59b86',dash:[],rank:0};
 frontDraw={sectors:frontDraw.sectors.map(v=>concealed(v.id)?{id:v.id,name:v.name,short:v.short,status:'unseen',label:'Unseen',style:unknown,underFire:false,edge:[],pin:[]}:v),alert:frontDraw.alert&&!concealed(frontDraw.alert.id)?frontDraw.alert:null};
 const watch=$('#frontLineWatch'),toggle=$('#frontLineToggle'),el=$('#frontLineSectors');
 watch.hidden=!frontLinesOn||s.mode==='ended';
 toggle.setAttribute('aria-pressed',String(frontLinesOn));toggle.textContent=frontLinesOn?'Lines: on':'Lines: off';
 if(watch.hidden){$('#frontLineLive').textContent='';return;}
 if(el.children.length!==frontDraw.sectors.length)el.replaceChildren(...frontDraw.sectors.map(site=>{
  const n=document.createElement('span');n.dataset.frontlineSite=site.id;return n;
 }));
 for(const [i,site] of frontDraw.sectors.entries()){
  const child=el.children[i],label=site.short+' · '+(site.underFire?'Arrow fire':site.label);
  child.dataset.status=site.status;child.dataset.underFire=String(site.underFire);
  child.style.setProperty('--sector',site.underFire?FLine.styles.fire.color:site.style.color);
  if(child.textContent!==label)child.textContent=label;
  child.title=site.name+' · '+site.label+(site.underFire?' · Arrow fire':'');
 }
 const alert=frontDraw.alert,box=$('#frontLineAlert'),live=$('#frontLineLive'),detail=$('#frontLineDetail');
 box.hidden=!alert;box.dataset.tone=alert?.tone||'';
 if(live.textContent!==(alert?.text||''))live.textContent=alert?.text||'';
 const suffix=alert?.detail?' · '+alert.detail:'';
 if(detail.textContent!==suffix)detail.textContent=suffix;
}
const withdrawnNames={ 'lead-withdrawing':'Lead withdrawing','cover-withdrawing':'Cover pulling back',complete:'Rallied',canceled:'Interrupted',cancelled:'Interrupted',failed:'Interrupted' };
const squadName=id=>typeof id==='object'?id?.name||'Unknown squad':s.squads.find(q=>q.id===id)?.name||id||'Unknown squad';
const getWithdrawal=site=>B.withdrawalOptions?.(s,site)||{};
function startWithdrawal(site){
 const info=getWithdrawal(site.id), choices=info.candidates||[];
 withdrawalDraft={site:site.id,siteName:site.name,lead:info.lead,cover:choices.find(q=>q.id==='redbow'||q.name==='Court Bows')?.id||choices[0]?.id||'',feedback:''};
 armed=null;sync();$('#withdrawalCover').focus({preventScroll:true});
}
function cancelWithdrawal(message='Cover Withdrawal cancelled.'){
 if(armed==='withdrawalRally')armed=null;
 withdrawalDraft=null;defenseDispatch=message;sync();
}
function commitWithdrawal(rally){
 if(!withdrawalDraft)return;
 const {site,cover}=withdrawalDraft, info=getWithdrawal(site);
 if(!rally||!Number.isFinite(rally.x)||!Number.isFinite(rally.y)||!info.lead||!info.candidates?.some(q=>q.id===cover)){
  withdrawalDraft.feedback=info.reason||'Choose an available cover squad and a safe rally point.';sync();return;
 }
 if(order('coverwithdrawal',{lead:info.lead,cover,rally:{x:rally.x,y:rally.y}})){
  if(armed==='withdrawalRally')armed=null;
  withdrawalDraft=null;defenseDispatch=squadName(info.lead)+' withdrawing under cover from '+squadName(cover)+(paused?' · waiting for resume.':'.');frontReport=null;sync();return;
 }
 withdrawalDraft.feedback='Rally point refused. Pick clear ground behind the line with an open route from both squads, or use the recommended rally.';
 sync();
}
function syncWithdrawal(){
 const picker=$('#withdrawalPicker'), draft=withdrawalDraft;
 picker.hidden=!defending||!draft;
 if(!picker.hidden){
  const info=getWithdrawal(draft.site),choices=info.candidates||[],select=$('#withdrawalCover'),signature=JSON.stringify(choices);
  draft.rally=info.rally;
  if(select.dataset.choices!==signature){select.dataset.choices=signature;select.replaceChildren(...choices.map(q=>new Option(q.name,q.id)));if(!choices.length)select.replaceChildren(new Option('No available cover',''));}
  if(!choices.some(q=>q.id===draft.cover))draft.cover=choices.find(q=>q.id==='redbow')?.id||choices[0]?.id||'';
  select.value=draft.cover;select.disabled=!choices.length;
  $('#withdrawalTitle').textContent='Cover Withdrawal · '+draft.siteName;
  $('#withdrawalSummary').textContent=info.lead?squadName(info.lead)+' withdraws first. Choose who covers them.':(info.reason||'No available lead at this post.');
  const unable=!info.lead||!draft.cover||s.mode!=='battle';
  $('#withdrawalRecommended').disabled=unable||!info.rally;$('#withdrawalMap').disabled=unable;
  $('#withdrawalMap').setAttribute('aria-pressed',String(armed==='withdrawalRally'));
  const text=draft.feedback||(armed==='withdrawalRally'?'Click safe ground behind the line to set rally. Esc cancels map targeting.':info.reason||'');
  if($('#withdrawalFeedback').textContent!==text)$('#withdrawalFeedback').textContent=text;
 }
 const plans=(B.withdrawalView?.(s)||[]).filter(p=>defending||p.visible!==false&&!p.hidden);
 const el=$('#withdrawalPlans');el.hidden=!plans.length;
 const key=JSON.stringify(plans.map(p=>[p.id,p.phase,p.lead,p.cover,p.reason]));
 if(el.dataset.plans!==key){
  el.dataset.plans=key;const title=document.createElement('h3');title.textContent=defending?'Cover Withdrawal progress':'Observed rival withdrawals';
  el.replaceChildren(title,...plans.map((p,i)=>{
   const n=document.createElement('div'),tag=document.createElement('strong');n.dataset.withdrawalPlan=p.id??i;n.dataset.phase=p.phase;
   tag.textContent=withdrawnNames[p.phase]||readable(p.phase)||'Ordered';
   n.append(tag,' · Lead: '+squadName(p.lead)+' · Cover: '+squadName(p.cover)+(defending&&p.reason?' · '+readable(p.reason):''));return n;
  }));
 }
}
$('#withdrawalCover').onchange=e=>{if(withdrawalDraft){withdrawalDraft.cover=e.currentTarget.value;withdrawalDraft.feedback='';sync();}};
$('#withdrawalRecommended').onclick=()=>{if(withdrawalDraft)commitWithdrawal(getWithdrawal(withdrawalDraft.site).rally);};
$('#withdrawalMap').onclick=()=>{if(withdrawalDraft){armed=armed==='withdrawalRally'?null:'withdrawalRally';withdrawalDraft.feedback='';sync();}};
$('#withdrawalCancel').onclick=()=>cancelWithdrawal();
function defenseUnavailable(action,site){
 if(s.mode!=='battle')return 'Start defense or choose Plan first.';
 if(action==='coverwithdrawal'){const info=getWithdrawal(site.id);return info.lead&&info.candidates?.length?'':info.reason||'No eligible lead and cover squads at this post.';}
 if(action==='fallback'&&site.id==='keep')return 'The keep is the last line. Hold here or Rally.';
 if(action==='reinforce'){
  if(site.state==='lost')return 'This site has fallen. Defend the next line.';
  if(Array.isArray(site.reserveEligible)&&!site.reserveEligible.length||site.reserveEligible===false)return 'Reserve unavailable: already assigned, crossing, or routed.';
 }else if(!site.holder)return 'No squad in position to hold or fall back.';
 return '';
}
function dispatchDefense(action,site){
 const blocked=defenseUnavailable(action,site);if(blocked){defenseDispatch=blocked;sync();return;}
 if(action==='coverwithdrawal'){startWithdrawal(site);return;}
 const selected=action==='reinforce'&&picked().find(q=>Array.isArray(site.reserveEligible)?site.reserveEligible.some(v=>(v?.id??v)===q.id):false);
 const ok=order('defense',{action,site:site.id,...(selected?{squad:selected.id}:{})});
 frontReport=null;
 const happened=typeof ok==='object'?ok.ok:ok;
 defenseDispatch=ok?.message||(happened?(action==='reinforce'?'Reserve sent to ':action==='fallback'?'Fallback ordered at ':'Hold ordered at ')+site.name+'.':'Order unavailable at '+site.name+'.');
 sync();
}
function syncDefense(){
 const report=defenseReport(), sites=report?.sites||[], a=q();
 $('#defensePhase').textContent=(report?.phaseLabel||readable(report?.phase)||(defending?'Garrison muster':'Garrison watch'))+(report?.attackPhase?' · '+report.attackPhase:'');
 const remaining=report?.clock;
 $('#defenseClock').textContent=Number.isFinite(remaining)?clock(Math.max(0,Math.ceil(remaining)))+' to relief':typeof remaining==='string'?remaining:defending?'':'No time limit';
 $('#defenseBrief').textContent=defending?'Watch South Wall first. Rising pressure means attackers are building up; falling cohesion means the holder is weakening.':'Watch the defenders’ pressure and cohesion as you push into Stonegate.';
 const selected=sites.find(site=>(site.holder?.id??site.holder)===a?.id);
 const fallback=selected?(a.name+' holds '+selected.name+' · pressure '+defensePct(selected.pressure)+'.'):(defending?'Fall Back and Hold Here use the listed holder. Reinforce sends the available reserve.':'Garrison sites are shown for this assault.');
 $('#defenseDispatch').textContent=defenseDispatch||fallback;
 syncWithdrawal();
 const root=$('#defenseSites'),key=sites.map(site=>site.id).join('|');
 if(defenseKey!==key){
  defenseKey=key;root.replaceChildren(...sites.map(site=>{
   const wrap=document.createElement('article');wrap.className='defense-site';wrap.dataset.defenseSite=site.id;
   const header=document.createElement('header'),title=document.createElement('strong'),status=document.createElement('span'),readings=document.createElement('div'),travel=document.createElement('div');
   title.className='site-name';status.className='site-state';readings.className='readings';
   travel.className='site-assignment';header.append(title,status);wrap.append(header,readings,travel);
   if(defending){
    const actions=document.createElement('div');actions.className='orders';
    for(const [action,label] of [['reinforce','Reinforce'],['fallback','Fall back'],['hold','Hold here'],['coverwithdrawal','Cover Withdrawal']]){
     const b=document.createElement('button');b.type='button';b.dataset.defenseAction=action;b.textContent=label;
     b.onclick=()=>{const liveSite=defenseReport()?.sites.find(v=>v.id===site.id);if(liveSite)dispatchDefense(action,liveSite);};
     actions.append(b);
    }
    const reason=document.createElement('div');reason.className='site-reason';wrap.append(actions,reason);
   }
   return wrap;
  }));
 }
 for(let i=0;i<sites.length;i++){
  const {name,pressure,cohesion,state,holder,reserveEligible}=sites[i],wrap=root.children[i];
  const soldier=s.squads.find(v=>v.id===(holder?.id??holder));
  wrap.querySelector('.site-name').textContent=name;
  wrap.querySelector('.site-state').textContent=(!soldier&&state==='steady'?'Unstaffed':readable(state)||'Watching')+(sites[i].underFire?' · Arrow fire':'');
  wrap.querySelector('.readings').textContent='Pressure '+defensePct(pressure)+' · Cohesion '+defensePct(cohesion)+(soldier?' · '+soldier.name:' · No holder');
  const assignments=(sites[i].assignments||[]).filter(o=>o.action!=='hold');
  const transit=wrap.querySelector('.site-assignment');
  transit.textContent=assignments.map(o=>o.name+' · '+(o.action==='fallback'?(o.reached?'Reached fallback line':'Falling back'):(o.reached?'Reserve arrived':'Reserve en route'))).join(' / ');
  transit.hidden=!transit.textContent;
  for(const b of wrap.querySelectorAll('[data-defense-action]')){
   b.setAttribute('aria-label',b.textContent+' at '+name);
   const unavailable=defenseUnavailable(b.dataset.defenseAction,sites[i]);
   b.disabled=!!unavailable;b.title=unavailable;
  }
  const reason=wrap.querySelector('.site-reason');
  if(reason)reason.textContent=[...new Set([...wrap.querySelectorAll('[data-defense-action]')].map(b=>b.title).filter(Boolean))].join(' ');
 }
}
function drawFrontLine(){
 if(!frontLinesOn||s.mode==='ended')return;
 const px=1/Math.max(.25,view.scale);
 for(const site of frontDraw.sectors){
  if(site.status==='unseen')continue;
  const [a,b]=site.edge,style=site.underFire?FLine.styles.fire:site.style;
  const stroke=(color,size,dash=[])=>{
   ctx.strokeStyle=color;ctx.lineWidth=px*size;ctx.setLineDash(dash.map(x=>x*px));ctx.beginPath();
   ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();
  };
  ctx.save();ctx.lineCap='round';
  stroke('#151a19e8',style.rank>=5?7:5);
  stroke(style.color,style.rank>=5?3.5:2.25,style.dash);
  ctx.restore();
  if(site.underFire||site.status==='breaking'||site.status==='retreat')
   badge(...site.pin,site.short.toUpperCase()+' · '+(site.underFire?'ARROW FIRE':site.label.toUpperCase()),site.underFire||site.status==='breaking'?'red':'blue');
 }
}
function sync(){
 if(!s)return;
 if(s.mode==='deploy')B.scanCover(s);
 refreshFrontLine();
 const phase=s.mode==='deploy'?(defending?'Defense preparation · open Defense to direct your posts':'Deployment · pick your engines and staging positions'):s.won?(defending?'Victory · Stonegate holds':'Victory · Stonegate is yours'):s.failed?(defending?'Defeat · Stonegate fell':'Defeat · the Ridge Watch has broken'):(defending?'Defense':'Assault')+(paused?' paused · ':' in progress · ')+clock(s.time);
 $('#phase').textContent=phase;$('#start').hidden=s.mode!=='deploy';$('#planFirst').hidden=s.mode!=='deploy';$('#planFirst').disabled=!defending&&O.cost(s)===0;$('#start').disabled=!defending&&cost()===0;
 $('#pause').disabled=s.mode!=='battle';$('#pause').textContent=paused?'Resume':'Pause';$('#pause').setAttribute('aria-pressed',String(paused));
 $('#speed').textContent=CFG.time.speeds[speed]+'× speed';
 if($('#speedSelect').value!==String(CFG.time.speeds[speed]))$('#speedSelect').value=String(CFG.time.speeds[speed]);
 syncLayers();
 const a=q(),several=picked().length,state=a?(B.count(a)?B.label(s,a):'Destroyed'):'';
 const orderState=$('#orderState'), current=a?.orders?.[0];
 const courseNote=a?.role==='cavalry'?B.course(s,a):null;
 const widthBlocked=courseNote?.blocked&&courseNote?.alternate;
 const stateNote=widthBlocked?'Blocked · '+courseNote.reason:a?.blocked?'Blocked · '+(a.why||'No open route to this target'):a?.rout?'Routing · orders cannot execute':current&&current.status!=='done'?(paused?'Waiting for resume · ':s.mode==='deploy'?'Planned · ':'Current order · ')+B.describe(s,current)+(a.orders.length>1?' · '+(a.orders.length-1)+' queued':''):'';
 orderState.hidden=!stateNote;orderState.dataset.blocked=String(!!widthBlocked||!!a?.blocked||!!a?.rout);orderState.textContent=stateNote;
 const feedback=$('#orderFeedback'),recent=orderFeedback&&orderFeedback.until>performance.now();
 feedback.hidden=!recent;feedback.dataset.refused=String(!!orderFeedback?.refused);
 const message=recent?orderFeedback.message:'';
 if(feedback.textContent!==message)feedback.textContent=message;
 $('#selection').textContent=a?(several>1?several+' squads · ':'')+a.name+' · '+state:'Select a friendly squad';
 $('#squadmeta').textContent=a?names[a.role]+' · '+B.count(a)+'/'+a.n+' · morale '+Math.round(a.morale)+' · '+formationName(a.formation)+(a.reformUntil>s.time?' · forming':'')+(a.layerTag?' · '+(layerNames[a.layerTag]||'Reserve committed'):'')+' · Attack: '+(profileOf(a)?.name||'Normal')+(a.will?' · '+a.will.activity:'')+(several>1&&picked().some(v=>v.formation!==a.formation)?' (mixed formations)':'')+(several>1?' · '+(independent?'independent pace':'group pace'):''):'';
 $('#mapnote').textContent=armed==='attackmove'?'Attack-move: click where to advance. Esc cancels.':armed==='guard'?'Guard: click a friendly squad or a spot. Esc cancels.':armed==='reinforce'?'Reinforce: click a different friendly squad to guard it. Esc cancels.':armed==='withdrawalRally'?'Choose a rally point on clear ground behind the line. Esc cancels.':armed==='layerPlace'?'Place the battle line on open ground. Esc cancels.':armed==='layerRelease'?'Click a front squad to release the reserve. Esc cancels.':note&&note.until>performance.now()?note.text:s.mode==='deploy'?(defending?'Open Defense to review your posts; Plan first starts paused.':'Click in the west field to deploy your selected squad.'):s.won?'Victory · reload or choose Restart to try another plan.':paused?'Paused. Plan your orders; they start when you resume.':a?a.name+' · '+state:'Select a friendly squad, then click its destination.';
 $('#budget').textContent=s.mode==='deploy'?(budget-cost())+' / '+budget+' points left. Click an engine to add or remove it.':'Select a squad, then click an engine to crew or cross.';
 for(const c of s.craft){const el=$('#craft-'+c.id);if(!el)continue;
  el.setAttribute('aria-pressed',String(c.enabled));el.hidden=s.mode!=='deploy'&&!c.enabled;
  el.disabled=s.mode==='ended';el.querySelector('strong').textContent=c.name;el.querySelector('small').textContent=s.mode==='deploy'?words[c.id]:C.statusLabel(c);
  el.querySelector('b').textContent=s.mode==='deploy'?c.cost+' pts':Math.max(0,Math.round(c.hp/c.maxHp*100))+'%';
 }
 for(const troop of mine()){const el=$('#card-'+troop.id)||addCard(troop);
  el.setAttribute('aria-pressed',String(group.includes(troop.id)));el.disabled=!B.count(troop);
  el.querySelector('strong').textContent=troop.name;const meta=el.querySelectorAll('small');meta[0].textContent=names[troop.role]+' · '+B.count(troop)+'/'+troop.n+(troop.role==='archers'?' · '+troop.ammo+' arrows':'');
  meta[1].textContent=formationName(troop.formation)+(troop.reformUntil>s.time?' · forming':' · '+B.label(s,troop))+(troop.will&&!troop.will.quiet?' · At Will':'');el.querySelector('.health span').style.width=troop.morale+'%';
 }
 syncFormations(picked());
 syncAttackProfiles(picked());
 syncClash(a,several);
 for(const f of document.querySelectorAll('[data-order]'))f.disabled=s.mode!=='battle'||!a;
 $('#hold').disabled=s.mode!=='battle'||!several;
 for(const id of ['#halt','#wait','#attackmove','#guard','#retreat'])$(id).disabled=s.mode==='ended'||!several;
 $('#attackmove').setAttribute('aria-pressed',String(armed==='attackmove'));$('#guard').setAttribute('aria-pressed',String(armed==='guard'));
 syncQueue();setCursor();
 $('#special').disabled=s.mode!=='battle'||!picked().some(v=>v.actionUntil<=s.time);
 $('#zoomMeter').textContent=Math.round(view.z*100)+'%';
 $('#special span').textContent=a?special[a.role]+(a.actionUntil>s.time?' · '+Math.ceil(a.actionUntil-s.time)+'s':' · F'):'Ability · F';
 syncDefense();
 const t=playerTeam(),own=B.armyStrength(s,t),ownLabel=t==='blue'?'Blue':'Red',rivalLabel=t==='blue'?'Red':'Blue';
 const spotted=battleView().filter(enemy).reduce((a,q)=>a+B.count(q),0);
 const strength=$('#armyStrength'),read=ownLabel+': '+own.fighting+' fighting / '+own.alive+' alive · '+rivalLabel+': '+spotted+' spotted';
 if(strength.textContent!==read)strength.textContent=read;
 const opening=s.gates.outer<=0||s.craft.some(c=>C.routeReady(c));
 $('#goal1').classList.toggle('hot',!opening);$('#goal2').classList.toggle('hot',opening&&s.gatehouse<1);$('#goal3').classList.toggle('hot',s.gatehouse>=1||s.gates.inner<=0);
 $('#objective').textContent=s.won?(defending?'Relief arrived. Stonegate is secure.':'You held the keep. Stonegate is yours.'):s.failed?(defending?'The attackers took the keep or broke your garrison.':'Your force broke. Try a different deployment.'):'Outer gate '+Math.round(s.gates.outer)+' HP · Inner gate '+Math.round(s.gates.inner)+' HP · Gatehouse '+Math.floor(s.gatehouse*100)+'% · Keep '+Math.floor(s.keep*100)+'%';
 const log=s.log.map(v=>{const li=document.createElement('li'), t=document.createElement('time');t.textContent=clock(v.time);li.append(t,document.createTextNode(v.msg));return li;});
 if(log.length)$('#log').replaceChildren(...log);else $('#log').innerHTML='<li>Awaiting deployment.</li>';
}
const fill=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
function line(x,y,x2,y2,color,width=1){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();}
function circle(x,y,r,stroke,background,lw=1){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(background){ctx.fillStyle=background;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke();}}
// Draws at (x, y) on the map without letting the text grow with the zoom.
function pinScale(){return Math.min(view.scale,1.35)/view.scale;}
function pinned(x,y,paint){ctx.save();ctx.translate(x,y);const k=pinScale();ctx.scale(k,k);paint();ctx.restore();}
function badge(wx,wy,text,type='gold'){pinned(wx,wy,()=>plate(0,0,text,type));}
function plate(x,y,text,type){
 ctx.font='800 10px system-ui';ctx.textAlign='center';const w=ctx.measureText(text).width;
 ctx.beginPath();ctx.roundRect(x-w/2-6,y-11,w+12,16,4);ctx.fillStyle='#131c1cee';ctx.fill();ctx.strokeStyle=type==='blue'?'#75bee9':type==='red'?'#d8816b':'#bca475';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle=type==='blue'?'#c2e6ff':type==='red'?'#ffc3a7':'#ffe0ab';ctx.fillText(text,x,y);
}
const SIEGE=window.StoneSiegeArt;
function drawCraft(c){
 const {x,y}=c,pose=SIEGE.craftView(c,CFG.craft.ramEvery,reduceMotion.matches||!fxEnabled);
 SIEGE.craft(ctx,c,CFG.craft.ramEvery,reduceMotion.matches||!fxEnabled,Fog.has(s,playerTeam(),c.id));
 const name=c.id==='ram'?'RAM':c.id==='ladder'?'LADDERS':'TOWER';
 const status=s.mode==='deploy'?'':pose.ready?' · OPEN':c.status==='spent'?' · SPENT':pose.loss?' · '+pose.mode:c.status==='idle'?'':' · '+pose.mode;
 badge(x-(c.id==='ram'&&c.status==='ramming'?26:0),y+(c.id==='ram'?40:26),name+status,pose.loss?'red':pose.ready?'blue':'gold');
 if(s.mode==='battle'&&!pose.loss&&c.status!=='spent'){
  const p=c.status==='deploying'?c.progress:c.hp/c.maxHp;
  fill(x-16,y+12,32,3,'#192220');fill(x-16,y+12,32*Math.max(0,p),3,c.status==='deploying'?'#a6ded0':'#dbb57b');
 }
}
function gateCaption(id){
 const stage=SIEGE.gateStage(s.gates[id],M.gates[id]);
 return (id==='outer'?'WIDE GATE':'INNER GATE · FOOT ONLY')+' · '+({open:'OPEN',intact:'SHUT',scarred:'DAMAGED',splintered:'SPLINTERED'}[stage]);
}
function objective(x,y,title,p){
 circle(x,y,21,'#ecce8fa8','#201c1038',1.5);
 if(p>0){ctx.strokeStyle='#9de0aa';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,22,-Math.PI/2,-Math.PI/2+Math.PI*2*p);ctx.stroke();}
 badge(x,y+39,title);
}
function overviewInset(){
 const {x,y,w,h}=MINI,k=w/W;
 ctx.save();ctx.translate(x,y);
 fill(-3,-3,w+6,h+6,'#131b19ee');ctx.scale(k,k);ctx.translate(-OX,-OY);ctx.beginPath();ctx.rect(OX,OY,W,H);ctx.clip();A.draw(ctx,s);
 drawShroud(false);
 for(const t of battleView().filter(t=>B.count(t)))circle(t.x,t.y,group.includes(t.id)?20:14,null,t.team==='blue'?'#8fd0ff':'#ff9c86');
 ctx.strokeStyle='#ffe4a1';ctx.lineWidth=7;ctx.strokeRect(view.x,view.y,vw/view.scale,vh/view.scale);
 ctx.restore();
}
// Corner marks around the selected squad
function brackets(b){
 const x0=b.minX-9,x1=b.maxX+9,y0=b.minY-9,y1=b.maxY+9;
 ctx.fillStyle='#90d7ff1f';ctx.fillRect(x0,y0,x1-x0,y1-y0);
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
  ctx.rotate(Math.atan2(y-ay,x-ax));ctx.beginPath();ctx.moveTo(4,0);ctx.lineTo(-9,-7);ctx.lineTo(-5,0);ctx.lineTo(-9,7);ctx.closePath();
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
  const c=B.course(s,t),chosen=group.includes(t.id);if(!c)continue;
  const color=routeColor(c.type),end=c.points.at(-1),done=t.orders[0].status==='done';
  ctx.save();ctx.globalAlpha=chosen?1:.4;
  if(t.orders[0].type==='GUARD')circle(...end,CFG.orders.guardStay,'#8fe08a80',null,1.4*pinScale());
  if(c.points.length>1&&!done){
   trail(c.points,color,c.blocked?[3,6]:[9,5]);
   if(!c.queued.length)arrowhead(c.points.at(-2),end,color);
  }
  let from=end;
  for(const m of c.marks.filter(m=>m.index>0)){
   trail([from,m.point],WAITING,[4,5]);
   if(routeColor(m.type)===ROUTE.ATTACK)arrowhead(from,m.point,ROUTE.ATTACK);
   from=m.point;
  }
  if(chosen&&(c.queued.length||c.marks.some(m=>m.movable)))for(const m of c.marks)if(!(m.index===0&&done))waypoint(m.point,m.index+1,routeColor(m.type));
  if(chosen&&c.alternate){
   const [ax,ay,caption]=c.alternate;
   circle(ax,ay,16,'#f3d49c',null,1.5*pinScale());
   badge(ax,ay+24,caption);
  }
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
 for(const t of mine()){const c=B.course(s,t);if(c?.target)targets.set(c.target,targets.get(c.target)||group.includes(t.id));}
 for(const [target,lead] of targets){
  const viewTarget=Fog.project(s,playerTeam(),target);if(!B.count(viewTarget))continue;
  const b=K.shape(viewTarget),r=Math.max(b.maxX-b.minX,b.maxY-b.minY)/2+11;
  ctx.save();ctx.globalAlpha=lead?1:.55;
  for(const [stroke,width] of [['#16100c',4],['#ff7a5c',2]]){
   circle(b.x,b.y,r,stroke,null,width*pinScale());
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])line(b.x+dx*(r-5),b.y+dy*(r-5),b.x+dx*(r+6),b.y+dy*(r+6),stroke,width*pinScale());
  }
  ctx.restore();
 }
}
// One standard per squad, above its rear rank; names only where they help.
function drawClashMarker(){
 const a=picked()[0],m=a&&B.clash?.(s,a),b=m&&s.squads.find(v=>v.id===m.opponent);
 if(!b||!visible(b)||!B.count(b)||s.mode!=='battle')return;
 const edge=Math.max(0,Math.min(1,m.advantage??.5)),pct=Math.round((m.pressure??0)*100);
 const x=(a.x+b.x)/2,y=(a.y+b.y)/2+29;
 pinned(x,y,()=>{
  ctx.beginPath();ctx.roundRect(-44,-10,88,25,4);ctx.fillStyle='#141d20ed';ctx.fill();
  ctx.strokeStyle='#bdab827c';ctx.lineWidth=1;ctx.stroke();
  ctx.font='800 10px system-ui';ctx.textAlign='center';ctx.fillStyle='#eee1c2';ctx.fillText('CLASH · '+pct+'%',0,1);
  fill(-37,5,74*edge,4,defending?'#f19580':'#7fcbf2');fill(-37+74*edge,5,74*(1-edge),4,defending?'#7fcbf2':'#f19580');
  line(0,4,0,10,'#ede6d5aa',.7);
 });
}
function drawStandards(){
 flags=[];
 const own=mine();
 const spots=battleView().filter(v=>B.count(v)).map(t=>{const b=K.shape(t);return {t,x:b.x,y:b.minY-3};}).sort((a,b)=>a.y-b.y);
 for(const {t,x,y} of K.spread(spots,34*pinScale(),34*pinScale())){
  const chosen=group.includes(t.id),general=!!B.commandTitle(t);
  const flag=M.scaleArt.flag;
  pinned(x,y,()=>{
   ctx.save();ctx.scale(flag,flag);K.standard(ctx,t,{selected:chosen,number:own.indexOf(t)+1,general});ctx.restore();
   if(chosen||t.id===hover)plate(0,(general?-50:-39)*flag,t.name+' · '+formationName(t.formation),t.team);
   else if(enemy(t)&&(general||view.z>=1.55))plate(0,(general?-50:-39)*flag,(general?B.commandTitle(t).toUpperCase()+' · ':'')+(shortForms[t.formation]||formationName(t.formation)),t.team);
  });
  flags.push({id:t.id,x,y:y-23*pinScale()*flag,r:Math.max(9/view.scale,16*pinScale()*flag)});
 }
}
const CINE=window.StoneCinema,audioScene=CINE.sound(),reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
let cine=CINE.create(),fxEnabled=true,cineShown=null;
function presentBattle(){
 const ev=cine.observe(s);
 for(const e of ev)audioScene.play(e);
 const beat=cine.view(s.time),card=fxEnabled&&s.mode!=='ended'?beat.card:null;
 const panel=$('#battleBeat');
 panel.hidden=!card;
 if(card&&cineShown!==card){
  panel.dataset.tint=card.tint;
  $('#battleBeatTitle').textContent=card.label;
  $('#battleBeatText').textContent=card.description;
 }
 cineShown=card;
 return beat;
}
const coveredCourt=()=>Fog.sealed(s,playerTeam(),{x:X(620),y:370,z:0});
const coveredKeep=()=>Fog.sealed(s,playerTeam(),{x:X(922),y:336,z:0});
function drawShroud(labels=true){
 const court=coveredCourt(),keep=coveredKeep();
 if(!court&&!keep)return;
 const veil=(x,y,w,h,title,caption)=>{
  ctx.save();
  const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,'#253531');g.addColorStop(1,'#172523');
  fill(x,y,w,h,g);
  ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  for(let j=-h;j<w;j+=18)line(x+j,y,x+j+h,y+h,'#b6985b16',.9);
  ctx.strokeStyle='#ae966470';ctx.lineWidth=1.6;ctx.strokeRect(x+2,y+2,w-4,h-4);
  ctx.restore();
  if(labels){badge(x+w/2,y+h/2,title);if(view.scale>.82)badge(x+w/2,y+h/2+22,caption);}
 };
 if(court)veil(X(454),122,X(1000)-X(454),445,'COURTYARD UNSEEN','BREACH OR REACH THE COURTYARD');
 if(keep)veil(X(842),224,X(992)-X(842),224,'KEEP UNSEEN','OPEN THE INNER GATE');
}
function render(){
 const beat=presentBattle();
 const k=view.scale*density;
 ctx.setTransform(k,0,0,k,-view.x*k,-view.y*k);
 A.surround(ctx);A.draw(ctx,s);drawShroud();
 if(s.mode==='deploy'&&!defending){ctx.save();ctx.setLineDash([8,7]);line(M.deploy.maxX,M.deploy.line.y[0],M.deploy.maxX,M.deploy.line.y[1],'#ebc9989a',1.5);ctx.restore();badge(...M.deploy.label,'DEPLOYMENT FIELD');}
 const {gatehouse,keep}=M.objectives;
 if(!coveredCourt())objective(gatehouse.x,gatehouse.y,'GATEHOUSE',s.gatehouse);if(!coveredKeep())objective(keep.x,keep.y,'KEEP',s.keep);
 line(389,310,409,332,'#cbb78891',1);
 badge(375,306,gateCaption('outer'),s.gates.outer<=0?'blue':'gold');
 line(X(856),353,X(885),401,'#cbb78891',1);
 badge(X(914),410,gateCaption('inner'));
 if(view.scale>.73&&!coveredCourt()){
  badge(X(504),251,'NORTH STAIRS · FOOT');
  badge(X(507),519,'SOUTH STAIRS · FOOT');
 }
 const routes=s.craft.filter(c=>c.enabled&&C.routeReady(c)&&c.id!=='ram');
 for(const c of routes)circle(c.siteX,c.siteY,19,'#dfc18c9c',null,1.25);
 for(const c of s.craft.filter(c=>c.enabled))drawCraft(c);
 const far=view.scale<BLOCK_SCALE;
 const shownTroops=battleView();
 for(const h of Object.values(M.cover).filter(v=>v.kind==='house'))if(!Fog.sealed(s,playerTeam(),{...h,z:0}))A.coverArt(ctx,h,Fog.has(s,playerTeam(),h.id));
 for(const d of M.town.districts){
  const [x,y]=d.label;
  if(view.scale>.72&&!Fog.sealed(s,playerTeam(),{x,y,z:0}))badge(x,y,d.name);
 }
 figures.marchDust(ctx,shownTroops,s.time);
 for(const a of picked()){
  const post=a.will&&!a.will.quiet&&B.initiativePost(a);
  if(post&&s.mode==='battle'){
   ctx.save();ctx.setLineDash([3,4]);circle(post.x,post.y,Math.max(9,post.radius),'#cae9bca3',null,1.4);ctx.restore();
  }
  brackets(K.shape(a));frontArc(a);
 }
 if(s.mode!=='ended'){drawFaded();drawOrders();}
 const ranks=shownTroops.flatMap(q=>q.units.map(u=>({q,u}))).sort((a,b)=>(a.u.hp>0)-(b.u.hp>0)||a.u.z-b.u.z||a.u.y-b.u.y);
 // One scale at every zoom; detail comes from the camera rather than enlarging soldiers.
 const size=M.scaleArt.person;
 // Soldiers are watched even when drawn as blocks, so zooming in does not start from a frozen pose.
 const standing=(q,u)=>u.hp>0&&q.lastStand&&!q.lastStand.closed&&s.time<q.lastStand.expires&&window.StoneLastStand.veteran(q,u);
 const worked=s.craft.find(c=>c.id==='ram'&&c.crew&&c.status==='ramming');
 const crewBeat=worked&&fxEnabled&&!reduceMotion.matches?SIEGE.craftView(worked,CFG.craft.ramEvery).strike:0;
 for(const {q,u} of ranks)if(!far||u.hp<=0)figures.draw(ctx,q,u,s.time,size,q.id===worked?.crew?crewBeat:0);else figures.watch(u,s.time);
 if(far){
  for(const t of [...shownTroops].sort((a,b)=>a.z-b.z))K.block(ctx,t,s.time);
  for(const {q,u} of ranks)if(standing(q,u))figures.draw(ctx,q,u,s.time,size);
 }
 for(const ar of s.projectiles){
  if(ar.opp.team===playerTeam()&&Fog.sealed(s,playerTeam(),{x:ar.x,y:ar.y,z:ar.z}))continue;
  const t=ar.time/ar.life, x=ar.x+(ar.tx-ar.x)*t,y=ar.y+(ar.ty-ar.y)*t-Math.sin(t*Math.PI)*27;line(x-(ar.tx-ar.x)*.043,y-(ar.ty-ar.y)*.043,x,y,'#ffe3a4e8',1);
 }
 for(const h of Object.values(M.cover)){
  if(Fog.sealed(s,playerTeam(),{...h,z:0}))continue;
  const inside=Fog.has(s,playerTeam(),h.id);
  if(h.kind==='wood')A.coverArt(ctx,h,inside);
  if(view.scale>.65)badge(h.x,h.y+h.ry+15,h.kind==='wood'?h.name.toUpperCase()+' · COVER':h.name.toUpperCase()+' · GARRISON',inside?'blue':'gold');
 }
 if(s.mode==='battle'){
  for(const m of Fog.ghosts(s,playerTeam())){
   ctx.save();ctx.globalAlpha=Math.max(.23,.68-(s.time-m.at)*.035);ctx.setLineDash([2,3]);circle(m.x,m.y,9,'#d7c8a0',null,1.1);ctx.restore();
   if(view.scale>.92)badge(m.x,m.y-13,'LAST SEEN');
  }
  drawTargets();
 }
 drawFrontLine();
 if(defending&&withdrawalDraft){
  const r=withdrawalDraft.rally;
  if(r){ctx.save();ctx.setLineDash([3,5]);circle(r.x,r.y,15,'#f3dca1',null,1.3*pinScale());ctx.restore();badge(r.x,r.y+24,'RECOMMENDED RALLY');}
 }
 drawStandards();
 if(s.mode==='battle')for(const q of shownTroops){
  const d=q.lastStand,u=d&&q.units.find(v=>window.StoneLastStand.veteran(q,v)&&v.hp>0);
  if(u&&!d.closed&&s.time<d.expires&&s.time<d.poseUntil)
   badge(u.x,u.y-26,(d.pose==='start'?'Last Stand':d.pose).toUpperCase());
 }
 drawClashMarker();
 if(fxEnabled)CINE.draw(ctx,beat.effects,s.time,reduceMotion.matches);
 drawGhost();drawNodeDrag();drawLayerPreview();
 ctx.setTransform(density,0,0,density,0,0);
 if(aim?.to){const {from,to}=aim,a=Math.atan2(to.y-from.y,to.x-from.x);line(from.x,from.y,to.x,to.y,'#ffe4a1',2.4);arrowTip(to,a);}
 if(drag?.to){const {from,to}=drag;fill(from.x,from.y,to.x-from.x,to.y-from.y,'#90d7ff26');ctx.strokeStyle='#bfe6ff';ctx.lineWidth=1.2;ctx.strokeRect(from.x,from.y,to.x-from.x,to.y-from.y);}
 if(view.z>1)overviewInset();
 if(s.mode==='ended'){
  ctx.translate(vw/2-550,vh/2-330);
  fill(315,252,470,156,'#131b19ed');ctx.strokeStyle='#dab574';ctx.strokeRect(315.5,252.5,469,155);ctx.textAlign='center';ctx.fillStyle='#eeddb5';ctx.font='46px Georgia';ctx.fillText(s.won?(defending?'Stonegate holds':'Stonegate falls'):(defending?'Stonegate falls':'The line breaks'),550,329);ctx.font='16px system-ui';ctx.fillText(s.won?(defending?'Victory · the garrison held until relief':'Victory · the Ridge Watch holds the keep'):'Defeat · reorganize and try a different approach',550,362);
 }
}
// The squad at a map point: its standard first, then its ground.
function squadAt(x,y){
 const candidates=battleView().filter(t=>B.count(t)>0);
 const snap=Math.min(13,Math.max(6,6/view.scale));
 let nearest=null,distance=snap;
 for(const t of candidates)for(const u of t.units){
  if(u.hp<=0)continue;
  const d=Math.hypot(x-u.x,y-u.y);
  if(d<distance){nearest=t;distance=d;}
 }
 if(nearest)return nearest;
 const flag=[...flags].reverse().find(f=>Math.hypot(x-f.x,y-f.y)<f.r);
 const flagged=flag&&candidates.find(t=>t.id===flag.id);if(flagged)return flagged;
 return candidates.map(t=>({t,d:Math.hypot(x-t.x,y-t.y)})).filter(v=>v.d<25).sort((a,b)=>a.d-b.d)[0]?.t;
}
function screenPoint(ev){const r=canvas.getBoundingClientRect();return {x:ev.clientX-r.left,y:ev.clientY-r.top};}
function hit(ev,menu=false){
 ev.preventDefault();const at=screenPoint(ev);
 if(swallow&&!menu){swallow=false;return;}   // the click that ends a drag-box
 // A click on the small overview moves the view and gives no order.
 if(view.z>1&&at.x>=MINI.x&&at.y>=MINI.y&&at.x<=MINI.x+MINI.w&&at.y<=MINI.y+MINI.h){view.centre(OX+(at.x-MINI.x)/MINI.w*W,OY+(at.y-MINI.y)/MINI.h*H);return;}
 const {x,y}=view.toWorld(at.x,at.y);
 if(s.mode==='ended')return;
 const candidate=squadAt(x,y);
 // W held with the right button, or an order armed from the bar, takes the next click.
 const mode=armed||(menu&&wHeld?'attackmove':null);
 if(mode==='withdrawalRally'){
  if(menu){armed=null;if(withdrawalDraft)withdrawalDraft.feedback='Map targeting cancelled.';sync();return;}
  commitWithdrawal({x,y});return;
 }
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
  const detail={friend:candidate.id,append:ev.shiftKey,support:true};
  const changed=each('guard',detail).filter(Boolean).length;armed=null;
  supportTell(changed?(ev.shiftKey?'Queued support for ':'Reinforcing ')+candidate.name+'.':'These squads could not reinforce.');return;
 }
 if(mode){aimed(mode,x,y,candidate,ev.shiftKey);armed=null;sync();return;}
 if(menu&&removeAt(at))return;
 if(ally(candidate)&&!menu){choose(candidate.id,ev.shiftKey);return;}
 const queued=ev.shiftKey;
 const building=!menu&&Fog.houseAt(x,y);
 if(building&&s.mode==='battle'&&!candidate&&!Fog.sealed(s,playerTeam(),{...building,z:0})){
  const us=picked(),results=each('garrison',{site:building.id,append:queued});
  if(us.length&&us.every(q=>q.role==='cavalry'))feedbackOrder('Only foot troops can enter '+building.name+'.',true);
  else reportOrder((queued?'Queued garrison: ':'Garrison ')+building.name,us,results);
  return;
 }
 if(enemy(candidate)){if(queued){const us=picked();reportOrder('Attack queued: '+candidate.name,us,each('queue',{target:candidate.id}));}else clear(candidate.id);return;}
 if(!defending&&s.mode==='battle'&&!menu){
  const c=s.craft.find(c=>c.enabled&&(Math.hypot(x-c.x,y-c.y)<27||Math.hypot(x-c.x,y-c.y+(c.id==='tower'?48:26))<22));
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
function focusSquad(){const a=q();if(a&&B.count(a)){view.focus(a.x,a.y);sync();}}
function overview(){view.overview();sync();}
canvas.addEventListener('wheel',ev=>{ev.preventDefault();zoom(Math.exp(-Math.max(-120,Math.min(120,ev.deltaY))*.0031),screenPoint(ev));},{passive:false});
const inMini=p=>view.z>1&&p.x>=MINI.x&&p.y>=MINI.y&&p.x<=MINI.x+MINI.w&&p.y<=MINI.y+MINI.h;
canvas.addEventListener('pointerdown',ev=>{
 swallow=false;lastPointer=ev.pointerType;
 const at=screenPoint(ev);
 // Control-click is a right-click on a Mac.
 if(ev.pointerType==='mouse'&&(ev.button===2||ev.button===0&&ev.ctrlKey)){
  canvas.setPointerCapture(ev.pointerId);aim={from:at,to:null};swallow=ev.button===0;return;
 }
 if(ev.pointerType==='touch'){slide={from:at,at,moved:false};return;}
 if(ev.button===1){ev.preventDefault();canvas.setPointerCapture(ev.pointerId);pan=at;return;}
 const node=ev.button===0&&!armed&&s.mode!=='ended'?nodeAt(at):null;
 if(node?.movable){canvas.setPointerCapture(ev.pointerId);nodeDrag={node,from:at,to:null};return;}
 else if(ev.button===0&&ev.pointerType==='mouse'&&s.mode!=='ended'&&armed!=='withdrawalRally'&&!inMini(at)){canvas.setPointerCapture(ev.pointerId);drag={from:at,to:null,add:ev.shiftKey};}
});
function boxSelect(){
 const a=view.toWorld(drag.from.x,drag.from.y),b=view.toWorld(drag.to.x,drag.to.y);
 const inside=u=>u.hp>0&&u.x>=Math.min(a.x,b.x)&&u.x<=Math.max(a.x,b.x)&&u.y>=Math.min(a.y,b.y)&&u.y<=Math.max(a.y,b.y);
 const found=mine().filter(t=>t.units.some(inside)).map(t=>t.id);
 if(found.length){group=drag.add?[...new Set([...group,...found])]:found;sync();}
}
canvas.addEventListener('pointerleave',()=>{hover=null;pointer=null;});
canvas.addEventListener('pointermove',ev=>{const p=screenPoint(ev);
pointer=p;setCursor();
if(nodeDrag){if(nodeDrag.to||Math.hypot(p.x-nodeDrag.from.x,p.y-nodeDrag.from.y)>6)nodeDrag.to=p;return;}
if(slide){if(slide.moved||Math.hypot(p.x-slide.from.x,p.y-slide.from.y)>12){view.pan((slide.at.x-p.x)/view.scale,(slide.at.y-p.y)/view.scale);slide.moved=true;}slide.at=p;return;}
if(aim&&(aim.to||Math.hypot(p.x-aim.from.x,p.y-aim.from.y)>14))aim.to=p;if(drag&&(drag.to||Math.hypot(p.x-drag.from.x,p.y-drag.from.y)>8))drag.to=p;if(!pan){const w=view.toWorld(p.x,p.y);hover=squadAt(w.x,w.y)?.id??null;return;}view.pan((pan.x-p.x)/view.scale,(pan.y-p.y)/view.scale);pan=p;});
canvas.addEventListener('pointerup',ev=>{
 if(slide){swallow=slide.moved;slide=null;return;}
 if(nodeDrag){
  const {node,to}=nodeDrag;nodeDrag=null;swallow=true;
  if(to){const w=view.toWorld(to.x,to.y);order('edit',{squad:node.squad,index:node.index,x:w.x,y:w.y});sync();}
  return;
 }
 if(aim){
  const {from,to}=aim;aim=null;
  if(!to||armed==='withdrawalRally')hit(ev,true);
  else if(s.mode!=='ended')dragFacing(view.toWorld(from.x,from.y),view.toWorld(to.x,to.y),ev.shiftKey);
  return;
 }
 if(drag?.to){boxSelect();swallow=true;}drag=null;pan=null;
});
canvas.addEventListener('pointercancel',()=>{drag=null;pan=null;aim=null;slide=null;nodeDrag=null;});
$('#zoomIn').onclick=()=>zoom(1.26);$('#zoomOut').onclick=()=>zoom(1/1.26);$('#focusView').onclick=focusSquad;$('#overview').onclick=overview;
$('#battleSound').onclick=async()=>{
 if(audioScene.enabled)audioScene.mute();else await audioScene.enable();
 const b=$('#battleSound');b.textContent=audioScene.enabled?'Sound: on':'Sound: off';
 b.setAttribute('aria-pressed',String(audioScene.enabled));
};
$('#battleEffects').onclick=()=>{
 fxEnabled=!fxEnabled;const b=$('#battleEffects');
 b.textContent='Battle effects: '+(fxEnabled?'on':'off');b.setAttribute('aria-pressed',String(fxEnabled));
};
$('#frontLineToggle').onclick=()=>{frontLinesOn=!frontLinesOn;sync();};
$('#start').onclick=shuffle;$('#pause').onclick=pause;$('#speed').onclick=cycleSpeed;$('#reset').onclick=reset;
function act(type,detail){const us=picked();reportOrder(({hold:'Hold ordered',halt:'Halt ordered',wait:'Wait queued',ability:'Ability ordered',retreat:'Retreat ordered'})[type]||'Order accepted',us,each(type,detail));}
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
$('#atWill').onclick=()=>{
 const on=!picked().every(v=>v.will&&!v.will.quiet);
 const changed=each('atwill',{on}).filter(Boolean).length;
 if(changed)supportTell(on?'At Will enabled. Squads react near their post after carrying out your orders.':'At Will disabled. Squads stay under direct command.');else sync();
};
$('#planFirst').onclick=()=>{shuffle();if(s.mode==='battle'){paused=true;sync();}};
$('#reinforce').onclick=()=>{note=null;arm('reinforce');};
$('#attackmove').onclick=()=>arm('attackmove');$('#guard').onclick=()=>arm('guard');$('#retreat').onclick=ev=>act('retreat',{append:ev.shiftKey});
$('#queuetoggle').onclick=()=>{queueShut=!queueShut;sync();};
for(const x of document.querySelectorAll('[data-panel]'))x.onclick=()=>{togglePanel(x.dataset.panel);sync();};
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
 if(e.key==='Tab'){if(!e.shiftKey&&!document.activeElement?.matches(':focus-visible')){e.preventDefault();cycleSpeed();}return;}
 const arrow={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
 if(arrow&&view.z>1){e.preventDefault();view.pan(arrow[0]*47/view.scale,arrow[1]*41/view.scale);return;}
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
 if(e.key==='Escape'){if(armed){if(armed==='withdrawalRally'&&withdrawalDraft)withdrawalDraft.feedback='Map targeting cancelled.';armed=null;note=null;layerMessage='';}else if(shown())openPanel(null);else group=[];sync();}
});
window.addEventListener('keyup',e=>{if(e.key.toLowerCase()==='w'){wHeld=false;setCursor();}});
window.addEventListener('blur',()=>{wHeld=false;});
window.addEventListener('resize',layout);
reset();init();sync();layout();
// The bar at the bottom grows when the cards or buttons wrap.
new ResizeObserver(layout).observe($('.hud'));
// For checks and bug reports: the battle so far as data, with a fingerprint of the live state.
window.stoneFrontLine=()=>({enabled:frontLinesOn,...frontDraw});
window.stoneCinema=()=>({enabled:fxEnabled,sound:audioScene.enabled,...cine.view(s.time)});
window.stoneReplay=()=>({record:O.record(session),hash:O.hash(s)});
window.stoneView=()=>({z:view.z,x:view.x,y:view.y});
window.stoneMapScale=()=>({width:W,height:H,origin:[OX,OY],person:M.scaleArt.person,detailZoom:view.MAX});
window.stoneScreen=(wx,wy)=>{const p=view.toScreen(wx,wy),r=canvas.getBoundingClientRect();return [r.x+p.x,r.y+p.y];};
window.stoneMini=()=>({...MINI});
window.stoneSquad=id=>{const t=s.squads.find(v=>v.id===id);return {x:t.x,y:t.y,orders:t.orders.map(o=>o.type)};};
window.stoneFlags=()=>flags.map(f=>({...f}));
window.stoneCover=()=>({court:coveredCourt(),keep:coveredKeep(),visible:Object.fromEntries(battleView().map(q=>[q.id,q.units.filter(u=>u.hp>0).map(u=>u.i)])),faded:Object.keys(M.cover).concat(['ram','tower']).filter(id=>Fog.has(s,playerTeam(),id)),ghosts:Fog.ghosts(s,playerTeam())});
window.stoneSelection=()=>[...group];
window.stoneLayers=()=>({slots:{...layerSlots},facing:layerAngle*Math.PI/4,mounted:mountedLayer&&{...mountedLayer},speed:CFG.time.speeds[speed]});
window.stoneWaypoints=()=>waypoints().map(m=>({squad:m.squad,index:m.index,x:m.point[0],y:m.point[1],movable:m.movable}));
function loop(now){const elapsed=(now-last)/1000;last=now;if(!paused&&s.mode==='battle')O.advance(session,elapsed,CFG.time.speeds[speed]);render();if(now-dirty>165){sync();dirty=now;}requestAnimationFrame(loop);}
requestAnimationFrame(loop);
})();