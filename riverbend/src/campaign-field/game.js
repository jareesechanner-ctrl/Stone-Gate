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
const fieldBy=new WeakMap();
const available=(s,team)=>s.squads.filter(q=>q.team===team&&alive(q));
const msg=(s,line)=>B.say(s,line);
const closest=(q,pt)=>T.media(q,pt.x,pt.y)?pt:T.closest(q,pt);
const describe=(s,q)=>q.rout?'Routed':q.brokenFormation?'Reforming':q.contactRead?.engaged?'Fighting':q.follow?.label||title[q.orders[0]?.type]||'Waiting';
const states=new Set(['ready','wounded','dead','departed','regrouping']);
const level=n=>Number.isFinite(n)?Math.max(0,Math.min(6,n)):0;
function deployCompany(s,company,{hire,charter}){
 const prior=new Map();
 for(const p of company?.roster??[]){
  if(typeof p?.slot!=='string'||!/^(line|pikes|bows|horse):[0-7]$/.test(p.slot)||prior.has(p.slot)||!states.has(p.state))continue;
  prior.set(p.slot,p);
 }
 const trust=level(company?.trust),drill=level(company?.drill);
 const records={company:Boolean(company),trust,drill,unavailable:0,ready:0,hire:false,charter:false};
 for(const q of s.squads.filter(a=>a.team==='blue')){
  const role=q.id.slice(5),extra=(role==='bows'&&hire)||(role==='pikes'&&charter);
  const indexes=new Set(q.units.map(u=>u.i));
  for(const slot of prior.keys())if(slot.startsWith(role+':'))indexes.add(Number(slot.at(-1)));
  if(extra)indexes.add(6);
  if(company?.departedRoles?.includes(role)){
   q.rosterTotal=indexes.size;q.campWounded=0;q.campDead=0;q.departed=true;q.units=[];q.n=0;
   records.unavailable+=indexes.size;continue;
  }
  const template=q.units.at(-1),actual=[];
  q.rosterTotal=indexes.size;q.campWounded=0;q.campDead=0;
  q.fieldTrust=trust;q.fieldDrill=drill;
  for(const i of [...indexes].sort((a,b)=>a-b)){
   const slot=role+':'+i,existing=prior.get(slot);
   if(existing&&existing.state!=='ready'){
    if(existing.state==='dead')q.campDead++;else if(existing.state==='wounded')q.campWounded++;
    records.unavailable++;continue;
   }
   const known=q.units.find(u=>u.i===i);
   const unit=known??{...template,i,hp:i===0?C.health.officer:C.health.soldier,cd:i*.04};
   unit.companySlot=slot;unit.fieldOrigin=existing?.origin==='hire'||!existing&&extra&&i===6?'hire':'core';
   const roleName=({line:'Warden',pikes:'Pike Guard',bows:'Longbow',horse:'Rider'})[role]??q.name;
   const contracted=role==='bows'?'Contract Longbow':'Charter Pikeman';
   const label=typeof existing?.name==='string'?existing.name.trim().slice(0,60):'';
   unit.name=label||(company?(i===0?q.name+' Officer':i>=6&&['bows','pikes'].includes(role)?contracted:roleName+' '+(i+1)):unit.name);
   unit.fieldMaxHp=unit.hp;unit.fieldInjuryStreak=existing?.injuryStreak||0;actual.push(unit);
   if(extra&&i===6)records[role==='bows'?'hire':'charter']=true;
  }
  q.units=actual;q.n=actual.length;records.ready+=actual.length;
 }
 return records;
}
function fieldUnit(u){
 return {slot:u.companySlot,name:u.name,state:u.hp<=0?'dead':u.hp<=u.fieldMaxHp*.4?'wounded':'ready'};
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
 settle:q=>1-.04*(q?.fieldDrill??0)
};
function make(stance='cautious',prep='',orders={}){
 const s=B.fresh(345011,'assault');
 const chapter=['succession','claim'].includes(orders?.chapter)?orders.chapter:null;
 const hero=chapter&&['mara','edwin'].includes(orders.hero)?orders.hero:null;
 const investment=chapter&&['train','hire'].includes(orders.investment)?orders.investment:null;
 const company=Array.isArray(orders?.company?.roster)?orders.company:null;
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
 if(company)playerOrigins(s,orders);
 const contract=T.id==='millbrook'&&orders?.contract?.escort===true?orders.contract:null;
 const special=chapter||contract?g.SuccessionField?.create():null;
 const regional=chapter==='succession'&&Number.isSafeInteger(orders?.regional?.penalty)?orders.regional:null;
 const game={s,record,contract,regional,battleNotes:[],noteId:0,reserves:[],heroActive:!!(hero&&officer),scenario:'field',policy:'reactive',special,chapter,hero,investment,drilled,mode:'ready',objective:0,progress:0,bestHold:0,stance,prep:s.campaignPrep,limit:T.scene.limit+(s.campaignPrep==='charter'?18:0)+(contract?.time===9?9:0)-(regional?.penalty===8?8:0),nextAI:0,done:null,goals:(T.scene.goals||[{name:T.scene.goal,at:T.scene.target,hold:T.scene.hold}]).map(a=>({name:a.name,hold:a.hold,pt:T.p(a.at),r:a.at[2]*T.S})),id:T.id,team:'blue'};
 if(incident)game.incident=incident;
 if(company)game.playerBreak={pending:null,seen:new Set(),results:[],yielded:[],next:1.2,bond:Number.isFinite(orders.companyBond)?orders.companyBond:5};
 const early=!chapter&&(orders?.chapterOne===true||!!contract)&&['millbrook','oakenshield'].includes(T.id);
 const policy=early?(T.id==='millbrook'?'venn':'road-levy'):chapter==='succession'?(orders?.regional?.owner==='grey'?'sable':'house'):chapter==='claim'?'crossing-levy':null;
 if(policy){
  const foes=s.squads.filter(q=>q.team==='red'),chief=foes.find(q=>q.id==='red-line');
  if(early&&chief){
   const wing=foes.find(q=>q.id===(T.id==='millbrook'?'red-horse':'red-pikes'));
   for(const q of foes){
    const limit=q===chief||q===wing?4:0;
    q.units=q.units.slice(0,limit);q.n=q.units.length;q.departed=!limit;
    if(limit){q.lightPatrol=true;q.roadCloth=q.role!=='cavalry';q.morale=68;if(q.role==='cavalry')q.fieldUrgency=.84;}
   }
   chief.name=T.id==='millbrook'?'Venn’s foragers':'Oakenshield road levy';
   if(wing)wing.name=T.id==='millbrook'?'Tired outriders':'Hired road watch';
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
 msg(s,'Deployments are set. Plan orders before opening the battle, or begin immediately.');
 return game;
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
function march(m,q,goal,type='MOVE',target=null){
 const s=m.s;
 if(m.done||!alive(q)||!Number.isFinite(goal.x)||!Number.isFinite(goal.y))return false;
 const path=T.path(q,q,goal);
 if(!path?.length)return false;
 q.follow={label:target?'Attack '+target.name:title[type]||'March',goal,path,idx:0,target:target?.id};
 const rate=q.moveBoostUntil>s.time?B.pace(q):undefined;
 const first=carry(s,q,type,{key:'field',...path[0],pace:rate});
 if(first)for(let i=1;i<path.length;i++)carry(s,q,type,{key:'field',...path[i],pace:rate},true);
 return first;
}
function nativeIssue(m,id,action,pt){
 const s=m.s,q=s.squads.find(a=>a.team==='blue'&&a.id===id);
 const fail=(line)=>{msg(s,line);return false;};
 if(!alive(q)||m.done)return false;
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
 if(done&&['Move','Retreat','Advance','Hold','Attack','Escort caravan'].includes(action)&&m.report){
  const q=m.s.squads.find(a=>a.id===id);
  if(m.report.reserve===id)m.report.reserve=null;
  g.RiverFallback?.track(m.report,m.s,q,action,q.follow?.goal,q.follow?.path,B.pace(q));
 }
 return done;
}
const archerApi={
 available:alive,dist:d,norm:(x,y)=>{const n=Math.hypot(x,y)||1;return [x/n,y/n];},
 point:(x,y,facing)=>({key:'field',x,y,z:0,facing}),look:(a,b)=>Math.atan2(b.y-a.y,b.x-a.x),
 story:(m,q,u,line)=>msg(m.s,line),
 issue:(m,q,type,pt,note)=>{
  if(!march(m,q,pt,type))return false;
  if(note)msg(m.s,note);return true;
 }
};
g.CampaignFieldBow={
 allows:(s,q,u,e)=>g.FieldArchers?.allowShot(fieldBy.get(s),q,u,e)??true,
 prepare:(s,q,u,opp,v)=>g.FieldArchers?.prepare(fieldBy.get(s),q,u,opp,v),
 fire:(s,q,u,e)=>g.FieldArchers?.fire(fieldBy.get(s),q,u,e),
 read:(m,q)=>g.FieldArchers?.read(m,q),
 enabled:(m,q,id)=>{
  if(!alive(q)||m.done||q.role!=='archers'||B.count(q)<1||q.ammo<=0)return false;
  return id!=='archer-volley'||(!q.bowVolley&&B.count(q)>=2&&q.ammo>=Math.min(C.ability.volley.minAmmo,Math.max(2,B.count(q)))&&m.s.time>=(q.bowVolleyAgain??0));
 }
};
function enemyCommand(m){
 const s=m.s,goal=m.goals[m.objective],now=s.time,rivals=available(s,'red').filter(q=>!m.roadParley?.retreat.has(q.id)),us=available(s,'blue');
 if(now<m.nextAI)return;m.nextAI=now+1.30;
 const visible=us.filter(a=>G.visible(s,a,a,'red'));
 const mission=g.SuccessionField?.priorities(m,visible,rivals);
 const set=(q,label,spot,type='ATTACK_MOVE')=>{
  if(q.aiPlan===label&&(q.aiAt??0)>now)return false;
  if(!march(m,q,closest(q,spot),type))return false;q.aiPlan=label;q.aiAt=now+5;return true;
 };
 for(const [i,q] of rivals.entries()){
  const close=visible.filter(a=>d(q,a)<180).sort((a,b)=>d(q,a)-d(q,b))[0];
  if(q.morale<45&&B.count(q)<=3&&q.role!=='cavalry'){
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
  if(close&&d(q,close)<118&&T.direct(q,q,close)&&q.orders[0]?.params.target!==close.id){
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
  if(q===front||m.progress>goal.hold*.28&&q.role!=='cavalry'){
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
 const leaderHP=leader?.roadStartingHP??C.health.officer;
 const loss=(p.startCount-rivals.reduce((n,q)=>n+B.count(q),0))/Math.max(1,p.startCount);
 const early=['venn','road-levy'].includes(p.policy), house=p.policy==='house', grey=p.policy==='sable';
 const near=p.reputation==='spared'?-.05:p.reputation==='pressed'?.12:0;
 const leverage=m.special?.type==='escort'?(m.special.wagon?.i>=6):m.special?.type==='dispatch'?m.objective>0:m.progress>=(m.goals[m.objective]?.hold??10)*.65;
 const trigger=early?(loss>=.375||!leader||leader.hp<=leaderHP*.7):
   house?(loss>=.575||!leader||leader.hp<=0):
   grey?(loss>=.40+near||leverage):
   (loss>=.48+near||leverage);
 if(!trigger)return;
 const positions=rivals.filter(q=>!p.retreat.has(q.id)).map(q=>[q,roadEscape(m,q)]);
 const escape=positions.filter(([,dest])=>dest);
 if(early||((grey||p.policy==='crossing-levy')&&p.reputation!=='pressed')){
  if(escape.length!==rivals.length)return; // Cornered troops cannot promise a clear road.
  p.status='offered';p.at=m.s.time;p.leaderAlive=!!(leader?.hp>0&&m.s.squads.find(q=>q.id===p.leaderId)?.rout!==true);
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
 const early=['venn','road-levy'].includes(p.policy);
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
 b.pending=null;b.next=s.time+2.4;
 return true;
}
function next(m,dt){
 if(m.done||m.mode!=='running'||m.roadParley?.status==='offered'||m.playerBreak?.pending)return;
 const s=m.s;turnAtCrossing(m);enemyCommand(m);g.FieldArchers?.tick(m,archerApi);const goal=m.goals[m.objective];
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
   if(curr.status==='done'&&q.orders.length===1)q.follow=null;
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
 const blue=body(us),red=body(them);m.occupancy={blue,red};
 if(blue>=2&&blue>red)m.progress=Math.min(goal.hold,m.progress+dt);
 else if(!blue||red>blue)m.progress=Math.max(0,m.progress-dt*.65);
 m.bestHold=Math.max(m.bestHold,m.progress);
 if(m.progress>=goal.hold){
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
  bestHoldSeconds:+m.bestHold.toFixed(2),lastObjective:m.goals[m.objective].name,...(g.SuccessionField?.evidence(m)||{})},casualties:{company:fallen('blue'),rival:fallen('red')}};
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
g.CampaignField={answerRoadParley,answerPlayerBreak,make,issue,next,march,available,describe,unitActions,commit,withdraw:m=>{if(!m.done&&m.mode==='running')finish(m,'lost','You ordered the company to withdraw');}};
})(typeof window==='undefined'?globalThis:window);
