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
const states=new Set(['ready','wounded','dead','departed']);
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
   unit.companySlot=slot;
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
function personnel(s){
 return s.squads.filter(q=>q.team==='blue').flatMap(q=>q.units.map(u=>({
  slot:u.companySlot,name:u.name,state:u.hp<=0?'dead':u.hp<=u.fieldMaxHp*.4?'wounded':'ready'
 })));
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
 const contract=T.id==='millbrook'&&orders?.contract?.escort===true?orders.contract:null;
 const special=chapter||contract?g.SuccessionField?.create():null;
 const regional=chapter==='succession'&&Number.isSafeInteger(orders?.regional?.penalty)?orders.regional:null;
 const game={s,record,contract,regional,battleNotes:[],noteId:0,reserves:[],heroActive:!!(hero&&officer),scenario:'field',policy:'reactive',special,chapter,hero,investment,drilled,mode:'ready',objective:0,progress:0,bestHold:0,stance,prep:s.campaignPrep,limit:T.scene.limit+(s.campaignPrep==='charter'?18:0)+(contract?.time===9?9:0)-(regional?.penalty===8?8:0),nextAI:0,done:null,goals:(T.scene.goals||[{name:T.scene.goal,at:T.scene.target,hold:T.scene.hold}]).map(a=>({name:a.name,hold:a.hold,pt:T.p(a.at),r:a.at[2]*T.S})),id:T.id,team:'blue'};
 if(incident)game.incident=incident;
 if(special)game.goals=special.goals;
 fieldBy.set(s,game);
 for(const q of s.squads){
  const i=['line','pikes','bows','horse'].indexOf(q.id.split('-').at(-1));
  if(q.role==='archers')q.archerManual=true;
  const f=formation[i];F.set(s,q,f);const start=closest(q,{x:q.x,y:q.y,z:0});q.x=start.x;q.y=start.y;
  const front=T.p(T.scene.look);q.face=q.wanted=Math.atan2(front.y-start.y,front.x-start.x);
  if(q.team==='blue'&&stance==='cautious'&&i===2)q.ammo+=16;
  if(q.team==='blue'&&stance==='aggressive'){q.morale=100;q.moveBoostUntil=10;q.fieldUrgency=1.16;}
  for(const [j,u] of q.units.entries()){
   const {forward,side}=F.local(q,j,q.n),cs=Math.cos(q.face),sn=Math.sin(q.face);
   const pt=closest(q,{x:q.x+forward*cs-side*sn,y:q.y+forward*sn+side*cs,z:0});
   u.x=pt.x;u.y=pt.y;u.angle=q.face;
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
 if((!m.contract&&!m.incident)||!at||!Number.isFinite(at.x)||!Number.isFinite(at.y))return;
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
 const s=m.s,goal=m.goals[m.objective],now=s.time,rivals=available(s,'red'),us=available(s,'blue');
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
function next(m,dt){
 if(m.done||m.mode!=='running')return;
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
 if(m.record.company)m.done.personnel=personnel(m.s);
 m.mode='ended';m.s.mode='ended';m.s.won=outcome==='won';m.s.failed=!m.s.won;msg(m.s,reason+'.');
}
g.CampaignField={make,issue,next,march,available,describe,unitActions,commit,withdraw:m=>{if(!m.done&&m.mode==='running')finish(m,'lost','You ordered the company to withdraw');}};
})(typeof window==='undefined'?globalThis:window);
