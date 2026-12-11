/* The campaign objective wrapper; Riverbend still resolves movement and combat. */
(function(g){
'use strict';
const T=g.CampaignTerrain,G=g.RiverGeometry,B=g.StoneBattle,F=g.StoneForm,C=g.StoneConfig;
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const title={MOVE:'Move',ATTACK:'Attack',ATTACK_MOVE:'Advance',HOLD:'Hold',RETREAT:'Fall back'};
const alive=q=>Boolean(q&&!q.rout&&B.count(q)>0);
const formation=['guard','pike','stagger','wedge'];
const offset={'blue':1,'red':-1};
const ops=[
 ['swords','Quick Thrust','thrust','Heavy Cut','sweep','Shield Push','shield-push'],
 ['spears','Long Jab','pike-reach','Brace','pike-brace','Parry & Reset','pike-reset'],
 ['archers','Aimed Fire','archer-aim','Volley','archer-volley','Skirmish Fire','archer-skirmish'],
 ['cavalry','Lance Charge','lance-charge','Ride Through','ride-through','Mounted Guard','mounted-guard']
];
const unitActions=()=>Object.fromEntries(ops.map(a=>[a[0],[[a[1],a[2]],[a[3],a[4]],[a[5],a[6]]]]));
const fieldBy=new WeakMap(), musters=new WeakMap();
const available=(s,team)=>s.squads.filter(q=>q.team===team&&alive(q));
const msg=(s,line)=>B.say(s,line);
const closest=(q,pt)=>T.media(q,pt.x,pt.y)?pt:T.closest(q,pt);
const describe=(s,q)=>!B.count(q)?'Out of action':q.rout?'Routed':q.fieldTactic?.arrived?'Sheltering from arrows':q.contactRead?.engaged?'Fighting':q.follow?.label||(q.fieldRegroup?'Regrouping':q.fieldGroup?.rows.some(r=>r.q===q&&!r.started&&!r.done)?'Waiting for group to clear':q.brokenFormation?'Reforming':title[q.orders[0]?.type]||'Waiting');
const states=new Set(['ready','wounded','dead','departed','regrouping']);
const level=n=>Number.isFinite(n)?Math.max(0,Math.min(6,n)):0;
function deployCompany(s,company,{hire,charter}){
 const prior=new Map();
 for(const p of company?.roster??[]){
  if(typeof p?.slot!=='string'||!/^(line|pikes|bows|horse):[0-7]$/.test(p.slot)||prior.has(p.slot)||!states.has(p.state))continue;
  prior.set(p.slot,p);
 }
 const trust=level(company?.trust),drill=level(company?.drill);
 const records={company:Boolean(company),trust,drill,unavailable:0,granary:0,ready:0,hire:false,charter:false};
 for(const q of s.squads.filter(a=>a.team==='blue')){
  const role=q.id.slice(5),extra=(role==='bows'&&hire)||(role==='pikes'&&charter);
  const indexes=new Set(company?.warLevels?[]:q.units.map(u=>u.i));
  for(const slot of prior.keys())if(slot.startsWith(role+':'))indexes.add(Number(slot.at(-1)));
  if(extra)indexes.add(6);
  if(company?.departedRoles?.includes(role)){
   q.rosterTotal=indexes.size;q.campWounded=0;q.campDead=0;q.departed=true;q.units=[];q.n=0;
   records.unavailable+=indexes.size;continue;
  }
  const template=q.units.at(-1),actual=[];
  q.rosterTotal=indexes.size;q.campWounded=0;q.campDead=0;
  q.fieldTrust=trust;q.fieldDrill=drill;
  if(company?.warLevels)q.warLevel=company.warLevels[role]??0;
  for(const i of [...indexes].sort((a,b)=>a-b)){
   const slot=role+':'+i,existing=prior.get(slot);
   if(existing&&existing.state!=='ready'){
    if(existing.state==='dead')q.campDead++;else if(existing.state==='wounded')q.campWounded++;
    records.unavailable++;if(existing.duty==='granary')records.granary++;continue;
   }
   const known=q.units.find(u=>u.i===i);
   const unit=known??{...template,i,hp:i===0?C.health.officer:C.health.soldier,cd:i*.04};
   unit.companySlot=slot;unit.fieldOrigin=existing?.origin==='hire'||!existing&&extra&&i===6?'hire':'core';
   const roleName=({line:'Warden',pikes:'Pike Guard',bows:'Longbow',horse:'Rider'})[role]??q.name;
   const contracted=role==='bows'?'Contract Longbow':'Charter Pikeman';
   const label=typeof existing?.name==='string'?existing.name.trim().slice(0,60):'';
   unit.name=label||(company?(i===0?q.name+' Officer':i>=6&&['bows','pikes'].includes(role)?contracted:roleName+' '+(i+1)):unit.name);
   if(q.warLevel)unit.hp*=1+g.RiverWar.hpBonus(q.warLevel)/100;
   unit.fieldMaxHp=unit.hp;if(existing?.injury==='light')unit.hp*=.90;unit.fieldInjuryStreak=existing?.injuryStreak||0;actual.push(unit);
   if(extra&&i===6)records[role==='bows'?'hire':'charter']=true;
  }
  q.units=actual;q.n=actual.length;records.ready+=actual.length;
 }
 return records;
}
function fieldUnit(u){
 return {slot:u.companySlot,name:u.name,state:u.hp<=0?'dead':u.hp<=u.fieldMaxHp*.4?'wounded':u.hp<=u.fieldMaxHp*.78?'light':'ready'};
}
function personnel(m){
 return m.s.squads.filter(q=>q.team==='blue').flatMap(q=>q.units.filter(u=>u.companySlot).map(fieldUnit)).concat(m.playerBreak?.yielded??[]);
}
const roleKey={swords:'line',spears:'pikes',archers:'bows',cavalry:'horse'};
function playerOrigins(s,orders){
 const team=s.squads.filter(q=>q.team==='blue');
 for(const q of team){
  const h=q.units.filter(u=>u.fieldOrigin==='hire'),core=q.units.filter(u=>u.fieldOrigin!=='hire');
  q.fieldRole=roleKey[q.role];q.fieldOrigin=h.length>core.length?'hire':'core';
  if(h.length>=2&&core.length>=2){
   q.units=core;q.n=core.length;q.fieldOrigin='core';
   const wing={...q,id:'blue-hire-'+q.fieldRole,name:'Hired '+({line:'Infantry',pikes:'Pikes',bows:'Bowmen',horse:'Riders'})[q.fieldRole],units:h,n:h.length,
    x:q.x-28,y:q.y+35,orders:[],path:[],fieldOrigin:'hire',fieldDeputy:h[0],campDead:0,campWounded:0};
   s.squads.push(wing);
  }else if(q.fieldOrigin==='hire')q.name='Hired '+q.name;
 }
 if(orders.loanedLevy===true&&team.some(q=>q.units.length)){
  const pike=team.find(q=>q.role==='spears'),template=pike?.units.find(u=>u.hp>0)??team.flatMap(q=>q.units).find(u=>u.hp>0);
  if(pike&&template){
   const units=Array.from({length:4},(_,i)=>({...template,i,name:'Loan levy '+(i+1),companySlot:null,fieldOrigin:'loan',fieldInjuryStreak:0,hp:C.health.soldier,fieldMaxHp:C.health.soldier,localFacing:null}));
   s.squads.push({...pike,id:'blue-loan',name:'Baron’s Loaned Levy',units,n:units.length,x:pike.x-40,y:pike.y+36,morale:65,orders:[],path:[],fieldOrigin:'loan',fieldRole:'pikes',campDead:0,campWounded:0,departed:false});
  }
 }
}
g.CampaignDiscipline={
 casualty:q=>1-.025*(q?.fieldTrust??0),
 settle:q=>1-.04*(q?.fieldDrill??0),
 holdRout:(s,q)=>(q.lightPatrol||q.ridgeBandit)&&['ready','offered'].includes(fieldBy.get(s)?.roadParley?.status)
};
function make(stance='cautious',prep='',orders={}){
 const s=B.fresh(345011,'assault');
 const chapter=['succession','claim'].includes(orders?.chapter)?orders.chapter:null;
 const hero=chapter&&['mara','edwin'].includes(orders.hero)?orders.hero:null;
 const investment=chapter&&['train','hire'].includes(orders.investment)?orders.investment:null;
 const travel=orders?.travel, rear=new Set(Array.isArray(travel?.rear)?travel.rear.filter(k=>/^bows:[1-7]$/.test(k)).slice(0,2):[]);
 // Leave detached soldiers in the persistent roster; only remove them from THIS deployment.
 const company=Array.isArray(orders?.company?.roster)?{...orders.company,roster:orders.company.roster.map(p=>rear.has(p.slot)&&p.state==='ready'?{...p,state:'regrouping'}:p)}:null;
 s.campaignPrep=['guides','charter'].includes(prep)?prep:'';
 const record=deployCompany(s,company,{hire:investment==='hire',charter:s.campaignPrep==='charter'});
 const incident=chapter==='succession'&&company&&['desert','turn'].includes(orders?.betrayal?.mode)
  &&['Sable','Cael’s quartermaster'].includes(orders.betrayal.rival)&&Array.isArray(orders.betrayal.members)?orders.betrayal:null;
 const ward=s.squads.find(a=>a.id==='blue-line'),officer=ward.units.find(u=>u.i===0);
 if(hero&&officer){
  ward.fieldHero=hero;
  if(!company)officer.name=hero==='mara'?'Mara':'Edwin';
 }
 const drilled=Boolean(chapter&&(investment==='train'||orders.trained===true));
 if(drilled)for(const q of s.squads.filter(a=>['blue-line','blue-pikes'].includes(a.id)))q.fieldDrilled=true;
 s.mode='battle';s.nextAI=Infinity;s.craft.forEach(c=>{c.enabled=false;});
 if(company&&!orders.war)playerOrigins(s,orders);
 if(orders.war)for(const q of s.squads.filter(q=>q.team==='blue')){
  q.fieldOrigin='core';q.fieldRole=roleKey[q.role];
 }
 const contract=T.id==='millbrook'&&orders?.contract?.escort===true?orders.contract:null;
 const special=contract||chapter&&!orders.side||orders.war&&['Control points','Recover and extract'].includes(orders.missionType)?g.SuccessionField?.create(contract):null;
 const regional=chapter==='succession'&&Number.isSafeInteger(orders?.regional?.penalty)?orders.regional:null;
 const game={s,record,contract,regional,battleNotes:[],noteId:0,reserves:[],heroActive:!!(hero&&officer),scenario:'field',policy:'reactive',special,chapter,hero,investment,drilled,mode:'ready',objective:0,progress:0,bestHold:0,stance,prep:s.campaignPrep,limit:T.scene.limit+(s.campaignPrep==='charter'?18:0)+(contract?.time===9?9:0)-(regional?.penalty===8?8:0)-(travel?.arrival==='late'?8:0),nextAI:0,done:null,goals:(T.scene.goals||[{name:T.scene.goal,at:T.scene.target,hold:T.scene.hold}]).map(a=>({name:a.name,hold:a.hold,pt:T.p(a.at),r:a.at[2]*T.S})),id:T.id,team:'blue'};
 if(orders.war)game.war=orders.missionType;
 if(game.war==='Ambush'){
  const ambush={line:[520,395],pikes:[544,556],bows:[500,610],horse:[444,332]};
  for(const q of s.squads.filter(q=>q.team==='blue'))Object.assign(q,T.p(ambush[q.id.slice(5)]));
 }
 if(incident)game.incident=incident;
 if(company)game.playerBreak={pending:null,seen:new Set(),results:[],yielded:[],next:1.2,bond:Number.isFinite(orders.companyBond)?orders.companyBond:5};
 const early=!chapter&&(orders?.chapterOne===true||!!contract)&&['millbrook','oakenshield'].includes(T.id);
 const ridge=T.id==='briar'&&(orders.side||game.war==='Ambush');
 const remnant=T.id==='briar-remnant'&&orders.side;
 const policy=ridge?'briar':remnant?null:early?(T.id==='millbrook'?'venn':'road-levy'):chapter==='succession'?(orders?.regional?.owner==='grey'?'sable':'house'):chapter==='claim'||orders.war?'crossing-levy':null;
 if(ridge||remnant)for(const q of s.squads.filter(a=>a.team==='red')){
  const limit=q.role==='swords'?4:q.role==='spears'||q.role==='archers'?3:0;
  q.units=q.units.slice(0,limit);q.n=q.units.length;q.departed=!limit;
  if(limit){q.ridgeBandit=true;q.lightPatrol=q.role!=='archers';q.roadCloth=true;q.swornGuard=remnant;q.morale=65;
   q.name=q.role==='swords'?'Ridge Deserters':q.role==='spears'?'Scavenged Spear File':'Ridge Shortbows';
   if(q.role==='archers')q.ammo=24;
  }
 }
 if(policy){
  const foes=s.squads.filter(q=>q.team==='red'),chief=foes.find(q=>q.id==='red-line');
  if(early&&chief){
   const wing=foes.find(q=>q.id==='red-pikes');
   for(const q of foes){
    const limit=q===chief||q===wing?4:0;
    q.units=q.units.slice(0,limit);q.n=q.units.length;q.departed=!limit;
    if(limit){q.lightPatrol=true;q.roadCloth=true;q.morale=68;}
   }
   chief.name=T.id==='millbrook'?'Venn’s foragers':'Oakenshield road levy';
   if(wing)wing.name=T.id==='millbrook'?'Millbrook staffmen':'Hired road watch';
   const officer=chief.units.find(u=>u.i===0);if(officer&&T.id==='millbrook')officer.name='Sergeant Venn';
  }
  if(policy==='crossing-levy')for(const q of foes){
   q.swornGuard=q.role==='spears'||q.role==='cavalry';
   q.name=q.swornGuard?'Sworn '+(q.role==='spears'?'Pike Guard':'Horse'):(q.role==='swords'?'Conscripted Road Levy':'Levy Bowmen');
   q.roadCloth=!q.swornGuard;
  }
  const reputation=['spared','pressed'].includes(orders.roadReputation)?orders.roadReputation:null;
  if(reputation==='pressed')for(const q of foes)if(!q.swornGuard&&!q.departed)q.morale=Math.min(100,q.morale+10);
  game.roadParley={status:'ready',policy,reputation,leaderId:chief?.id,
   counted:foes.filter(q=>!q.swornGuard&&!q.departed).map(q=>q.id),retreat:new Map(),startCount:foes.filter(q=>!q.swornGuard&&!q.departed).reduce((n,q)=>n+q.n,0),nextCheck:0};
 }

 if(special)game.goals=special.goals;
 if(game.war==='Ambush')game.goals=[{name:'Break the road patrol',pt:T.p(T.scene.look),r:78*T.S,hold:1}];
 fieldBy.set(s,game);
 for(const q of s.squads){
  const i=['line','pikes','bows','horse'].indexOf(q.fieldRole||q.id.split('-').at(-1));
  if(q.role==='archers')q.archerManual=true;
  const f=q.roadCloth?'loose':formation[i];F.set(s,q,f);const start=closest(q,{x:q.x,y:q.y,z:0});q.x=start.x;q.y=start.y;
  const front=T.p(T.scene.look);q.face=q.wanted=Math.atan2(front.y-start.y,front.x-start.x);
  if(q.team==='blue'&&stance==='cautious'&&i===2)q.ammo+=16;
  if(q.team==='blue'&&stance==='aggressive'){q.morale=100;q.moveBoostUntil=10;q.fieldUrgency=1.16;}
  for(const [j,u] of q.units.entries()){
   const {forward,side}=F.local(q,j,q.n),cs=Math.cos(q.face),sn=Math.sin(q.face);
   const pt=closest(q,{x:q.x+forward*cs-side*sn,y:q.y+forward*sn+side*cs,z:0});
   u.x=pt.x;u.y=pt.y;u.angle=q.face;u.roadStartingHP=u.hp;
  }
  B.issueOrder(s,q,{type:'HOLD',params:{facing:q.face}});
 }
 if(contract&&company&&Array.isArray(contract.disposition)){
  // Only the verified expedition's named company can leave people behind.
  const picks=new Map(contract.disposition.map(p=>[p?.slot,p]));
  for(const q of s.squads.filter(q=>q.team==='blue')){
   q.musterRoster=[...q.units];
   let remove=0,held=false;
   q.units=q.units.filter(u=>{
    const order=picks.get(u.companySlot),mode=order?.name===u.name?order.order:null;
    if(!['camp','reserve'].includes(mode)||q.n-remove<=2||(mode==='reserve'&&held))return true;
    remove++;
    if(mode==='reserve'){
     held=true;
     game.reserves.push({id:u.companySlot,unit:u,squad:q.id,spawn:{x:u.x,y:u.y},committed:false});
    }
    return false;
   });
   q.n=q.units.length;
   if(q.n&&!q.units.some(u=>u.i===0))q.fieldDeputy=q.units[0];
  }
  record.ready=s.squads.filter(q=>q.team==='blue').reduce((n,q)=>n+q.n,0);
 }
 const held=new Map(game.reserves.map(r=>[r.id,r]));
 const ordersBySlot=new Map((contract&&company&&Array.isArray(contract.disposition)?contract.disposition:[]).map(p=>[p?.slot,p]));
 const onDuty=s.squads.filter(q=>q.team==='blue'&&!q.departed);
 // Capture the fit roster before any draft edits, including people left in camp by the escort plan.
 const baseline=onDuty.map(q=>{
  const entries=(q.musterRoster??q.units).map(u=>{
   const reserve=held.get(u.companySlot);
   return {id:u.companySlot??q.id+':'+u.i,unit:u,order:reserve?'reserve':q.units.includes(u)?'field':ordersBySlot.get(u.companySlot)?.order==='camp'?'camp':'field',spawn:{x:u.x,y:u.y}};
  });
  delete q.musterRoster;
  return [q,{entries,min:Math.min(2,entries.length),deputy:q.fieldDeputy}];
 });
 musters.set(game,new Map(baseline));
 msg(s,'Review your deployment, or plan orders before opening the battle.');
 return game;
}
function muster(m,id){
 const q=m.s.squads.find(q=>q.id===id);
 const draft=musters.get(m)?.get(q);
 return draft?draft.entries.map(r=>({id:r.id,name:r.unit.name,order:r.order,...(m.war?{hp:r.unit.hp,maxHp:r.unit.fieldMaxHp}:{})})):null;
}
function assignMuster(m,id,unitId,order){
 const q=m.s.squads.find(q=>q.id===id),draft=musters.get(m)?.get(q);
 if(m.mode!=='ready'||!draft||!['field','reserve','camp'].includes(order))return 'Deployment is locked.';
 const entry=draft.entries.find(r=>r.id===unitId);
 if(!entry)return 'That soldier is not available.';
 const next=r=>r===entry?order:r.order;
 const field=draft.entries.filter(r=>next(r)==='field');
 if(field.length<draft.min)return 'Keep at least '+draft.min+' ready soldiers in this squad.';
 if(draft.entries.filter(r=>next(r)==='reserve').length>1)return 'Only one reserve per squad. Reassign the current reserve first.';
 entry.order=order;
 q.units=field.map(r=>r.unit);q.n=q.units.length;
 q.fieldDeputy=q.units.some(u=>u.i===0)?null:(q.units.includes(draft.deputy)?draft.deputy:q.units[0]);
 m.reserves=m.reserves.filter(r=>r.squad!==id);
 for(const r of draft.entries)if(r.order==='reserve')m.reserves.push({id:r.id,unit:r.unit,squad:id,spawn:r.spawn,committed:false});
 m.record.ready=m.s.squads.filter(q=>q.team==='blue').reduce((n,q)=>n+B.count(q),0);
 return null;
}
function mark(m,text,at){
 if((!m.contract&&!m.incident&&!m.roadParley&&!m.playerBreak)||!at||!Number.isFinite(at.x)||!Number.isFinite(at.y))return;
 m.battleNotes.push({id:++m.noteId,text,x:at.x,y:at.y});
 if(m.battleNotes.length>3)m.battleNotes.shift();
}
function commit(m,id){
 const r=m.reserves.find(x=>x.id===id&&!x.committed),q=m.s.squads.find(x=>x.id===r?.squad);
 if(!r||!alive(q)||m.mode!=='running'||m.done)return false;
 const {unit:u,spawn}=r;
 const choices=[spawn,...[7,14,21].flatMap(d=>[[d,0],[-d,0],[0,d],[0,-d]].map(([x,y])=>({x:spawn.x+x,y:spawn.y+y})))];
 const safe=choices.find(p=>T.media(q,p.x,p.y)&&m.s.squads.every(g=>g.units.every(v=>v.hp<=0||d(v,p)>5)));
 if(!safe){msg(m.s,'The muster point is crowded. Clear space before calling the reserve.');return false;}
 u.x=safe.x;u.y=safe.y;u.angle=q.face;u.fieldSpeed=0;u.fieldGait=0;
 q.units.push(u);q.units.sort((a,b)=>a.i-b.i);q.n=q.units.length;
 r.committed=true;
 mark(m,u.name+' entered from muster',safe);
 msg(m.s,u.name+' joined '+q.name+' from the muster point.');
 return true;
}
const carry=(s,q,t,params={},append=false)=>B.issueOrder(s,q,{type:t,params},append);
function followPath(m,q,path,type,label,rate){
 if(!path.length||path.length>C.orders.queueLimit)return false;
 const first=carry(m.s,q,type,{key:'field',...path[0],pace:rate});
 if(!first)return false;
 for(let i=1;i<path.length;i++)carry(m.s,q,type,{key:'field',...path[i],pace:rate},true);
 q.follow={label,goal:path.at(-1),path,idx:0};
 return true;
}
function march(m,q,goal,type='MOVE',target=null){
 if(m.done||!alive(q)||!Number.isFinite(goal.x)||!Number.isFinite(goal.y))return false;
 const path=T.path(q,q,goal);
 if(!path?.length)return false;
 const rate=q.moveBoostUntil>m.s.time?B.pace(q):undefined;
 if(!followPath(m,q,path,type,target?'Attack '+target.name:title[type]||'March',rate))return false;
 q.follow.target=target?.id;
 return true;
}
const walkable=(q,p)=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)&&T.media(q,p.x,p.y);
const controllable=q=>alive(q)&&q.morale>=C.morale.breaks;
const moveOrders=new Set(['Move','Advance','Retreat','Attack','Hold','Escort caravan','Cover squad','Regroup here','Waypoints','Delegate']);
function clearAssignment(m,q){
 q.fieldGroup=null;q.fieldRegroup=null;
 if(m.report?.reserve===q.id)m.report.reserve=null;
}
function groupMove(m,ids,point){
 if(m.done||!Array.isArray(ids)||ids.length<2||ids.length>3)return false;
 const s=m.s,qs=[...new Set(ids)].map(id=>s.squads.find(q=>q.id===id&&q.team==='blue'));
 const fail=line=>{msg(s,line);return false;};
 if(qs.length!==ids.length||!qs.every(controllable))return fail('Choose two or three active friendly squads.');
 if(qs.some(q=>q.fieldCover||q.fieldEscort))return fail('Cancel cover or escort before adding that squad to a group.');
 if(!Number.isFinite(point?.x)||!Number.isFinite(point?.y))return false;
 const x=qs.reduce((v,q)=>v+q.x,0)/qs.length,y=qs.reduce((v,q)=>v+q.y,0)/qs.length;
 if(d({x,y},point)<16)return fail('Choose a destination farther from the group.');
 const heading=Math.atan2(point.y-y,point.x-x),dx=Math.cos(heading),dy=Math.sin(heading);
 const side=q=>-(q.x-x)*dy+(q.y-y)*dx,front=q=>(q.x-x)*dx+(q.y-y)*dy;
 const columnGap=Math.max(29,...qs.map(q=>(B.footprint(q)?.depth||0)+17));
 const rankGap=Math.max(31,...qs.map(q=>(B.footprint(q)?.width||0)+15));
 const lanePoint=(forward,lateral)=>({x:point.x+dx*forward-dy*lateral,y:point.y+dy*forward+dx*lateral,z:0,facing:heading});
 const ordered=[...qs].sort((a,b)=>side(a)-side(b));
 const wide=ordered.map((q,i)=>({q,goal:lanePoint(0,(i-(qs.length-1)/2)*rankGap)}));
 // Prefer parallel lanes. If terrain interrupts even one lane, pass through in sequence.
 const direct=wide.every(({q,goal})=>walkable(q,goal)&&T.direct(q,q,goal));
 const sequence=[...qs].sort((a,b)=>front(b)-front(a));
 const proposed=direct?wide:sequence.map((q,i)=>({q,goal:lanePoint(-i*columnGap,0)}));
 const rows=proposed.map(({q,goal})=>({q,goal,path:walkable(q,goal)?(d(q,goal)<6?[goal]:T.path(q,q,goal)):null}));
 if(rows.some(r=>!r.path?.length||r.path.length>C.orders.queueLimit))return fail('No room for all selected squads there. Try a clearer destination or move them separately.');
 const pace=Math.min(...qs.map(B.pace)),order={rows,serial:!direct,pace};
 (m.fieldGroups??=new Set()).add(order);
 for(const r of rows){
  clearAssignment(m,r.q);
  r.q.fieldGroup=order;r.q.follow=null;
  carry(s,r.q,'HOLD',{facing:r.q.face});
  r.q.fieldIntent=null;r.q.fieldTactic=null;r.q.fieldStrict=true;
  if(r.q.role==='archers')r.q.playerUntil=Infinity;
  g.RiverFallback?.track(m.report,s,r.q,'Group',null,null,pace);
 }
 advanceGroups(m);
 msg(s,direct?'Group march set at the slowest squad’s pace.':'Group march set. Squads cross in sequence where the route narrows.');
 return true;
}
function advanceGroups(m){
 for(const order of m.fieldGroups??[]){
  const pending=order.rows.filter(r=>r.q.fieldGroup===order&&controllable(r.q)&&!r.done);
  const first=pending[0];
  for(const r of pending){
   const {q}=r;
   if(r.started&&(!q.follow||q.orders[0]?.status==='done'&&q.orders.length===1)){
    r.done=true;
    if(q.role==='archers')q.playerUntil=m.s.time;
    continue;
   }
   if(r.started||order.serial&&r!==first)continue;
   r.started=followPath(m,q,r.path,'MOVE','Moving with group',order.pace);
   if(!r.started)r.done=true;
  }
  if(!pending.some(r=>!r.done)){
   for(const {q} of order.rows)if(q.fieldGroup===order)q.fieldGroup=null;
   m.fieldGroups.delete(order);
  }
 }
}
function advanceRegroup(m){
 for(const q of available(m.s,'blue'))if(q.fieldRegroup&&(!q.follow||q.orders[0]?.status==='done'&&q.orders.length===1)){
  if(q.contactRead?.engaged)continue;
  if(q.role==='archers')q.playerUntil=m.s.time;
  q.fieldRegroup=null;q.follow=null;
  carry(m.s,q,'HOLD',{facing:q.face});
  if(d(q,q.fieldRegroupGoal)<14){B.rally(m.s,q);msg(m.s,q.name+' reached the regroup point and is reforming.');}
 }
}
// This order belongs to the campaign field wrapper, not the siege rules.
function coverTarget(m,q){
 return m.s.squads.find(a=>a.id===q?.fieldCover?.target&&a.team===q.team&&a!==q&&alive(a));
}
function stopCover(m,q,hold=true){
 if(!q.fieldCover)return;
 q.fieldCover=null;
 if(hold){q.follow=null;carry(m.s,q,'HOLD',{facing:q.face});}
}
function coverStep(m){
 const s=m.s;
 for(const q of s.squads.filter(q=>q.fieldCover)){
  const f=coverTarget(m,q),c=q.fieldCover;
  if(!alive(q)){stopCover(m,q,false);continue;}
  if(!f){stopCover(m,q);msg(s,q.name+' holds position: the covered squad is no longer in formation.');continue;}
  if(!q.ammo){
   if(c.status!=='Out of arrows'){q.follow=null;carry(s,q,'HOLD',{facing:q.face});c.status='Out of arrows';}
   continue;
  }
  if(s.time<c.next||q.brokenFormation||q.regroup||q.contactRead?.engaged)continue;
  c.next=s.time+1.05;
  const gap=d(q,f);
  const heading=f.face;
  const threat=available(s,'red').filter(e=>d(e,f)<72&&G.visible(s,e)).sort((a,b)=>d(a,f)-d(b,f))[0];
  const point=(x,y)=>({x,y,z:q.z,facing:threat?Math.atan2(threat.y-y,threat.x-x):heading});
  const behind=(q.x-f.x)*Math.cos(heading)+(q.y-f.y)*Math.sin(heading)<12;
  if(gap>=27&&gap<=78&&behind&&G.reach(s,q,f,true,true)){
   const facing=point(q.x,q.y).facing;
   if(q.follow||q.orders[0]?.type!=='HOLD'||Math.abs(Math.atan2(Math.sin(q.face-facing),Math.cos(q.face-facing)))>.65){
    q.follow=null;carry(s,q,'HOLD',{facing});
   }
   c.status='In support';
   continue;
  }
  const side=c.side;
  const spots=[side,-side,0].map(k=>point(f.x-43*Math.cos(heading)-k*24*Math.sin(heading),f.y-43*Math.sin(heading)+k*24*Math.cos(heading)));
  const route=spots.find(p=>T.media(q,p.x,p.y)&&(!threat||d(p,threat)>27)&&G.reach(s,p,f,true,true)&&T.path(q,q,p)?.length);
  if(route){
   if(q.follow?.goal&&d(q.follow.goal,route)<16){c.status='Moving into support';continue;}
   if(march(m,q,route,'MOVE')){q.follow.label='Covering '+f.name;c.status='Moving into support';continue;}
  }
  if(q.follow){q.follow=null;carry(s,q,'HOLD',{facing:q.face});}
  c.status='Waiting for a clear route';
 }
}
function coverShot(m,q,e){
 if(!q?.fieldCover)return true;
 const f=coverTarget(m,q);
 return !!f&&d(q,f)<=115&&!!e?.u&&e.q.team!==q.team&&G.visible(m.s,e.q,e.u)&&f.units.some(u=>u.hp>0&&d(u,e.u)<68);
}
function nativeIssue(m,id,action,pt){
 const s=m.s,q=s.squads.find(a=>a.team==='blue'&&a.id===id);
 const fail=(line)=>{msg(s,line);return false;};
 if(!alive(q)||m.done)return false;
 if(action==='Delegate'){
  if(q.fieldEscort||q.fieldCover)return fail('Stop escorting or covering before delegating this squad.');
  q.follow=null;return carry(s,q,'HOLD',{facing:q.face});
 }
 if(action==='Waypoints'){
  const points=pt?.points;
  if(!Array.isArray(points)||!points.length||points.length>3)return false;
  let from=q,path=[];
  for(const point of points){
   if(!walkable(q,point))return fail('A waypoint is off the route. Choose walkable ground.');
   if(d(from,point)<5)continue;
   const segment=T.path(q,from,point);
   if(!segment?.length)return fail('This squad cannot reach one of those waypoints.');
   path=path.concat(segment);from=point;
  }
  if(!followPath(m,q,path,'MOVE','Following waypoints'))return fail('No usable waypoint route for this squad.');
  q.fieldEscort=false;
  if(q.role==='archers')q.playerUntil=Infinity;
  msg(s,q.name+' will follow the marked route.');return true;
 }
 if(action==='Regroup here'){
  if(!walkable(q,pt)||!march(m,q,pt,'RETREAT'))return fail('Pick a reachable place to regroup.');
  q.fieldEscort=false;q.follow.label='Falling back to regroup';
  if(q.role==='archers')q.playerUntil=Infinity;
  return true;
 }
 if(action==='Cover squad'){
  if(q.role!=='archers')return false;
  if(!pt?.target){stopCover(m,q);msg(s,q.name+' stops covering and holds position.');return true;}
  const f=s.squads.find(a=>a.id===pt.target&&a.team===q.team&&a!==q&&alive(a));
  if(!f||!q.ammo)return fail(!q.ammo?'No arrows left.':'Choose an active friendly squad.');
  if(!g.FieldArchers?.command(m,q,'archer-aim',archerApi))return false;
  q.follow=null;carry(s,q,'HOLD',{facing:q.face});
  q.fieldCover={target:f.id,next:s.time,side:((q.x-f.x)*-Math.sin(f.face)+(q.y-f.y)*Math.cos(f.face))<0?-1:1,status:'Assigned'};
  msg(s,q.name+' will cover '+f.name+'.');return true;
 }
 if(action==='Escort caravan'){
  if(m.special?.type!=='escort'||!['swords','spears'].includes(q.role))return fail('Select a foot squad to escort the wagon.');
  q.fieldEscort=!q.fieldEscort;q.fieldEscortAt=0;
  return q.fieldEscort?(msg(s,q.name+' will stay with the wagon. You can override this with any movement order.'),true):(q.follow=null,carry(s,q,'HOLD',{facing:q.face}));
 }
 if(['Move','Advance','Retreat','Attack','Hold'].includes(action))q.fieldEscort=false;
 if(['Move','Advance','Retreat'].includes(action)){
  const t={Move:'MOVE',Advance:'ATTACK_MOVE',Retreat:'RETREAT'}[action];
  const spot=action==='Retreat'?closest(q,T.p(T.scene.blue[3])):pt;
  if(!spot||!march(m,q,spot,t))return fail('That destination has no safe route for '+q.name+'.');
  if(q.role==='archers')q.playerUntil=s.time+2.6;
  msg(s,q.name+': '+title[t]+' order received.');return true;
 }
 if(action==='Attack'){
  const foe=s.squads.find(a=>a.team==='red'&&a.id===pt?.target);
  if(!alive(foe)||!G.visible(s,foe))return fail('No visible target there.');
  if(T.direct(q,q,foe)){q.follow=null;return carry(s,q,'ATTACK',{target:foe.id});}
  if(march(m,q,closest(q,foe),'ATTACK_MOVE',foe))return true;
  return fail('No traversable approach to that squad.');
 }
 if(action==='Hold'){q.follow=null;return carry(s,q,'HOLD',{facing:q.face});}
 if(action==='Rally'){const rallied=B.rally(s,q);if(rallied&&q.fieldDeputy?.hp>0)mark(m,q.fieldDeputy.name+' rallied '+q.name,q);return rallied;}
 if(action==='formation')return B.formation(s,q,pt.name,false);
 if(action==='skill'){
  if(q.role==='archers'){
   const ok=g.FieldArchers?.command(m,q,pt.name,archerApi)??false;
   if(ok&&pt.name==='archer-skirmish')q.playerUntil=0;
   if(!ok)msg(s,pt.name==='archer-volley'?'Volley unavailable: check arrows, surviving bows and cooldown.':'Cannot change this bow order right now.');
   return ok;
  }
  const ok=B.combatStyle(s,q,pt.name);
  if(!ok&&pt.name==='shield-push')msg(s,'Shield Push needs an intact front rank already in close contact.');
  return ok;
 }
 return false;
}
function issue(m,id,action,pt){
 const done=nativeIssue(m,id,action,pt);
 const q=m.s.squads.find(a=>a.id===id);
 if(done&&moveOrders.has(action)){
  clearAssignment(m,q);
  q.fieldTactic=null;q.fieldProgress=null;q.fieldRerouteAfter=0;q.fieldDisengageUntil=0;q.fieldStrict=action!=='Advance'&&action!=='Delegate';
  q.fieldIntent=action==='Advance'?{mode:'flexible',goal:{...q.follow.goal}}:action==='Delegate'?{mode:'delegated'}:null;
  q.fieldCheck=0;
  if(action==='Regroup here'){q.fieldRegroup=true;q.fieldRegroupGoal=pt;}
  if(q.role==='archers'&&['Hold','Attack','Cover squad'].includes(action))q.playerUntil=0;
 }
 if(done&&['Move','Retreat','Advance','Hold','Attack','skill','Waypoints','Regroup here'].includes(action))stopCover(m,q,action==='skill');
 if(done&&moveOrders.has(action)&&m.report){
  if(m.report.reserve===id)m.report.reserve=null;
  g.RiverFallback?.track(m.report,m.s,q,action,q.follow?.goal,q.follow?.path,B.pace(q));
 }
 return done;
}
const archerApi={
 mayFallback:(m,q)=>!q.fieldStrict&&!q.fieldIntent&&!q.fieldTactic&&!q.fieldCover&&!q.fieldEscort&&!q.fieldGroup&&
  (!q.follow||q.role==='archers'&&q.follow.label==='Fall back'),
 available:alive,dist:d,norm:(x,y)=>{const n=Math.hypot(x,y)||1;return [x/n,y/n];},
 point:(x,y,facing)=>({key:'field',x,y,z:0,facing}),look:(a,b)=>Math.atan2(b.y-a.y,b.x-a.x),
 story:(m,q,u,line)=>msg(m.s,line),
 issue:(m,q,type,pt,note)=>{
  if(!march(m,q,pt,type))return false;
  if(note)msg(m.s,note);return true;
 }
};
g.CampaignFieldBow={
 allows:(s,q,u,e)=>{const m=fieldBy.get(s);return (!m||(G.visible(s,e.q,e.u,q.team)&&coverShot(m,q,e)))&&(g.FieldArchers?.allowShot(m,q,u,e)??true);},
 prepare:(s,q,u,opp,v)=>g.FieldArchers?.prepare(fieldBy.get(s),q,u,opp,v),
 fire:(s,q,u,e)=>{
  const m=fieldBy.get(s);g.FieldArchers?.fire(m,q,u,e);
  if(m&&e?.q&&liveSeen(s,q,e.q.team)){
   if(s.time-(e.q.fieldFire?.at??-20)>2.5)e.q.fieldCheck=Math.min(e.q.fieldCheck??0,s.time);
   e.q.fieldFire={id:q.id,x:u.x,y:u.y,z:u.z,at:s.time};
  }
 },
 read:(m,q)=>g.FieldArchers?.read(m,q),
 enabled:(m,q,id)=>{
  if(!alive(q)||m.done||q.role!=='archers'||B.count(q)<1||q.ammo<=0)return false;
  return id!=='archer-volley'||(!q.bowVolley&&B.count(q)>=2&&q.ammo>=Math.min(C.ability.volley.minAmmo,Math.max(2,B.count(q)))&&m.s.time>=(q.bowVolleyAgain??0));
 }
};
// One field officer writer per squad. Scripted missions, direct orders and
// assigned support are higher authority. The native engine alone moves actors.
const liveSeen=(s,q,team)=>q.units.some(u=>u.hp>0&&G.visible(s,q,u,team));
const pikesFacing=(s,e,from)=>e.role==='spears'&&!e.brokenFormation&&
 F.brace(s,e,Math.abs(Math.atan2(Math.sin(Math.atan2(from.y-e.y,from.x-e.x)-e.face),
  Math.cos(Math.atan2(from.y-e.y,from.x-e.x)-e.face)))<1.1);
const lead=(q)=>q.units.find(u=>u.i===0&&u.hp>0)??(q.fieldDeputy?.hp>0?q.fieldDeputy:null);
const point=(x,y)=>({x,y,z:0});
function officerReport(m,q,line){
 if(q.team!=='blue'||!lead(q)||m.s.time<(q.fieldReportAt??-1))return;
 q.fieldReportAt=m.s.time+3.2;msg(m.s,q.name+' · '+line);
}
function exposure(s,from,p){
 // Ignore brush here. Count protected footprint points only if solid geometry
 // actually interrupts the native shot ray from the reported direction.
 return [[0,0],[-7,0],[7,0],[0,-7],[0,7]].reduce((sum,[x,y])=>
  sum+Number(G.reach(s,from,point(p.x+x,p.y+y),true,true)),0);
}
function physicalCover(m,q,fire,goal){
 const s=m.s,open=exposure(s,fire,q);
 if(open<3)return null;
 const other=s.squads.filter(a=>a!==q&&a.team===q.team&&alive(a));
 const seen=s.squads.filter(a=>a.team!==q.team&&alive(a)&&d(a,q)<140&&liveSeen(s,a,q.team));
 let best=null;
 for(const rad of [27,46,68])for(let i=0;i<12;i++){
  const a=i*Math.PI/6,p=point(q.x+rad*Math.cos(a),q.y+rad*Math.sin(a));
  if(goal&&d(p,goal)>d(q,goal)+34||exposure(s,fire,p)>1||
     ![[0,0],[-9,0],[9,0],[0,-9],[0,9]].every(([x,y])=>walkable(q,point(p.x+x,p.y+y)))||
     other.some(a=>d(a.fieldTactic?.spot??a,p)<27)||seen.some(a=>d(a,p)<24))continue;
  // Only direct, clear refuge hops. Never order a long route through danger.
  if(!T.direct(q,q,p,5))continue;
  const mid=point((q.x+p.x)/2,(q.y+p.y)/2);
  const score=(open-exposure(s,fire,p))*15-rad*.24-exposure(s,fire,mid)*3-(goal?d(p,goal)*.08:0);
  if(!best||score>best.score)best={p,score};
 }
 return best?.p??null;
}
function inChargeLanes(s,q,p,enemies){
 return enemies.some(e=>d(p,e)<53&&pikesFacing(s,e,p));
}
function safeRide(s,q,p,foes,radius=35){
 return [0.3,0.6,1].every(k=>{
  const c=point(q.x+(p.x-q.x)*k,q.y+(p.y-q.y)*k);
  return foes.every(e=>d(c,e)>radius&&!pikesFacingWithin(s,e,c));
 });
}
function pikesFacingWithin(s,e,p){
 return d(e,p)<58&&pikesFacing(s,e,p);
}
function disengageHorse(m,q){
 const s=m.s,now=s.time;
 if(now<(q.fieldDisengageUntil??0))return true;
 if(now<(q.fieldHorseCheck??0))return false;
 q.fieldHorseCheck=now+.38;
 const foes=available(s,q.team==='blue'?'red':'blue').filter(e=>d(e,q)<62&&liveSeen(s,e,q.team));
 const close=foes.sort((a,b)=>d(q,a)-d(q,b))[0];
 if(!close)return false;
 const danger=foes.some(e=>pikesFacingWithin(s,e,q))||
  (d(q,close)<35&&(q.morale<74||B.count(q)<=3||B.count(close)>B.count(q)+1));
 if(!danger)return false;
 const behind=Math.atan2(q.y-close.y,q.x-close.x);
 for(const k of [0,.55,-.55,1.0,-1.0]){
  const p=point(q.x+Math.cos(behind+k)*50,q.y+Math.sin(behind+k)*50);
  if(!walkable(q,p)||!T.direct(q,q,p,4)||foes.some(e=>d(e,p)<d(e,q)+7))continue;
  if(march(m,q,p,'RETREAT')){
   q.fieldDisengageUntil=now+5;q.fieldCheck=now+1.35;
   officerReport(m,q,'breaking contact to reform.');return true;
  }
 }
 return false;
}
function delegatedTask(m,q,allies,foes){
 const s=m.s,o=m.special,foot=['swords','spears'].includes(q.role);
 if(!o||!foot)return null;
 if(o.type==='linked'){
  if(q.role==='spears'&&allies.some(a=>a.role==='swords'&&(a.fieldIntent||d(a,o.zones[0].pt)<o.zones[0].r))){
   const cost=z=>d(q,z.pt)+foes.reduce((n,e)=>n+(d(e,z.pt)<z.r*1.4?B.count(e)*11:0),0);
   const prior=o.zones.find(z=>z.name===q.fieldSide);
   const [a,b]=o.zones.slice(1).sort((a,b)=>cost(a)-cost(b));
   const side=prior&&cost(prior)<cost(a)+52?prior:a;
   q.fieldSide=side.name;return {pt:side.pt,type:'ATTACK_MOVE',label:'taking '+side.name+' to link it with the crossroads'};
  }
  return {pt:o.zones[0].pt,type:'ATTACK_MOVE',label:'taking the crossroads'};
 }
 if(o.type==='dispatch'&&m.objective===2){
  if(o.dispatch.pickup?.q===q.id)return {pt:m.goals[2].pt,type:'RETREAT',label:'withdrawing with the dispatch'};
  if(!o.dispatch.pickup)return {pt:o.dispatch.cache,type:'ATTACK_MOVE',label:'moving to recover the dropped dispatch'};
 }
 return null;
}
function delegated(m,q,goal){
 const s=m.s,now=s.time,angle=q.team==='blue'?0:Math.PI;
 const allies=available(s,q.team).filter(a=>a!==q),foes=available(s,q.team==='blue'?'red':'blue').filter(a=>liveSeen(s,a,q.team));
 const here=m.goals[m.objective];
 const front=allies.filter(a=>['swords','spears'].includes(a.role)).sort((a,b)=>d(a,goal)-d(b,goal))[0];
 const contested=front&&foes.some(e=>d(e,front)<49);
 const target=foes.filter(e=>d(e,goal)<135).sort((a,b)=>d(a,q)-d(b,q))[0];
 const occupied=p=>allies.some(a=>d(a.follow?.goal??a,p)<25);
 const task=delegatedTask(m,q,allies,foes);
 if(task){
  if(d(q,task.pt)>15&&(!q.follow?.goal||d(q.follow.goal,task.pt)>13)&&march(m,q,task.pt,task.type)){
   q.fieldCheck=now+3.4;officerReport(m,q,task.label+'.');
  }
  return;
 }
 const candidates=[];
 const offer=(p,type,score,why,facing)=>{
  if(!walkable(q,p)||occupied(p)||d(q,p)<13)return;
  candidates.push({p,type,score,why,facing});
 };
 if(q.role==='archers'){
  const danger=foes.find(e=>e.role!=='archers'&&d(e,q)<56);
  for(const i of [0,1,-1]){
   const p=point((front??goal).x-Math.cos(angle)*57,(front??goal).y+37*i);
   if(danger&&d(p,danger)<d(q,danger)+12||!danger&&target&&!G.reach(s,p,target,true))continue;
   offer(p,'MOVE',(danger?72:40)-d(q,p)*.06,q.ammo?'moving to a clearer supporting position':'falling back behind the line; no arrows left',
    target&&Math.atan2(target.y-p.y,target.x-p.x));
  }
 }else if(q.role==='cavalry'){
  for(const i of [-1,1]){
   const base=target??goal,p=point(base.x-Math.cos(angle)*(contested?25:87),base.y+i*(contested?71:55));
   if(inChargeLanes(s,q,p,foes)||!T.direct(q,q,p,5)||!safeRide(s,q,p,foes,40))continue;
   offer(p,'MOVE',53-d(q,p)*.08+(contested?9:0),contested?'moving around the side of the objective':'screening the approach until the infantry reaches contact');
  }
  if(contested&&target&&d(q,target)<74&&Math.abs(q.y-target.y)>32&&B.count(target)<=B.count(q)+1&&T.direct(q,q,target,5)&&
    !inChargeLanes(s,q,target,foes)&&!pikesFacing(s,target,q)&&q.units.filter(u=>u.hp>0).length>=3){
   offer(target,'ATTACK_MOVE',66-d(q,target)*.06,'advancing from the flank');
  }
 }else {
  if(contested&&d(front,goal)<110){
   for(const side of [-1,1])offer(point(front.x-Math.cos(angle)*21,front.y+side*34),'ATTACK_MOVE',
    (front.morale<60?74:56)-d(q,front)*.12,'reinforcing '+front.name);
  }
  for(const side of [0,-1,1])offer(point(goal.x,goal.y+side*Math.min(here.r*.48,41)),'ATTACK_MOVE',49-d(q,goal)*.035,'advancing toward '+here.name);
 }
 candidates.sort((a,b)=>b.score-a.score);
 for(const c of candidates.slice(0,3)){
  if(q.follow?.goal&&d(q.follow.goal,c.p)<18)return;
  if(q.role==='cavalry'&&foes.some(e=>d(e,c.p)<38&&e!==target)&&c.type==='MOVE')continue;
  if(march(m,q,c.p,c.type)){
   if(c.facing!==undefined&&q.orders.length)q.orders.at(-1).params.facing=c.facing;
   q.fieldCheck=now+4.5;officerReport(m,q,c.why+'.');return;
  }
 }
}
function courseCorrect(m,q,assigned){
 const s=m.s,o=q.orders[0],route=q.follow;
 if(!route||o?.type!=='ATTACK_MOVE'||d(q,assigned)<16){q.fieldProgress=null;return false;}
 const prev=q.fieldProgress;
 if(!prev||d(prev,q)>13||d(prev.goal,assigned)>18){
  q.fieldProgress={x:q.x,y:q.y,at:s.time,goal:assigned};return false;
 }
 if(s.time-prev.at<4.2||s.time<(q.fieldRerouteAfter??0))return false;
 // The native attack-move can keep reselecting a nearby contact that is no
 // longer a fight. Reissue the same reachable route as a movement order so
 // the officer can make forward progress; native soldiers still defend.
 q.fieldProgress=null;q.fieldRerouteAfter=s.time+10;
 if(!march(m,q,assigned,'MOVE'))return false;
 q.follow.label='Passing a stalled approach';
 q.fieldCheck=s.time+3;
 officerReport(m,q,'moving through the stalled approach.');return true;
}
function officerStep(m){
 const s=m.s,now=s.time,goal=m.goals[m.objective].pt;
 for(const q of s.squads){
  if(!alive(q)||q.fieldStrict||q.fieldCover||q.fieldEscort||q.fieldGroup||q.fieldRegroup||
     q.fieldYielded||m.report?.reserve===q.id||m.roadParley?.retreat.has(q.id)||q.regroup||q.brokenFormation)continue;
  if(q.team==='blue'&&!q.fieldIntent)continue;
  if(q.team==='red'&&(m.roadParley||q.role==='archers'))continue;
  if(q.role==='cavalry'&&q.fieldIntent?.mode==='delegated'&&lead(q)&&disengageHorse(m,q))continue;
  const dispatchCarrier=q.fieldIntent?.mode==='delegated'&&m.special?.dispatch?.pickup?.q===q.id;
  if(q.contactRead?.engaged&&!dispatchCarrier)continue;
  if(now<(q.fieldCheck??0))continue;
  q.fieldCheck=now+1.25;
  const t=q.fieldTactic, fire=q.fieldFire, assigned=q.fieldIntent?.goal??goal;
  if(t){
   if(!t.arrived&&d(q,t.spot)<13&&exposure(s,t.fire,q)<=2){
    t.arrived=true;officerReport(m,q,'in cover from incoming arrows.');
   }
   const shooter=s.squads.find(e=>e.id===t.fire.id);
   const threat=alive(shooter)&&liveSeen(s,shooter,q.team)&&shooter.units.some(u=>
    u.hp>0&&G.visible(s,shooter,u,q.team)&&d(u,t.origin)<C.ranged.range&&G.reach(s,u,t.origin,true));
   const quiet=now-(fire?.at??t.at)>3.2;
   if((!t.arrived&&now-t.at>6)||(quiet&&(!threat||now-t.at>9))){
    const resumed=q.team==='red'||q.fieldIntent?.mode==='delegated'||d(q,assigned)<10||march(m,q,assigned,'ATTACK_MOVE');
    if(resumed){
     if(q.team==='blue'&&q.fieldIntent?.mode==='flexible'&&d(q,assigned)<10){
      q.follow=null;carry(s,q,'HOLD',{facing:q.face});
     }
     q.fieldTactic=null;q.fieldCoverAgain=now+7;
     if(q.team==='red'){q.aiPlan=null;q.aiAt=0;}
     else if(q.fieldIntent?.mode==='flexible')officerReport(m,q,'returning to the advance.');
    }
   }
   continue;
  }
  if(lead(q)&&fire&&now-fire.at<2.1&&now>=(q.fieldCoverAgain??0)&&['swords','spears'].includes(q.role)&&
     (q.team==='red'||q.fieldIntent?.mode==='delegated'||d(q,assigned)>17)){
   const cover=physicalCover(m,q,fire,assigned);
   if(cover){
    const origin=point(q.x,q.y);
    if(march(m,q,cover,'MOVE')){
     q.fieldTactic={spot:cover,origin,fire:{...fire},at:now,arrived:false};
     q.follow.label='Moving into cover';continue;
    }
   }
  }
  if(q.team==='blue'&&lead(q)&&q.fieldIntent&&courseCorrect(m,q,q.follow?.goal??assigned))continue;
  if(q.fieldIntent?.mode==='delegated'&&lead(q))delegated(m,q,goal);
 }
}
function enemyCommand(m){
 const s=m.s,goal=m.goals[m.objective],now=s.time,rivals=available(s,'red').filter(q=>!m.roadParley?.retreat.has(q.id)),us=available(s,'blue');
 if(now<m.nextAI)return;m.nextAI=now+1.30;
 const visible=us.filter(a=>liveSeen(s,a,'red'));
 const mission=g.SuccessionField?.priorities(m,visible,rivals);
 // Character comes from existing campaign affiliation, not bonuses or roster size.
 const doctrine=m.roadParley?.policy==='sable'?{engage:76,reserve:.54,area:54}:
  m.roadParley?.policy==='venn'?{engage:134,reserve:.22,area:75}:{engage:103,reserve:.38,area:62};
 const set=(q,label,spot,type='ATTACK_MOVE')=>{
  if(q.aiPlan===label&&(q.aiAt??0)>now)return false;
  if(!march(m,q,closest(q,spot),type))return false;q.aiPlan=label;q.aiAt=now+5;return true;
 };
 for(const [i,q] of rivals.entries()){
  if(q.fieldTactic)continue;
  const close=visible.filter(a=>d(q,a)<180).sort((a,b)=>d(q,a)-d(q,b))[0];
  if(q.morale<45&&B.count(q)<=3&&q.role!=='cavalry'&&!g.CampaignDiscipline.holdRout(s,q)){
   const home=T.p(T.scene.red[i]||T.scene.red[0]);
   if(d(q,home)>20){if(set(q,'recover',home,'RETREAT'))msg(s,q.name+' falls back to reform.');continue;}
   if(q.brokenFormation)B.rally(s,q);
  }
  if(q.role==='archers'){
   if(close&&d(q,close)<78){
    const home=closest(q,T.p(T.scene.red[i]||T.scene.red[2]));
    set(q,'screen',home,'RETREAT');
   }else if(close&&q.ammo>25&&now>(q.actionUntil??0))B.active(s,q);
   continue;
  }
  if(q.contactRead?.engaged)continue;
  if(close&&d(q,close)<doctrine.engage&&T.direct(q,q,close)&&q.orders[0]?.params.target!==close.id&&
     !(q.role==='cavalry'&&pikesFacing(s,close,q))&&
     !(mission?.get(q)&&d(mission.get(q),close)>doctrine.area)){
   if(q.role==='spears'&&close.role==='cavalry'){F.set(s,q,'pike');B.active(s,q);}
   carry(s,q,'ATTACK',{target:close.id});q.aiPlan='engage';q.aiAt=now+2;
   continue;
  }
  const assigned=mission?.get(q);
  if(assigned){
   if(d(q,assigned)>22)set(q,'mission-'+Math.floor(assigned.x/28)+'-'+Math.floor(assigned.y/28),assigned);
   else if(q.orders[0]?.type!=='HOLD')carry(s,q,'HOLD',{facing:close?Math.atan2(close.y-q.y,close.x-q.x):q.face});
   continue;
  }
  // The first file contests. The reserve only commits if fighting is observed
  // or pressure has reached the objective; flank to its authored side if open.
  const front=rivals.find(a=>a.role==='swords');
  const atGoal=d(q,goal.pt)<goal.r*.75;
  const underThreat=m.progress>0||visible.some(a=>d(a,goal.pt)<goal.r*1.7);
  if(atGoal){if(q.orders[0]?.type!=='HOLD')carry(s,q,'HOLD',{facing:close?Math.atan2(close.y-q.y,close.x-q.x):q.face});continue;}
  if(q===front||m.progress>goal.hold*doctrine.reserve&&q.role!=='cavalry'){
   set(q,'contest-'+m.objective,goal.pt);
  }else if(underThreat&&(front?.contactRead?.engaged||m.progress>1.3)){
   const adj=Object.assign({},goal.pt,{x:goal.pt.x+(q.role==='cavalry'?48:18),y:goal.pt.y+(q.role==='cavalry'?42:-35)});
   set(q,'support-'+m.objective,adj);
  }
 }
}
function turnAtCrossing(m){
 if(!m.incident||m.betrayal||m.s.time<2)return;
 const s=m.s,q=s.squads.find(g=>g.id==='blue-bows'), i=m.incident;
 if(!q?.units?.some(u=>u.hp>0)||!q.units.some(u=>i.members.some(p=>p.slot===u.companySlot&&p.name===u.name)))return;
 const pos={x:q.x,y:q.y};
 m.betrayal={mode:i.mode,rival:i.rival,resolved:true,supplyLost:i.mode==='turn'?1:0};
 if(i.mode==='desert'){
  q.units=[];q.n=0;q.orders=[];q.follow=null;q.departed=true;
  msg(s,'The Longbows crossed to '+i.rival+' and left the field. They did not fire.');
 }else{
  const horse=s.squads.find(p=>p.id==='blue-horse');
  if(horse?.units?.some(u=>u.hp>0)){horse.morale=Math.max(15,horse.morale-18);horse.moveBoostUntil=0;horse.fieldUrgency=1;}
  const held=q.units, count=q.n;
  const enemy={...q,id:'red-turncoat-bows',name:'Defected Longbows',team:'red',units:held,n:count,orders:[],path:[],travel:null,
   follow:null,engaging:null,coveredUntil:0,moving:false,archerManual:false,bowVolley:null,bowAim:null,fieldTrust:0,fieldDrill:0};
  enemy.ammo=Math.max(0,enemy.ammo-count);
  q.units=[];q.n=0;q.orders=[];q.follow=null;q.departed=true;
  s.squads.push(enemy);
  const aim=horse??s.squads.find(p=>p.id==='blue-line')??pos;
  B.issueOrder(s,enemy,{type:'HOLD',params:{facing:Math.atan2(aim.y-enemy.y,aim.x-enemy.x)}});
  m.turnCue={at:s.time,from:pos,to:{x:aim.x,y:aim.y}};
  msg(s,'The Longbows fired on the baggage and changed sides. Supplies damaged.');
 }
 m.record.ready=s.squads.filter(p=>p.team==='blue').reduce((n,p)=>n+p.n,0);
 mark(m,i.mode==='turn'?'The Longbows defied Rowan · hostile':'The Longbows walked out · no shots fired',pos);
}
function roadEscape(m,q){
 const opposing=available(m.s,'blue');
 const exits=[[1330,578],[1320,278],[1285,449],T.scene.red[3]].filter(Boolean);
 for(const a of exits){
  const end=closest(q,T.p(a));if(!end||d(q,end)<18||opposing.some(p=>d(p,end)<50))continue;
  if(T.path(q,q,end)?.length)return end;
 }
 return null;
}
function roadSurvivors(m){
 const p=m.roadParley;
 return p.counted.map(id=>m.s.squads.find(q=>q.id===id)).filter(q=>q&&B.count(q)>0&&!q.departed);
}
function removeFleeing(q){
 const survivors=B.count(q);
 q.units=q.units.filter(u=>u.hp<=0);q.n=q.units.length;q.orders=[];q.departed=true;q.follow=null;q.moving=false;
 return survivors;
}
function readRoadMorale(m){
 const p=m.roadParley;if(!p||m.done)return;
 for(const [id,end] of p.retreat){
  const q=m.s.squads.find(a=>a.id===id);
  if(!q||!B.count(q)||d(q,end)<23){if(q&&!q.departed)removeFleeing(q);p.retreat.delete(id);}
 }
 if(p.status!=='ready'||m.s.time<p.nextCheck||!available(m.s,'blue').length)return;
 p.nextCheck=m.s.time+.45;
 const rivals=roadSurvivors(m);if(!rivals.length)return;
 const leader=m.s.squads.find(a=>a.id===p.leaderId)?.units.find(u=>u.i===0);
 const loss=(p.startCount-rivals.reduce((n,q)=>n+B.count(q),0))/Math.max(1,p.startCount);
 const ridge=p.policy==='briar',early=['venn','road-levy'].includes(p.policy)||ridge, house=p.policy==='house', grey=p.policy==='sable';
 const near=p.reputation==='spared'?-.05:p.reputation==='pressed'?.12:0;
 const leverage=m.special?.type==='escort'?(m.special.wagon?.i>=6):m.special?.type==='dispatch'?m.objective>0:m.progress>=(m.goals[m.objective]?.hold??10)*.65;
 // End the local fight as a single patrol. Native per-file morale must not
 // send a quarter of one file running before the patrol has actually broken.
 const fighters=early?rivals.flatMap(q=>q.units.filter(u=>u.hp>0)):[];
 const engaged=fighters.filter(u=>available(m.s,'blue').some(q=>q.units.some(v=>v.hp>0&&d(u,v)<24)));
 const nearby=engaged.length?available(m.s,'blue').flatMap(q=>q.units).filter(v=>v.hp>0&&engaged.some(u=>d(u,v)<34)).length:0;
 const overwhelmed=engaged.length>=Math.ceil(fighters.length/2)&&nearby>=Math.ceil(fighters.length*1.8);
 if(early){if(overwhelmed)p.pressureSince??=m.s.time;else p.pressureSince=null;}
 const cause=early?(!leader||leader.hp<=0?'leader-down':loss>=(ridge?.35:.30)?'patrol-loss':
  ridge&&leader.hp<=leader.roadStartingHP*.70?'leader-wounded':!ridge&&p.pressureSince!=null&&m.s.time-p.pressureSince>=2.7?'overwhelmed':null):null;
 const trigger=early?!!cause:
   house?(loss>=.575||!leader||leader.hp<=0):
   grey?(loss>=.40+near||leverage):
   (loss>=.48+near||leverage);
 if(!trigger)return;
 const positions=rivals.filter(q=>!p.retreat.has(q.id)).map(q=>[q,roadEscape(m,q)]);
 const escape=positions.filter(([,dest])=>dest);
 if(early||((grey||p.policy==='crossing-levy')&&p.reputation!=='pressed')){
  if(escape.length!==rivals.length&&!ridge)return; // Cornered troops cannot promise a clear road.
  p.status='offered';p.at=m.s.time;p.cause=cause;p.leaderAlive=!!(leader?.hp>0&&m.s.squads.find(q=>q.id===p.leaderId)?.rout!==true);
  mark(m,'White cloth · the rival asks to withdraw',rivals[0]);
  return;
 }
 if(!escape.length)return;
 for(const [q,dest] of escape){
  if(march(m,q,dest,'RETREAT'))p.retreat.set(q.id,dest);
 }
 if(p.retreat.size){mark(m,house?'The garrison falls back in order':grey?'The mercenaries cut their losses':'The levy breaks for the road',escape[0][0]);}
 // Remain eligible for trapped files to withdraw if a path opens later.
 p.nextCheck=m.s.time+1.25;
}
function answerRoadParley(m,reply){
 const p=m.roadParley;
 if(m.done||p?.status!=='offered'||!['spared','disarmed','guarded','pressed'].includes(reply))return false;
 p.status=reply;p.survivors=roadSurvivors(m).reduce((n,q)=>n+B.count(q),0);
 if(reply==='pressed'){
  mark(m,'Terms refused. The rival fights on.',roadSurvivors(m)[0]);
  return true;
 }
 const rivals=roadSurvivors(m);
 const early=['venn','road-levy','briar'].includes(p.policy);
 for(const q of rivals)removeFleeing(q);
 if(early){
  m.s.projectiles.length=0; // The battle stops; only the escort remains.
  if(reply==='guarded')for(const q of available(m.s,'blue'))carry(m.s,q,'HOLD',{facing:q.face});
 }
 mark(m,reply==='spared'?'Safe passage granted':reply==='disarmed'?'Patrol disarmed and released':'The patrol clears the road while your line holds',rivals[0]);
 if(early&&!m.special)finish(m,'won','The hired watch cleared the road under terms');
 return true;
}
function friendlyEscape(m,q){
 const foe=available(m.s,'red');
 const exits=[...T.scene.blue].reverse();
 for(const end of exits){
  const dest=closest(q,T.p(end));
  if(dest&&d(q,dest)>24&&!foe.some(f=>d(f,dest)<36)&&T.path(q,q,dest)?.length)return dest;
 }
 return null;
}
function readPlayerBreak(m){
 const b=m.playerBreak;if(!b||b.pending||m.done||m.s.time<b.next||m.roadParley?.status==='offered')return;
 const s=m.s,us=available(s,'blue'),foes=available(s,'red');b.next=s.time+.38;
 for(const q of us){
  if(b.seen.has(q.id)||m.incident&&q.fieldRole==='bows')continue;
  const origin=q.fieldOrigin??'core', base=({core:.60,hire:.40,loan:.30})[origin]??.60;
  const limit=Math.max(.20,Math.min(.72,base+(b.bond-5)*.015+(q.morale<35?-.06:0)));
  const downs=q.units.filter(u=>u.hp<=0).length, severe=q.units.filter(u=>u.hp<=0||u.hp<=(u.fieldMaxHp||C.health.soldier)*.40).length;
  const flank=Boolean(q.contactRead?.flank||q.moraleFlankUntil>s.time);
  const underPressure=foes.some(r=>d(q,r)<100);
  const isolated=origin==='hire'&&underPressure&&!us.some(a=>a!==q&&a.fieldOrigin==='core'&&d(q,a)<117);
  if(downs/Math.max(1,q.n)<limit&&!(origin==='core'&&severe>=2)&&!isolated&&!(origin==='loan'&&flank))continue;
  const end=friendlyEscape(m,q),canYield=Boolean(end||underPressure&&m.roadParley?.reputation!=='pressed');
  if(!end&&!canYield)continue;
  const rook=us.some(a=>a.units.some(u=>u.name==='Rook'&&u.hp>0));
  const lead=q.units.find(u=>u.i===0&&u.hp>0)??q.fieldDeputy;
  b.pending={id:q.id,name:q.name,origin,end,canYield,flank,by:rook?'Rook':lead?.hp>0?lead.name:'Squad runner'};
  b.seen.add(q.id);
  return;
 }
}
function answerPlayerBreak(m,reply){
 const b=m.playerBreak,p=b?.pending,q=m.s.squads.find(a=>a.id===p?.id);
 if(!q||!alive(q)||m.done||!['cover','yield','tighten','hold'].includes(reply))return false;
 q.fieldIntent=null;q.fieldTactic=null;q.fieldStrict=true;
 const s=m.s, allies=available(s,'blue'), yielded=[];
 let notice=false;
 if(reply==='cover'){
  if(!p.end)return false;
  const screen={x:q.x,y:q.y,z:0};
  if(!march(m,q,p.end,'RETREAT'))return false;
  const core=allies.filter(a=>a!==q&&a.fieldOrigin==='core').sort((a,c)=>d(a,q)-d(c,q))[0];
  if(core){
   const stand=closest(core,{x:(core.x+screen.x)/2,y:(core.y+screen.y)/2,z:0});
   if(stand)march(m,core,stand,'MOVE');
   if(F.eligible(core,'guard'))F.set(s,core,'guard');
  }
  q.morale=Math.min(100,q.morale+8);
 }else if(reply==='yield'){
  if(!p.canYield)return false;
  for(const u of q.units.filter(u=>u.hp>0&&u.companySlot)){yielded.push(u.companySlot);b.yielded.push(fieldUnit(u));}
  removeFleeing(q);q.fieldYielded=true;
 }else if(reply==='tighten'){
  for(const guard of allies){
   if(F.eligible(guard,'guard'))F.set(s,guard,'guard');
   else if(F.eligible(guard,'pike'))F.set(s,guard,'pike');
   carry(s,guard,'HOLD',{facing:guard.face});guard.fieldUrgency=.74;guard.moveBoostUntil=s.time+5;
   guard.morale=Math.min(100,guard.morale+8);
  }
 }else{
  carry(s,q,'HOLD',{facing:q.face});
  notice=q.morale<38||q.units.filter(u=>u.hp<=0).length>=q.n*.56;
  q.morale=Math.max(0,notice?C.morale.breaks-1:q.morale-6);
 }
 mark(m,q.name+' · '+({cover:'Pullback covered',yield:'Left the field to regroup',tighten:'Line tightened',hold:notice?'Ordered to hold; breaking':'Ordered to hold'})[reply],q);
 b.results.push({id:q.id,role:q.fieldRole??roleKey[q.role],reply,origin:p.origin,yielded,notice});
 stopCover(m,q,false);clearAssignment(m,q);
 b.pending=null;b.next=s.time+2.4;
 return true;
}
function next(m,dt){
 if(m.done||m.mode!=='running'||m.roadParley?.status==='offered'||m.playerBreak?.pending)return;
 const s=m.s;turnAtCrossing(m);enemyCommand(m);advanceGroups(m);advanceRegroup(m);coverStep(m);officerStep(m);g.FieldArchers?.tick(m,archerApi);const goal=m.goals[m.objective];
 if(m.special?.type==='escort'){
  const w=m.special.wagon, aim=m.special.road[w.i];
  for(const q of available(s,'blue'))if(q.fieldEscort&&aim&&!q.contactRead?.engaged&&s.time>=(q.fieldEscortAt||0)){
   const dist=d(w,aim)||1, lead=Math.min(30,dist);
   const pt=closest(q,{x:w.x+(aim.x-w.x)/dist*lead,y:w.y+(aim.y-w.y)/dist*lead,z:0});
   if(d(q,pt)>10&&march(m,q,pt,'ATTACK_MOVE'))q.follow.label='Escort wagon';
   q.fieldEscortAt=s.time+1.3;
  }
 }
 for(const q of s.squads)if(q.moveBoostUntil<s.time)q.fieldUrgency=1;
 const prior=new Map();for(const q of s.squads)for(const u of q.units)prior.set(u,[u.x,u.y,u.hp]);
 B.step(s,dt);
 for(const q of s.squads){
  for(const u of q.units){
   const [x,y,hp]=prior.get(u),len=Math.hypot(u.x-x,u.y-y);
   if(q.team==='blue'&&(u.i===0||u.fieldInjuryStreak>=2||u===q.fieldDeputy)&&hp>0&&u.hp<=0)mark(m,u.name+' went down',u);
   u.fieldGait=((u.fieldGait??0)+len*.28)%(Math.PI*2);
   u.fieldSpeed=(u.fieldSpeed??0)*.70+len/Math.max(.001,dt)*.30;
  }
  if(q.follow&&q.orders.length){
   const curr=q.orders[0];
   const n=q.follow.path.findIndex(a=>a.x===curr.params.x&&a.y===curr.params.y);
   if(n>=0)q.follow.idx=n;
   if(curr.status==='done'&&q.orders.length===1){q.follow=null;if(q.role==='archers'&&!q.fieldCover)q.playerUntil=s.time;}
  }
 }
 readRoadMorale(m);if(m.done||m.roadParley?.status==='offered')return;
 readPlayerBreak(m);if(m.playerBreak?.pending)return;
 const us=available(s,'blue'),them=available(s,'red'),body=(qq)=>qq.reduce((a,q)=>a+q.units.filter(u=>u.hp>0&&d(u,goal.pt)<=goal.r).length,0);
 if(m.special){
  const priorStatus=m.special.wagon?.status, victory=g.SuccessionField.update(m,dt,us,them,msg);
  const w=m.special.wagon;
  if(w&&priorStatus!==w.status){
   if(w.blockedAt)mark(m,'Wagon stopped: route contested',w.blockedAt);
   else if(priorStatus==='Waiting: route contested')mark(m,'Route open again',w);
  }
  m.bestHold=Math.max(m.bestHold,m.progress);
  if(victory)return finish(m,'won',victory);
  if(!us.length||s.failed)return finish(m,'lost','The company broke');
  if(s.time>=m.limit)return finish(m,'lost','The objective was not secured before relief');
  return;
 }
 if(m.war==='Ambush'){
  const remaining=them.reduce((n,q)=>n+B.count(q),0);
  m.progress=1-remaining/Math.max(1,m.roadParley.startCount);
  if(us.length&&!remaining)return finish(m,'won','The road patrol broke');
  if(!us.length||s.failed)return finish(m,'lost','The company broke');
  if(s.time>=m.limit)return finish(m,'lost','The patrol kept the road until relief arrived');
  return;
 }
 const blue=body(us),red=body(them);m.occupancy={blue,red};
 if(blue>=2&&blue>red)m.progress=Math.min(goal.hold,m.progress+dt);
 else if(!blue||red>blue)m.progress=Math.max(0,m.progress-dt*.65);
 m.bestHold=Math.max(m.bestHold,m.progress);
 if(m.progress>=goal.hold){
  if(m.roadParley?.policy==='briar'&&m.roadParley.status==='pressed'&&them.length)return;
  if(m.objective+1<m.goals.length){
   msg(s,goal.name+' secured. Next: '+m.goals[m.objective+1].name+'.');
   m.objective+=1;m.progress=0;m.bestHold=0;
  }else return finish(m,'won',goal.name+' secured');
 }
 if(!us.length||s.failed)return finish(m,'lost','The company broke');
 if(s.time>=m.limit)return finish(m,'lost','The objective was not secured before relief');
}
function finish(m,outcome,reason){
 const fallen=team=>m.s.squads.filter(q=>q.team===team).reduce((n,q)=>n+q.units.filter(u=>u.hp<=0).length,0);
 m.done={outcome,reason,elapsedSeconds:+m.s.time.toFixed(3),objectives:{stages:m.objective+(outcome==='won'?1:0),total:m.goals.length,
  bestHoldSeconds:+m.bestHold.toFixed(2),lastObjective:m.goals[m.objective].name,...(g.SuccessionField?.evidence(m)||{}),...(m.war==='Ambush'?{mode:'ambush',patrolBroken:outcome==='won'}:{})},casualties:{company:fallen('blue'),rival:fallen('red')}};
 if(m.betrayal)m.done.betrayal={...m.betrayal};
 if(['spared','disarmed','guarded','pressed'].includes(m.roadParley?.status)){
  const p=m.roadParley;m.done.objectives.roadParley={reply:p.status,survivors:p.survivors,leaderAlive:p.leaderAlive,opponent:p.policy};
 }

 if(m.playerBreak){
  if(m.s.squads.some(q=>q.fieldOrigin==='loan'))m.done.loanDeployed=true;
  const rows=m.playerBreak.results.map(({id,...r})=>({...r,loanLost:r.origin==='loan'&&r.reply==='hold'&&!B.count(m.s.squads.find(q=>q.id===id))}));
  if(rows.length)m.done.squadBreaks=rows;
 }
 if(m.record.company)m.done.personnel=personnel(m);
 m.mode='ended';m.s.mode='ended';m.s.won=outcome==='won';m.s.failed=!m.s.won;msg(m.s,reason+'.');
}
g.CampaignField={answerRoadParley,answerPlayerBreak,make,issue,groupMove,next,march,available,describe,unitActions,muster,assignMuster,coverTarget,commit,withdraw:m=>{if(!m.done&&m.mode==='running')finish(m,'lost','You ordered the company to withdraw');}};
})(typeof window==='undefined'?globalThis:window);
