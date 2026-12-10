(function(root){
'use strict';
const B=root.StoneBattle,F=root.StoneForm,C=root.StoneConfig,G=root.RiverGeometry;
const DT=1/30, W=400,H=550, mid=209;
const definitions=[
 {type:'line',role:'swords',formation:'guard',name:'Ward Infantry',x:151,y:308},
 {type:'pikes',role:'spears',formation:'pike',name:'Pikes',x:144,y:242},
 {type:'bows',role:'archers',formation:'loose',name:'Longbows',x:96,y:328},
 {type:'horse',role:'cavalry',formation:'wedge',name:'Horse',x:110,y:415},
 {type:'reserve',role:'swords',formation:'line',name:'Reserve',x:77,y:375}
];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const dot=(a,b,angle)=>(b.x-a.x)*Math.cos(angle)+(b.y-a.y)*Math.sin(angle);
const norm=(x,y)=>{const d=Math.hypot(x,y)||1;return [x/d,y/d]};
const recBy=new WeakMap();
const word=t=>t==='blue'?'Cobalt':'Crimson';
function story(m,q,u,text,key,cooldown=8){
 const now=m.s.time, id=u?.id??q.id, k=id+'|'+key;
 if(now-(m.cooldowns.get(k)??-1e6)<cooldown)return;
 m.cooldowns.set(k,now);
 const row={t:+now.toFixed(2),team:q.team,squad:q.id,soldier:u?.id??null,text,key,x:u?.x??q.x,y:u?.y??q.y};
 if(m.scenario==='siege'&&q.team===m.s.playerTeam&&['regroup-withdraw','regroup-gather','regroup-return','regroup-wait','pursuit-start','pursuit-stop','royal-rally','king-fallen','archer-volley-release','archer-volley-cancel','archer-skirmish'].includes(key))B.say(m.s,text);
 m.events.push(row);if(u){u.history.push(row);if(u.history.length>22)u.history.shift();}
 m.counts[key]=(m.counts[key]??0)+1;
}
function name(team,d,j,n){
 if(team==='blue'&&d.type==='line'&&j===Math.min(n-1,8))return ['Garrick','Guardian','Veteran'];
 if(team==='blue'&&d.type==='reserve'&&j===5)return ['Edwin','Ambitious','Recruit'];
 if(team==='blue'&&d.type==='bows'&&j===7)return ['Oswin','Pragmatist','Veteran'];
 const profiles=d.type==='bows'?['Measured','Pragmatist','Keen']:['Steady','Guardian','Ambitious'];
 return [word(team)+' '+d.name+' '+String(j+1).padStart(2,'0'),profiles[(j+(team==='red'?1:0))%3],j%4===0?'Veteran':j%4===1?'Recruit':'Regular'];
}
function make(seed=345011,policy='reactive',scenario='field',strength=20,dynamic=false,openSpacing=true,formationOptions={}){
 const n=scenario==='four-across'||scenario==='formation-test'||strength===8?8:20;
 const s=B.fresh(seed,'assault');
 const m={s,seed,policy,scenario,strength:n,dynamic,openSpacing,ticks:0,next:0,counts:{},events:[],cooldowns:new Map(),prior:new Map(),done:false,outcome:null};
 recBy.set(s,m);s.craft.forEach(c=>{c.enabled=false});s.nextAI=Infinity;s.mode='battle';
 s.squads=['blue','red'].flatMap(team=>definitions.map(d=>{
  const left=team==='blue',face=left?0:Math.PI,x=left?d.x:2*mid-d.x;
  let y=left?d.y:(d.type==='horse'?195:d.type==='pikes'?372:d.y-10);
  if(scenario==='line-break'){
   if(d.type==='line')y=310;
   if(d.type==='bows')y=left?462:158;
   if(d.type==='pikes')y=left?174:444;
  }
  const q={id:team+'-'+d.type,name:word(team)+' '+d.name,team,type:d.type,role:d.role,x,y,z:0,n,node:'field',face,wanted:face,formation:d.formation,morale:100,ammo:d.role==='archers'?C.ranged.ammo:0,orders:[],path:[],travel:null,contactAt:-9,looseAt:-9,pinnedAt:-9,touched:null,moving:false,coveredUntil:0,actionUntil:0,units:[]};
  q.units=Array.from({length:n},(_,i)=>{
   const [label,trait,rank]=name(team,d,i,n),f=fieldSlot(s,q,i,n)??F.local(q,i,n);
   return {id:q.id+':'+i,i,name:label,trait,rank,history:[],x:x+f.forward*Math.cos(face)-f.side*Math.sin(face),y:y+f.forward*Math.sin(face)+f.side*Math.cos(face),z:0,hp:i===0?C.health.officer:C.health.soldier,angle:face+(f.face??0),cd:.09+i*.061,disorder:0};
  });
  if(scenario==='line-break'&&!left&&d.type==='line'){
   q.formation='line';q.units.forEach((u,i)=>{
    const wing=n===8?3:7, first=wing*2;
    if(i>=first){
     const j=i-first;
     u.x=q.x-(n===8?36:17)+Math.floor(j/3)*7;u.y=q.y+(n===8?(j-.5)*6:(j%3-1)*5.2);u.hp=2.2;
    }else{
     const side=i<wing?-1:1,j=i%wing;u.x=q.x+(n===8?-6:-1)+Math.floor(j/4)*6;u.y=q.y+side*((n===8?14:15)+(j%4)*5.3);
    }
    u.drillPost={x:u.x,y:u.y};
   });
  }
  return q;
 }));
 root.FieldCommanders?.setup(m);
 if(scenario==='field'&&policy==='reactive')root.FieldHeroes?.assign(s,'field');
 for(const q of s.squads){
  if(!q.king)continue;
  for(const [i,u] of q.units.entries()){
   const slot=protectedRank(q,i,q.units.length);
   const f=fieldSlot(s,q,slot,q.units.length)??F.local(q,slot,q.units.length);
   const cs=Math.cos(q.face),sn=Math.sin(q.face);
   u.x=q.x+f.forward*cs-f.side*sn;u.y=q.y+f.forward*sn+f.side*cs;
   u.frontRank=f.front??(slot<F.files(q));
  }
 }
 if(scenario==='four-across'||scenario==='mounted-trial')root.SpacedClash.setup(m);
 if(scenario==='formation-test')root.FormationTrial.setup(m,formationOptions);
 root.FieldOrders?.setup(m,formationOptions?.fieldOps);
 return m;
}
const available=q=>!q.rout&&B.count(q)>0;
const direction=q=>q.team==='blue'?1:-1;
const look=(q,v)=>Math.atan2(v.y-q.y,v.x-q.x);
function issue(m,q,type,params,reason,key){
 const old=B.activeOrder?.(q)??q.orders[0];
 const same=old&&old.status!=='done'&&type===old.type&&(params.target?params.target===old.params.target:params.x!=null?Math.hypot(params.x-old.params.x,params.y-old.params.y)<13:type==='HOLD'&&Math.abs(Math.atan2(Math.sin(params.facing-old.params.facing),Math.cos(params.facing-old.params.facing)))<.35);
 if(same)return false;
 const ok=B.issueOrder(m.s,q,{type,params});
 if(ok&&reason)story(m,q,null,reason,key);
 return ok;
}
const point=(x,y,facing)=>({key:'field',x:clamp(x,43,380),y:clamp(y,120,490),facing});
const nearest=(q,others,filter=()=>true)=>others.filter(filter).sort((a,b)=>dist(q,a)-dist(q,b)||a.id.localeCompare(b.id))[0];
// An organized withdrawal is not a rout. Keep the objective on record and
// use the native retreat, rally, and recovery rules rather than resetting health.
function regroupOrders(m){
 const s=m.s;
 if(m.policy!=='reactive'||m.spaced||!['field','formation-test','siege'].includes(m.scenario))return;
 if(s.time<(m.nextRegroup??0))return;
 m.nextRegroup=s.time+.20;
 for(const q of s.squads){
  if(!available(q)||q.morale<C.morale.breaks){delete q.regroup;continue;}
  if((q.explicitHold||q.playerUntil>s.time)||(m.scenario==='siege'&&s.plans?.items.some(p=>p.squadId===q.id&&!['done','cancelled','blocked'].includes(p.status)))||q.z!==0||q.travel||q.inBuilding||q.node!=='field')continue;
  const here=q.orders[0], officer=q.units.find(u=>u.i===0&&u.hp>0), strength=B.count(q);
  const trait=(officer??q.units.find(u=>u.hp>0))?.trait??'Steady';
  const bold=['Ambitious','Keen'].includes(trait), cautious=['Guardian','Measured','Pragmatist'].includes(trait);
  const enemies=s.squads.filter(e=>e.team!==q.team&&available(e)&&e.z===0&&dist(q,e)<155&&G.reach(s,q,e,true));
  const enemy=nearest(q,enemies,e=>e.role!=='archers')??nearest(q,enemies);
  const enemyClose=enemy&&(dist(q,enemy)<23||enemy.units.some(u=>u.hp>0&&dist(q,u)<18));
  let plan=q.regroup;
  if(plan){
   if(plan.stage==='withdraw'){
    if(here?.status!=='done'&&dist(q,plan.back)>8&&s.time-plan.at<6)continue;
    // Keep facing danger while gathering, but do not try to reform in contact.
    B.issueOrder(s,q,{type:'HOLD',params:{facing:enemy?look(q,enemy):q.face}});
    plan.stage='gather';plan.at=s.time;
    story(m,q,null,q.name+' gathers at the fallback point. The objective is still on the orders.','regroup-gather',1);
    continue;
   }
   if(enemyClose||s.time-q.lastExchange<1||q.lastCohesion===false)continue;
   if(q.brokenFormation&&officer&&B.rally(s,q))story(m,q,officer,officer.name+' rallies the survivors at the fallback point.','regroup-rally',1);
   if(q.brokenFormation||q.integrity<.52||s.time-plan.at<1.1)continue;
   const target=plan.order?.type==='ATTACK'&&s.squads.find(e=>e.id===plan.order.params.target&&available(e));
   const objective=target||plan.post;
   const defenders=enemies.filter(e=>dist(e,objective)<23).reduce((n,e)=>n+B.count(e),0);
   // A full reform doesn't magically make the old objective safe.
   if(q.morale<(bold?33:cautious?45:39)||strength<2||defenders>strength*(bold?1.65:cautious?1.05:1.30)){
    if(!plan.waiting){plan.waiting=true;story(m,q,null,q.name+' has reformed but waits for support. Returning now would leave them badly outmatched.','regroup-wait',1);}
    continue;
   }
   const job=plan.order;
   let sent=false;
   if(job?.type==='HOLD'||job?.type==='GUARD'&&!job.params.friend&&!Number.isFinite(job.params.x)){
    sent=B.issueOrder(s,q,{type:'MOVE',params:point(plan.post.x,plan.post.y,job.params.facing??q.face)});
    if(sent)B.issueOrder(s,q,job,true);
   }else if((job?.type!=='ATTACK'||target)&&job)sent=B.issueOrder(s,q,job);
   if(sent)for(const order of plan.queue)B.issueOrder(s,q,order,true);
   if(!sent&&!m.formTest)B.issueOrder(s,q,{type:'HALT',params:{}});
   delete q.regroup;q.regroupAfter=s.time+4;
   story(m,q,null,q.name+(sent?' reforms and resumes its order.':' reforms and looks for a new objective.'),'regroup-return',1);
   continue;
  }
  if(!q.brokenFormation||s.time<(q.regroupAfter??0)||!here||here.status==='done'&&here.type!=='HOLD'||!['ATTACK','ATTACK_MOVE','HOLD','GUARD'].includes(here.type))continue;
  const read=B.clash(s,q),holding=['HOLD','GUARD'].includes(here.type);
  const threat=Boolean(enemy&&dist(q,enemy)<45),danger=(read?.pressure??0)>.33&&(read?.advantage??.5)<.53;
  const badlyHurt=strength/Math.max(1,q.units.length)<=.50;
  const threshold=(bold?43:cautious?62:54)-(holding?7:0);
  const leave=q.morale<=threshold||badlyHurt||(threat&&danger&&!bold);
  if(!leave){
   if(threat&&!q.markedBrokenHold){q.markedBrokenHold=true;story(m,q,null,q.name+' is broken but holds its order for now'+(bold?' under an aggressive leader.':'.'),'broken-hold',2);}
   continue;
  }
  q.markedBrokenHold=false;
  const dx=enemy?q.x-enemy.x:-direction(q),dy=enemy?q.y-enemy.y:0;
  const [ax,ay]=Math.hypot(dx,dy)>.1?norm(dx,dy):[-direction(q),0];
  const visibleDistance=p=>enemies.reduce((d,e)=>Math.min(d,dist(p,e)),155);
  const gap=visibleDistance(q);
  const candidates=[0,.65,-.65,1.15,-1.15].map(turn=>{
   const x=ax*Math.cos(turn)-ay*Math.sin(turn),y=ax*Math.sin(turn)+ay*Math.cos(turn);
   return point(q.x+x*54,q.y+y*54,enemy?look(q,enemy):q.face);
  }).filter(p=>dist(p,q)>=19&&visibleDistance(p)>gap+6&&[.25,.5,.75,1].every(f=>!G.obstructed(s,q,q.x+(p.x-q.x)*f,q.y+(p.y-q.y)*f)));
  // If nobody is in sight, use the squad's own rear direction.
  const rear=point(q.x+ax*42,q.y+ay*42,q.face);
  if(!enemies.length&&dist(rear,q)>19&&[.25,.5,.75,1].every(f=>!G.obstructed(s,q,q.x+(rear.x-q.x)*f,q.y+(rear.y-q.y)*f)))candidates.push(rear);
  candidates.sort((a,b)=>visibleDistance(b)-visibleDistance(a)||dist(b,q)-dist(a,q));
  const back=candidates[0];
  if(!back)continue;
  const original=o=>({type:o.type,params:{...o.params}});
  plan={at:s.time,stage:'withdraw',back,post:{x:q.x,y:q.y},order:original(here),queue:q.orders.slice(1).map(original)};
  if(B.issueOrder(s,q,{type:'RETREAT',params:back})){
   q.regroup=plan;
   story(m,q,officer,q.name+' pulls back to regroup'+(badlyHurt?' after heavy losses':cautious?' before more soldiers are lost':' as cohesion gives way')+'.','regroup-withdraw',1);
  }
 }
}
function orders(m){
 const s=m.s;
 for(const q of s.squads){
  if(!available(q)||q.fieldLocked||q.regroup||q.pursuit||root.FieldArchers?.ownsOrder(m,q)||q.playerUntil>s.time)continue;
  const ally=s.squads.filter(a=>a.team===q.team&&available(a));
  const seen=s.squads.filter(e=>e.team!==q.team&&available(e)&&!(m.scenario==='field'&&root.FieldPursuit?.kind(e)==='withdrawal'&&dist(q,e)>17)&&!(q.pursuitIgnore?.id===e.id&&s.time<q.pursuitIgnore.until)&&ally.some(a=>dist(a,e)<(a.role==='archers'?170:132)&&G.reach(s,a,e,true)));
  const v=nearest(q,seen),horse=nearest(q,seen,e=>e.role==='cavalry'),line=ally.find(a=>a.type==='line'),bow=ally.find(a=>a.type==='bows');
  const side=direction(q);
  if(q.commandWithdrawUntil>s.time)continue;
  if(m.dynamic&&m.policy==='reactive'&&m.scenario==='field'&&q.type==='line'&&q.units[0].hp>0&&q.morale<56&&v&&dist(q,v)<50&&s.time>(q.commandWithdrawAt??-99)+11){
   const officer=q.units[0],back=point(q.x-side*23,q.y,look(q,v));
   if(issue(m,q,'RETREAT',back,officer.name+' orders the line back.','command-fall')){
    q.commandWithdrawAt=s.time;q.commandWithdrawUntil=s.time+1.7;
    announceMove(m,q,officer,'command-withdraw','low morale','order');continue;
   }
  }
  if(m.policy==='fixed'){
   if(!q.orders.length)issue(m,q,'ATTACK_MOVE',point(side>0?318:100,q.type==='horse'?q.y:305),q.name+' advances without coordinating.', 'fixed');
   continue;
  }
  if(m.scenario==='line-break'&&q.id==='blue-line'){
   const front=s.squads.find(e=>e.id==='red-line'&&available(e));
   if(front){issue(m,q,'ATTACK',{target:front.id});continue;}
  }
  if(m.scenario==='line-break'&&q.id==='red-line'){
   if(q.morale<62&&q.units[0].hp>0&&B.rally(s,q))story(m,q,q.units[0],q.name+' officer rallies a wavering squad.','rally',9);
   issue(m,q,'HOLD',{facing:Math.PI});continue;
  }
  if(q.morale<62&&q.morale>=12&&q.units[0].hp>0&&B.rally(s,q)){
   story(m,q,q.units[0],q.name+' officer rallies a wavering squad.','rally',9);
   if(m.dynamic&&q.type==='line')announceMove(m,q,q.units[0],'command-rally','the line is wavering','order');
  }
  if(q.type==='bows'){
   const immediate=nearest(q,seen,e=>e.role!=='archers'&&dist(q,e)<75&&G.reach(s,q,e,false));
   if(immediate&&line){
    const tx=line.x-side*47,ty=line.y;
    if(dist(q,{x:tx,y:ty})>15)issue(m,q,'RETREAT',point(tx,ty,look(q,immediate)),q.name+' withdraws behind the infantry as '+immediate.name+' closes.','archer-cover');
    else issue(m,q,'HOLD',{facing:look(q,immediate)});
   }else if(v&&dist(q,v)<177){
    issue(m,q,'HOLD',{facing:look(q,v)});
   }else if(line&&Math.abs(q.x-(line.x-side*67))>24){issue(m,q,'MOVE',point(line.x-side*67,line.y+22));}
   else if(!q.orders.length)issue(m,q,'HOLD',{facing:q.face});
   continue;
  }
  if(q.type==='pikes'&&horse&&dist(q,horse)<125){
   const shield=bow??line??q;
   const [dx,dy]=norm(horse.x-shield.x,horse.y-shield.y),tx=shield.x+dx*28,ty=shield.y+dy*28;
   if(dist(q,horse)<47){
    if(!(q.formationUntil>s.time))B.formation(s,q,'pike');issue(m,q,'HOLD',{facing:look(q,horse)},q.name+' braces facing '+horse.name+'.','pike-brace');B.active(s,q);
    if(m.dynamic&&q.formation==='pike'&&s.time>(q.recordBraceAt??-30)+4){q.recordBraceAt=s.time;
     for(const pike of q.units.filter(u=>u.hp>0).slice(0,2))announceMove(m,q,pike,'pike-brace','holds against cavalry','order');
    }
   }else if(dist(q,{x:tx,y:ty})>18){issue(m,q,'MOVE',point(tx,ty,look(q,horse)),q.name+' moves between '+horse.name+' and the archers.','pike-intercept');}
   else issue(m,q,'HOLD',{facing:look(q,horse)},q.name+' holds the cavalry approach.','pike-brace');
   continue;
  }
  if(q.type==='horse'){
   const protectedBow=seen.find(e=>e.type==='bows'&&dist(q,e)<145&&!seen.some(p=>p.type==='pikes'&&dist(p,e)<57&&dist(p,q)<82));
   if(protectedBow){const ok=issue(m,q,'ATTACK',{target:protectedBow.id},q.name+' spots an open route to '+protectedBow.name+'.','horse-flank');if(ok&&dist(q,protectedBow)<108)B.active(s,q);continue;}
   if(horse&&dist(q,horse)<70){const ok=issue(m,q,'ATTACK',{target:horse.id});if(ok)B.active(s,q);continue;}
   if(!q.wide){q.wide=true;issue(m,q,'MOVE',point(mid,(side>0?446:188)),q.name+' opens on the wide lane.','horse-wide');continue;}
   if(v&&q.orders[0]?.status==='done'){
    if(v.role!=='spears')issue(m,q,'ATTACK',{target:v.id},q.name+' turns toward '+v.name+'.','horse-flank');else issue(m,q,'MOVE',point(mid+side*65,q.y+(side>0?38:-38)));
   }
   continue;
  }
  if(q.type==='reserve'&&!q.committed){
   const pressure=line&&B.clash(s,line);
   if(line&&(line.morale<72||line.brokenFormation||pressure?.engaged&&pressure.pressure>.43)||horse&&bow&&dist(horse,bow)<88){
    const danger=nearest(line??q,seen,e=>e.role!=='archers')??v;
    if(danger&&issue(m,q,'ATTACK',{target:danger.id},q.name+' commits when the line comes under pressure.','reserve'))q.committed=true;
   }else if(!q.orders.length)issue(m,q,'HOLD',{facing:q.face},q.name+' holds back as a reserve.','hold-reserve');
   continue;
  }
  if(v){issue(m,q,'ATTACK',{target:v.id});}
  else issue(m,q,'ATTACK_MOVE',point(q.type==='pikes'?mid+side*12:mid+side*26,q.type==='pikes'?q.y:306));
 }
}
function support(s,q,u,p,friends,enemies){
 const m=recBy.get(s);
 if(!m||m.policy==='fixed'||q.role==='archers'||q.role==='cavalry'||q.moving||q.formation==='pike'||q.formation==='square'||u.hp<5||u.i===0)return;
 const target=friends.filter(e=>e.q===q&&e.u!==u&&e.u.hp>0&&e.u.hp<7&&dist(u,e.u)<16)
   .map(e=>({ally:e.u,risk:enemies.find(k=>k.u.hp>0&&dist(k.u,e.u)<13&&G.reach(s,e.u,k.u,false))})).find(e=>e.risk);
 if(u.trait==='Guardian'&&target&&!q.brokenFormation){
  const [dx,dy]=norm(target.risk.u.x-target.ally.x,target.risk.u.y-target.ally.y);
  const candidate={x:target.ally.x+dx*5,y:target.ally.y+dy*5};
  if(dist(candidate,p)<13&&dist(candidate,u)>2.7){
   story(m,q,u,u.name+' steps toward an opening beside wounded '+target.ally.name+'.','protect',10);return candidate;
  }
 }
 if(u.trait==='Ambitious'&&(m.scenario!=='field'||!root.FieldPursuit||!!q.pursuit)&&(q.committed||q.brokenFormation)&&q.formation!=='guard'&&q.morale>40){
  const prey=enemies.find(e=>(!q.pursuit||e.q.id===q.pursuit.target)&&e.q.rout&&e.u.hp>0&&dist(e.u,u)>8&&dist(e.u,u)<24&&dist(e.u,p)<26&&G.reach(s,u,e.u,false));
  if(prey){
   const [dx,dy]=norm(u.x-prey.u.x,u.y-prey.u.y);
   story(m,q,u,u.name+' leaves their slot briefly to pursue a routing opponent.','pursuit',10);
   return {x:prey.u.x+dx*7,y:prey.u.y+dy*7};
  }
 }
}
function shot(s,q,u,e,friends,d,range){
 const m=recBy.get(s);if(!m||m.policy==='fixed')return -d;
 // Local sight checks already happened in the native engine; short friendly-lane check prevents firing through the screen.
 const dx=e.u.x-u.x,dy=e.u.y-u.y, dd=dx*dx+dy*dy;
 for(const f of friends){
  const w=f.u;if(w===u||w.hp<=0||w.z!==u.z)continue;
  const ax=w.x-u.x,ay=w.y-u.y,z=(ax*dx+ay*dy)/dd;
  if(z>.06&&z<.42&&Math.hypot(ax,ay)<35&&(ax-z*dx)**2+(ay-z*dy)**2<3.2**2)return null;
 }
 if(root.FieldArchers?.allowShot(m,q,u,e)===false)return null;
 const guarded=e.q.formation==='guard'&&!e.q.brokenFormation&&F.settled(s,e.q)&&dot(e.u,u,e.u.angle)>d*.53;
 if(u.trait==='Pragmatist'&&guarded&&d>115&&!(s.time<q.volleyUntil))return null;
 return (guarded?-39:18)-d+(e.q.role==='cavalry'?22:0)+(u.trait==='Pragmatist'&&e.u.hp<8?17:0);
}
function holdShot(s,q,u){const m=recBy.get(s);if(m?.policy==='reactive')story(m,q,u,u.name+' holds fire: blocked lane or poor angle.','hold-shot',9);}
function fire(s,q,u,e){const m=recBy.get(s);if(m)root.FieldArchers?.fire(m,q,u,e,emit(m));if(m?.policy==='reactive'&&(u.name==='Oswin'||u.i===0||!u.history.some(a=>a.key==='shot')))story(m,q,u,u.name+' releases at '+e.q.name+'.','shot',10);}
const emit=m=>(...args)=>story(m,...args);
function contact(s,q,u,enemies){
 const m=recBy.get(s);const step=m?.dynamic&&root.FightingMoves.footwork(s,q,u);if(step)return step;
 const spaced=root.ContactSpace?.contact(s,m,q,u,enemies);if(spaced)return spaced;
 if(m?.spaced)return root.SpacedClash.contact(m,q,u,emit(m));
 if(!m||m.policy==='fixed')return null;
 const split=root.LineBreak?.plan(m,q,u,enemies,emit(m));
 if(split)return split;
 if(m.scenario==='line-break'&&u.drillPost&&!q.rout&&!(q.playerUntil>s.time)){
  // In the drill the two defensive shoulders hold their assigned ground instead of teleporting to refill casualty slots.
  const near=enemies.filter(e=>e.u.hp>0&&dist(u,e.u)<16&&G.reach(s,u,e.u,false)).sort((a,b)=>dist(u,a.u)-dist(u,b.u))[0]?.u;
  return {at:u.drillPost,face:near?look(u,near):Math.PI,target:near,guard:!!near,local:true};
 }
 return null;
}
function face(s,q,u,near,locked){
 const m=recBy.get(s);if(!m||m.policy==='fixed'||!near||q.role==='archers'||q.rout||q.travel)return null;
 // Preserve the front of an intact shield wall, but never force a sideways fighter to ignore a real contact once the line gives.
 return !locked||q.brokenFormation||dist(u,near)<7.8?near:null;
}
function contactHit(s,q,u,opp,v,damage){
 const m=recBy.get(s),b=m?.linePair;if(!b?.split||damage<=0)return;
 const side=q===b.a&&opp===b.d?b.assign.get(u):q===b.d&&opp===b.a?b.assign.get(v):0;
 if(!side)return;
 const w=side<0?'left':'right',react=q===b.d;
 m.wingContacts??={};const key=(react?'defender-':'attacker-')+w;
 m.wingContacts[key]=(m.wingContacts[key]??0)+1;
 if(m.wingContacts[key]===1)story(m,q,u,u.name+(react?' answers on the ':' makes contact on the ')+w+' shoulder.','wing-contact',0);
}
function announceMove(m,q,u,id,why,via){
 const move=root.FightingMoves.set(u,id,m.s.time,via);
 if(move)story(m,q,u,u.name+' · '+move.title+' ('+why+').','move:'+id,3.0);
 return move;
}
function chooseMove(s,q,u,opp,v,ctx){
 const m=recBy.get(s);if(!m)return null;
 const bowOrder=ctx.bow&&root.FieldArchers?.prepare(m,q,u,opp,v);if(bowOrder)return bowOrder;
 if(!m.dynamic||m.policy!=='reactive')return null;
 const F=root.FightingMoves;
 const path=q.role==='cavalry'&&ctx.distance<(m.spaced?.mounted?16:14)&&!q.travel&&(q.combatStyle==='ride-through'||s.time>=(q.playerUntil??0))?F.gap(s,q,u,v,!!m.spaced?.mounted):null;
 let id=(q.combatStyle==='ride-through'&&q.role==='cavalry'?path?'wheel':'lance':root.RiverCombatDock?.forced(s,q))||F.attack(q,u,{seed:m.seed,enemyRole:opp.role,distance:ctx.distance,time:s.time,clear:!!path});
 if(!id)return null;
 if(u.longSword)id=['cut','command-cut'].includes(id)?'long-cut':'long-thrust';
 if(id==='aimed'){const aim=F.drawPlan(u,v,s.time);if(aim)return {id,wait:aim.until-s.time};}
 const explain={'pike-brace':'mounted threat','pike-reset':'needs pike room','bow-step':'enemy closing','aimed':'clear shot','wheel':'an open route past the target','command-counter':'after a block'};
 const choice=announceMove(m,q,u,id,explain[id]??u.trait.toLowerCase()+' style','attack');
 F.aftermath(s,q,u,v,id,path,q.combatStyle==='ride-through'||q.combatStyle==='pike-reset');
 return {id:choice?.id,recovery:F.recovery[id]??1};
}
function guardMove(s,q,u,attacker){
 const m=recBy.get(s);if(!m?.dynamic||m.policy!=='reactive'||u.downUntil>s.time)return false;
 if(q.role==='spears'&&(attacker?.role==='cavalry'||root.StoneForm.brace(s,q,true)))return false;
 const id=root.FightingMoves.guard(q,u,s.time,m.seed);
 if(!id)return false;
 announceMove(m,q,u,id,'faced the incoming strike','guard');return true;
}
function meleeRange(s,q,u,base){const m=recBy.get(s);return m?.dynamic&&m.spaced?.mounted&&q.role==='cavalry'?Math.max(base,15):base;}
function openContact(s){return root.ContactSpace?.allowed(s,recBy.get(s))===true;}
function footRoom(s){
 const m=recBy.get(s);return !!(m?.openSpacing&&['field','formation-test','siege'].includes(m.scenario));
}
// One layout for spawn and marching slots. This also leaves short ranks
// centered, rather than preloading every rank into the same corner.
function fieldSlot(s,q,i,n){
 if(!footRoom(s)||q.role==='cavalry'||(s.shortKingsSiege?!siegeOpen(s,q,q):(q.z!==0||q.x>=405||q.node!=='field'||q.inBuilding)))return null;
 const shape=q.formation;
 if(shape==='square'){
  const f=F.local(q,i,n);
  return {...f,forward:f.forward*1.25,side:f.side*1.25,front:true};
 }
 if(['stagger','echelon-left','echelon-right'].includes(shape))return F.local(q,i,n);
 if(!['line','guard','loose','pike'].includes(shape))return null;
 const base=F.files(q),files=shape==='pike'?4:shape==='line'?Math.min(6,base):base;
 const depth=shape==='guard'?11:shape==='pike'?15:14,width=shape==='guard'&&!q.brokenFormation?8.25:shape==='pike'?11.4:11;
 const row=Math.floor(i/files),ranks=Math.ceil(n/files),members=Math.min(files,n-row*files);
 const stagger=shape==='pike'&&ranks>1?(row%2===0?-.20:.20)*width:0;
 return {forward:((ranks-1)/2-row)*depth,side:(i%files-(members-1)/2)*width+stagger,front:row===0};
}
// The officer should lead from reach of the line, not occupy its first sword
// slot. When the escort falls, the same living king can still be engaged.
function protectedRank(q,i,n){
 return q.king?.hp>0&&n>1?(i===0?n-1:i-1):i;
}
function gapFromGuard(qa,qb){
 if(qa.role==='cavalry'||qb.role==='cavalry')return 0;
 if(qa.team===qb.team)return qa===qb&&qa.formation==='guard'&&!qa.brokenFormation?8.2:9.8;
 return qa.brokenFormation||qb.brokenFormation?6.9:9.4;
}
function targetGap(s,q,a,close,others){
 if(!footRoom(s)||q.role==='cavalry'||(s.shortKingsSiege?!siegeOpen(s,q,a):a.z!==0||a.x>=405))return null;
 const entry=others.find(e=>e.u===close);
 if(!entry||entry.q.role==='cavalry'||(s.shortKingsSiege?!siegeOpen(s,entry.q,entry.u):entry.u.x>=405))return null;
 return gapFromGuard(q,entry.q)+.55;
}
function closeFront(s,q,foe,o){
 const m=recBy.get(s);
 if(!m?.openSpacing||!['field','formation-test','siege'].includes(m.scenario)||!['ATTACK','ATTACK_MOVE'].includes(o?.type))return null;
 if(!['guard','pike','square','testudo'].includes(q.formation)&&!m.formTest)return null;
 if(q.role==='archers'||q.travel||q.rout||q.inBuilding||foe.inBuilding||q.brokenFormation||q.z!==0||foe.z!==0||(s.shortKingsSiege?(!siegeOpen(s,q,q)||!siegeOpen(s,foe,foe)):(q.x>=405||foe.x>=405))||q.node!==foe.node)return null;
 let closest=null,minimum=Infinity,touch=pairReach(s,q,foe,C.melee.reach+(q.formation==='pike'&&F.settled(s,q)?4.5:0));
 for(const a of q.units)if(a.hp>0&&!a.fall)for(const v of foe.units)if(v.hp>0&&!v.fall){
  const d=dist(a,v);if(d>=minimum||!G.reach(s,a,v,false))continue;
  minimum=d;closest={a,v};
 }
 if(!closest||minimum<=touch+.42)return null;
 const [dx,dy]=norm(closest.v.x-closest.a.x,closest.v.y-closest.a.y);
 const stride=Math.min(10,minimum-touch),x=q.x+dx*stride,y=q.y+dy*stride;
 if(G.obstructed(s,q,x,y))return null;
 story(m,q,null,q.name+' closes to weapon range; the front ranks were still out of reach.','reconnect-front',8);
 return {x,y};
}
function pairReach(s,q,other,base){return (s.shortKingsSiege?siegeOpen(s,q,q)&&siegeOpen(s,other,other):q.z===0&&other.z===0&&q.x<405&&other.x<405)&&openContact(s)?root.ContactSpace.reach(q,other,base):base;}
function observeMelee(s,q,u,opp,v,o){
 const m=recBy.get(s);if(!m)return;
 q.lastExchange=opp.lastExchange=s.time;
 q.lastExchangeWith=opp.id;opp.lastExchangeWith=q.id;
 root.FormationTrial?.observe(m,q,u,opp,v,o);
}
root.GateWardInitiative={support,shot,holdShot,fire,contact,face,contactHit,chooseMove,guardMove,meleeRange,openContact,pairReach,observeMelee,closeFront,footRoom,fieldSlot,protectedRank,gapFromGuard,targetGap};
function tally(m,t){return m.s.squads.filter(q=>q.team===t).reduce((v,q)=>{for(const u of q.units){if(u.hp>0){v.alive++;if(!q.rout)v.steady++;}}return v},{alive:0,steady:0});}
const fieldAPI={issue,story,point,dist,norm,available,look,command:fieldCommand};
function tick(m){
 if(m.done)return false;
 const s=m.s;
 root.FieldOrders?.before(m,fieldAPI);
 regroupOrders(m);
 root.FieldCommanders?.tick(m,fieldAPI);
 root.FieldArchers?.tick(m,fieldAPI);
 root.FieldPursuit?.tick(m,fieldAPI);
 if(!m.spaced&&!m.formTest&&s.time>=m.next){orders(m);m.next=s.time+.65;}
 if(!m.spaced&&!m.formTest&&m.ticks%5===0)root.LineBreak?.watch(m,emit(m));
 root.FormationTrial?.tick(m);
 root.ContactSpace?.begin(s,m);
 B.step(s,DT);m.ticks++;
 const heroEvents=s.heroEvents??[];
 for(let i=m.heroRead??0;i<heroEvents.length;i++){
  const e=heroEvents[i],q=s.squads.find(q=>q.id===e.squad);
  if(q)story(m,q,q.units.find(u=>u.heroEvent===e),e.text,'hero-signature',0);
 }
 m.heroRead=heroEvents.length;
 for(const q of s.squads){
  const old=m.prior.get(q.id)??{rout:false,broken:false,officer:true};
  const officer=q.units[0].hp>0,broken=!!q.brokenFormation,rout=!!q.rout;
  if(!officer&&old.officer)story(m,q,null,q.name+' loses its officer.','officer',90);
  if(broken&&!old.broken)story(m,q,null,q.name+' loses formation cohesion.','break',6);
  if(!broken&&old.broken&&!rout&&B.count(q)>0)story(m,q,null,q.name+' reforms.','reform',6);
  if(rout&&!old.rout)story(m,q,null,q.name+' routes as morale gives out.','rout',90);
  for(const u of q.units){
   if(u.hp<=0&&!u.recordedFall){u.recordedFall=true;story(m,q,u,u.name+' fell.','fall',90);}
  }
  m.prior.set(q.id,{officer,broken,rout});
 }
 const a=tally(m,'blue'),b=tally(m,'red');
 const lanes=root.SpacedClash?.stage(m);
 if(s.time>(m.formTest?.limit??70)||((!a.steady||!b.steady)&&!root.FieldPursuit?.pending(s))||s.mode==='ended'||lanes&&lanes.contested===0){
  m.done=true;
  m.outcome=m.formTest?(m.formTest.defender.rout||!b.alive?'Crimson line defeated':m.formTest.defender.brokenFormation?'Crimson line broke, but still has survivors':!a.steady?'Crimson line holds; Cobalt has broken':'Trial complete · Crimson still holds'):lanes&&lanes.contested===0?'Lanes held · Cobalt '+lanes.wins.blue+' : '+lanes.wins.red+' Crimson':!a.steady&&!b.steady?'Both armies broke':!a.steady?'Crimson holds the field':!b.steady?'Cobalt holds the field':'Time limit · '+(a.steady>b.steady?'Cobalt ahead':a.steady<b.steady?'Crimson ahead':'Even');
 }
 return !m.done;
}
function command(m,q,action,x,y,unit){
 const ok=fieldCommand(m,q,action,x,y,unit);
 if(ok&&['hold','fall','move','attack','archer-aim','archer-skirmish','archer-hold','archer-volley'].includes(action))
  root.FieldOrders?.override(m,q);
 return ok;
}
function fieldCommand(m,q,action,x,y,unit){
 if(m.spaced||m.formTest||!q||q.team!=='blue'||!available(q)||m.done)return false;
 if(action.startsWith('formation:')){
  const name=action.slice(10);
  if(!F.eligible(q,name)||!B.formation(m.s,q,name))return false;
  q.formationUntil=m.s.time+12;
  story(m,q,null,q.name+' forms '+F.get(name).name+' without changing its orders.','formation-order',0);
  return true;
 }
 if(action==='royal-rally')return root.FieldCommanders?.command(m,q,unit,action,fieldAPI)??false;
 if(action.startsWith('archer-'))return root.FieldArchers?.command(m,q,action,fieldAPI)??false;
 if(action==='rally'){
  if(q.units[0].hp<=0||!B.rally(m.s,q))return false;
  if(m.dynamic&&q.type==='line')announceMove(m,q,q.units[0],'command-rally','player order','order');
  return true;
 }
 if(action==='charge'){
  if(q.role!=='cavalry'||q.orders[0]?.type!=='ATTACK'||!B.active(m.s,q))return false;
  q.playerUntil=m.s.time+8;
  story(m,q,null,q.name+' commits to a charge. Impact depends on a clear run-up.','manual-charge',0);
  return true;
 }
 const target=action==='attack'&&m.s.squads.find(e=>e.id===x&&e.team!==q.team&&B.count(e)>0);
 if(action==='attack'&&!target)return false;
 const type=action==='hold'?'HOLD':action==='fall'?'RETREAT':action==='attack'?'ATTACK':'ATTACK_MOVE';
 const args=type==='HOLD'?{facing:q.face}:type==='RETREAT'?point(q.x-70,q.y,q.face):type==='ATTACK'?{target:target.id}:point(x,y);
 const ok=B.issueOrder(m.s,q,{type,params:args});
 if(ok){
  delete q.regroup;root.FieldPursuit?.cancel(m,q);q.playerUntil=m.s.time+8;story(m,q,null,q.name+' takes a direct player order.','player',0);
  if(m.dynamic&&action==='fall'&&q.type==='line'&&q.units[0].hp>0)announceMove(m,q,q.units[0],'command-withdraw','player order','order');
 }
 return ok;
}
const siegeClearance=new WeakMap();
const sides=[[-1,0],[1,0],[0,-1],[0,1]];
function marketRoom(a){
 const m=root.StoneMap.marketBounds;
 return !!(m&&a.x>=m.x[0]&&a.x<=m.x[1]&&a.y>=m.y[0]&&a.y<=m.y[1]);
}
function siegeOpen(s,q,u){
 if(!s.shortKingsSiege||!q||!u||u.z!==0||q.travel||q.inBuilding||q.stairActive||q.stairWidth>.025||q.narrowHop)return false;
 const map=root.StoneMap;
 if(map.gatePassage.nodes.includes(q.node)&&q.x>map.gatePassage.queueX&&q.x<=map.openings[0].x1+13)return false;
 const before=siegeClearance.get(u);
 if(before?.s===s&&before.t===s.time&&before.x===u.x&&before.y===u.y&&before.terrain===s.terrainVersion)return before.ok;
 // The Market Square may have one nearby façade without being a narrow corridor.
 // Still require one full axis and room to step away from the obstacle.
 const open=sides.map(([dx,dy])=>!G.obstructed(s,q,u.x+dx*10,u.y+dy*10));
 const ok=open.every(Boolean)||(marketRoom(u)&&open.filter(Boolean).length>=3);
 siegeClearance.set(u,{s,t:s.time,x:u.x,y:u.y,terrain:s.terrainVersion,ok});
 return ok;
}
function decorateSiege(q){
 for(const u of q.units){
  u.id??=q.id+':'+u.i;u.history??=[];
  u.name??=q.name+' '+String(u.i+1).padStart(2,'0');
  u.trait??=(q.role==='archers'?['Measured','Pragmatist','Keen']:['Steady','Guardian','Ambitious'])[(u.i+(q.team==='red'?1:0))%3];
 }
}
function bindSiege(s){
 const m={s,seed:s.seed,policy:'reactive',scenario:'siege',dynamic:true,openSpacing:true,events:[],cooldowns:new Map(),counts:{}};
 recBy.set(s,m);
 for(const q of s.squads)decorateSiege(q);
 root.FieldCommanders?.setup(m);
}
function beforeSiege(s){
 const m=recBy.get(s);
 if(!m)return;
 regroupOrders(m);
 root.FieldCommanders?.tick(m,fieldAPI);
 root.FieldArchers?.tick(m,fieldAPI);
 root.FieldPursuit?.tick(m,fieldAPI);
 root.ContactSpace?.begin(s,m);
}
function siegeCommand(s,q,action){
 const m=recBy.get(s);
 if(!m||!available(q)||s.mode!=='battle')return false;
 return action==='royal-rally'?root.FieldCommanders?.command(m,q,q.king,action,fieldAPI)??false:
  root.FieldArchers?.command(m,q,action,fieldAPI)??false;
}
function siegeManual(s,q,kind){
 const m=recBy.get(s);
 if(!m||!q||q.team!==s.playerTeam||s.mode!=='battle')return;
 if(['hold','halt','move','attackmove','guard','retreat','command','face'].includes(kind)){
  q.explicitHold=kind==='hold'||kind==='halt';q.playerUntil=s.time+8;
  if(q.regroup)delete q.regroup;
  root.FieldPursuit?.cancel(m,q);
 }
}
root.SiegeShortKings={bind:bindSiege,before:beforeSiege,open:siegeOpen,marketRoom,registerScout:(s,q)=>decorateSiege(q),command:siegeCommand,manual:siegeManual,
 archerStatus:(s,q)=>root.FieldArchers?.read(recBy.get(s),q),royalStatus:(s,q)=>root.FieldCommanders?.status(recBy.get(s),q,q?.king)};
root.ThinkingArmy={make,tick,tally,command,DT,W,H};
})(typeof window==='undefined'?globalThis:window);
