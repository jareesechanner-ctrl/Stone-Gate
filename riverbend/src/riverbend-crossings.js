/* Contested wall access and fixed-position ballistae for the fictional battle.
 * The map defines crossing geometry and posts. Both armies use the same rules. */
(function(root){
'use strict';
const TOP=.64, QUEUE_TOP=.62;
const WALL_CAP=10, CONTEST_SLOTS=2;
const clip=(n,min,max)=>Math.min(max,Math.max(min,n));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const angle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const points=o=>!!o&&Number.isFinite(o.x)&&Number.isFinite(o.y);
const units=q=>(q.units||[]).filter(u=>u.hp>0&&!u.fall);
const flags={retired:new Set(['destroyed','repelled','spent'])};
const typeOf=c=>c.kind||(/catapult$/.test(c.id)?'catapult':c.id);
const legalTarget=c=>points(c)&&c.enabled!==false&&c.hp>0&&['ram','ladder','tower','catapult'].includes(typeOf(c))&&!flags.retired.has(c.status);
function init(s,map){
 if(s.crossings)return s.crossings;
 const wall=map?.wallWalk&&map?.name==='Riverbend'?{level:1,capacity:WALL_CAP}:null;
 // Riverbend's west wall walk and the two top stairs are one connected level.
 const stairs=wall?(map.edges||[]).filter(([a,b,k])=>k==='stair'&&
   (map.nodes[a]?.[2]===wall.level)!==(map.nodes[b]?.[2]===wall.level)).map(([a,b,k])=>{
   const up=map.nodes[a][2]===wall.level;
   return {from:up?b:a,to:up?a:b,kind:k,capacity:WALL_CAP,climbers:4,depth:18,width:18};
 }):[];
 const sites=[...(map?.crossingSites||[]),...stairs].filter(x=>x&&typeof x.kind==='string'&&typeof x.from==='string'&&typeof x.to==='string').map(x=>{
  const center=points(x.landing)?x.landing:{x:map.nodes[x.to]?.[0],y:map.nodes[x.to]?.[1]};
  return {...x,landing:center,z:map.nodes[x.to]?.[2]??1,
   id:x.id??x.kind+':'+x.from+':'+x.to,capacity:clip(Math.floor(x.capacity??5),2,20),
   width:clip(x.width??19,6,48),depth:clip(x.depth??13,5,38),
   climbers:clip(Math.floor(x.climbers??(x.kind==='ladder'?4:7)),1,16),
   egress:points(x.egress)?{...x.egress}:{x:0,y:32}};
 }).filter(x=>points(x.landing));
 const posts=(map?.ballistaPosts||[]).filter(p=>p?.id&&p.team&&points(p)).map(p=>({...p,z:p.z??1,
  face:p.face??Math.PI,arc:p.arc??Math.PI*.64,range:p.range??242,minRange:p.minRange??22,
  ammo:p.ammo??5,damage:p.damage??31,reload:p.reload??5.5,flight:p.flight??.38}));
 const ballistae=[];
 for(const p of posts)if(!ballistae.some(b=>b.team===p.team))ballistae.push({team:p.team,post:p.id,ammo:p.ammo,readyAt:0});
 s.crossings={sites,posts,ballistae,bolts:[],wall};
 return s.crossings;
}
function siteFor(s,t){return t&&s.crossings?.sites.find(a=>a.kind===t.kind&&a.from===t.from&&a.to===t.to);}
function ratio(q,u){return q.travel?.crossing?.steps[u.i]?.ratio??null;}
function contains(site,u){
 const p=site.landing,dx=u.x-p.x,dy=u.y-p.y;
 const axis=site.edge?.axis||'x';
 return axis==='x'?Math.abs(dx)<site.depth&&Math.abs(dy)<site.width:Math.abs(dy)<site.depth&&Math.abs(dx)<site.width;
}
function wallStatus(s,team){
 const wall=s.crossings?.wall;if(!wall)return null;
 let friendly=0,rivals=0;
 for(const q of s.squads||[]){
  if(q.inBuilding)continue;
  const entering=siteFor(s,q.travel)?.z===wall.level;
  for(const u of units(q)){
   if(u.z!==wall.level&&!(entering&&(ratio(q,u)??0)>=TOP))continue;
   if(q.team===team)friendly++;else rivals++;
  }
 }
 const used=friendly+rivals;
 // Keep up to two challenge slots for the other side, even if a camp queues
 // more friendly reinforcements first. Never exceed the shared hard ceiling.
 return {used,friendly,rivals,capacity:wall.capacity,
  available:Math.max(0,Math.min(wall.capacity-used,wall.capacity-CONTEST_SLOTS-friendly))};
}
function deployWall(s,map,{place}={}){
 const wall=s.crossings?.wall;if(!wall||wall.deployed)return false;
 const upstairs=(s.squads||[]).filter(q=>q.z===wall.level&&units(q).length);
 const down={rednorth:'nd',redsouth:'sd'};
 if(upstairs.some(q=>!map.nodes[down[q.id]]))return false;
 const allotment=wall.capacity-CONTEST_SLOTS;
 if(!upstairs.length||upstairs.reduce((n,q)=>n+units(q).length,0)<=allotment)return false;
 wall.deployed=true;
 let room=allotment;
 for(const [i,q] of upstairs.entries()){
  const keep=Math.min(q.units.length,Math.ceil(room/(upstairs.length-i)));
  room-=keep;
  if(q.units.length<=keep)continue;
  const node=down[q.id],[x,y,z]=map.nodes[node],back=q.units.splice(keep);
  const part={...q,id:q.id+'-relief',name:q.name+' Relief',parent:q.id,wallReserveFor:q.id,
   x,y,z,node,n:back.length,units:back,orders:[],path:[],travel:null,moving:false,sig:null,
   defenseReserve:q.role!=='archers',ammo:Math.floor(q.ammo*back.length/q.n)};
  q.n=q.units.length;q.ammo-=part.ammo;
  for(const [i,u] of back.entries()){u.i=i;u.z=z;u.x=x;u.y=y;}
  s.squads.push(part);place?.(s,q);place?.(s,part);
 }
 return true;
}
function stepTravel(s,q,dt,rule,from,to){
 const t=q.travel,site=siteFor(s,t);
 if(!site||!rule||!points(from)||!points(to))return null;
 t.elapsed+=dt;
 const c=t.crossing??={id:site.id,steps:{},queued:0,crossed:0,fighting:false,landing:site.landing,egress:site.egress};
 let friendly=0,hostile=0,active=0,crossed=0,queued=0;
 const own=units(q);
 const retreating=['RETREAT','FLEE','HALT','HOLD'].includes(q.orders?.[0]?.type)||!q.orders?.length||q.rout;
 // A just-admitted soldier counts as a reservation even before their sprite
 // reaches the top, including when a different squad is on this crossing.
 for(const other of s.squads||[]){
  if(other.inBuilding)continue;
  for(const u of units(other)){
   const p=ratio(other,u),here=siteFor(s,other.travel)?.id===site.id;
   if(other===q&&p!=null&&p>0&&p<TOP)active++;
   const reserved=here&&p!=null&&p>=TOP&&p<1;
   const occupy=u.z===site.z&&contains(site,u);
   if(!reserved&&!occupy)continue;
   if(other.team===q.team)friendly++;
   else hostile++;
  }
 }
 c.fighting=hostile>0;
 const firstContact=clip(site.challengeSlots??CONTEST_SLOTS,1,site.capacity);
 const wall=s.crossings.wall?.level===site.z?wallStatus(s,q.team):null;
 let seats=wall?.available??Infinity;
 const freeLimit=Math.max(firstContact,site.capacity-hostile);
 let done=true;
 for(let i=0;i<own.length;i++){
  const u=own[i],e=c.steps[u.i]??={ratio:0,rank:i};
  if(e.ratio>=1){crossed++;continue;}
  if(wall&&retreating&&e.ratio<TOP){
   e.ratio=Math.max(0,e.ratio-dt/rule.climb);if(e.ratio>0)done=false;
   continue;
  }
  if(e.ratio<=0){
   if(t.elapsed+1e-6<i*rule.gap||active>=site.climbers){queued++;done=false;continue;}
   active++;
  }
  const next=Math.min(1,e.ratio+dt/rule.climb);
  if(e.ratio<TOP&&next>=QUEUE_TOP){
   if(friendly>=freeLimit||seats<=0){
    e.ratio=QUEUE_TOP;queued++;done=false;continue;
   }
   friendly++;seats--;active--;e.ratio=Math.max(TOP,next);
  }else e.ratio=next;
  if(e.ratio>=1)crossed++;
  else{if(e.ratio===QUEUE_TOP)queued++;done=false;}
 }
 c.queued=queued;c.crossed=crossed;c.capacity=site.capacity;
 const waiting=wall&&crossed>0&&queued>0&&seats<=0;
 c.fullFor=waiting&&!hostile?(c.fullFor??0)+dt:0;
 // Let the front clear an uncontested full platform instead of leaving it
 // tethered to the people queued below. A contested front keeps fighting.
 const withdrawing=wall&&retreating&&crossed<own.length;
 const split=Boolean(wall&&crossed>0&&((c.fullFor>=2.2&&crossed+queued===own.length)||withdrawing&&done));
 const cancelled=Boolean(withdrawing&&!crossed&&done);
 return {done:done&&!withdrawing,crossed,queued,contested:hostile>0,capacity:site.capacity,fighting:c.fighting,split,cancelled};
}
function releaseFront(s,q,from,to){
 const c=q.travel?.crossing;
 if(!c)return false;
 const front=q.units.filter(u=>u.hp>0&&!u.fall&&u.z===to.z&&(c.steps[u.i]?.ratio??0)>=1);
 if(!front.length||front.length>=q.units.length)return false;
 const set=new Set(front),back=q.units.filter(u=>!set.has(u));
 if(!back.some(u=>u.hp>0&&!u.fall))return false;
 const moveHead=q.orders?.[0],exitOrder=!moveHead||['RETREAT','FLEE','HOLD','HALT'].includes(moveHead.type)||q.rout;
 const reserve={...q,id:q.id+'-wallqueue-'+s.squads.length,parent:q.id,name:q.name+' · Rear file',
  n:back.length,units:back,orders:exitOrder?[]:q.orders.map(o=>({...o,params:{...o.params}})),
  ammo:Math.floor(q.ammo*back.length/q.n),path:[],will:null,king:back.includes(q.king)?q.king:undefined,
  x:from.x,y:from.y,z:from.z,node:q.travel.from,moving:false,crossed:0,sig:null,engaging:null,contactRead:null,
  travel:exitOrder?null:{...q.travel,crossing:{...c,steps:{...c.steps},crossed:0,fullFor:0}}};
 // A retreat means abandon the upper climb and walk back from the unit's
 // current rendered position. Don't snap soldiers or revive anyone.
 q.units=front;q.n=front.length;q.ammo-=reserve.ammo;
 if(!front.includes(q.king))q.king=undefined;
 const cx=front.reduce((a,u)=>a+u.x,0)/front.length,cy=front.reduce((a,u)=>a+u.y,0)/front.length;
 Object.assign(q,{node:q.travel.to,z:to.z,x:cx,y:cy,travel:null,path:[],crossed:0,sig:null});
 if(!exitOrder&&moveHead?.type==='CROSS'){
  if(!reserve.orders[0])reserve.orders=[{...moveHead,params:{...moveHead.params}}];
 }
 if(exitOrder)for(const u of back)u.z=from.z;
 if(!exitOrder)for(const u of back)if(u.z===to.z){
  // Already admitted but not completed: the copied crossing owns their slots.
  reserve.travel.crossing.steps[u.i]={...c.steps[u.i]};
 }
 s.squads.push(reserve);return true;
}
function landing(q,u,to){
 const c=q.travel?.crossing,e=c?.steps[u.i];
 if(!e||e.ratio<1)return null;
 const lane=e.rank%2===0?-1:1,band=Math.floor(e.rank/2)%4;
 // Occupied landing: keep the first entrants inside melee reach, then
 // flow along the battlement when pressure lifts.
 const step=c.fighting?5+band*1.4:29+band*3;
 const v=c.egress,n=Math.hypot(v.x,v.y)||1,dx=v.x/n,dy=v.y/n;
 return {x:to.x+dx*step-dy*(lane*3),y:to.y+dy*step+dx*(lane*3)};
}
function view(s,team){
 return (s.squads||[]).filter(q=>q.team===team&&q.travel?.crossing).map(q=>{
  const c=q.travel.crossing;
  const wall=wallStatus(s,team);
  return {squad:q.id,site:c.id,crossed:c.crossed,queued:c.queued,capacity:c.capacity,contested:c.fighting,wallUsed:wall?.used,wallCapacity:wall?.capacity};
 });
}
function battleEdges(s,dt,api){
 const sites=s.crossings.sites.filter(a=>a.edge&&points(a.edge.fallTo));
 const guards=[];
 const levels=new Set(sites.map(a=>a.z));
 for(const q of s.squads||[])if(!q.inBuilding)for(const u of units(q))if(levels.has(u.z))guards.push({u,q});
 for(const {u,q} of guards){
  const site=sites.find(a=>a.z===u.z&&contains(a,u)&&Number.isFinite(a.edge.value));
  if(!site){if(u.edgeRead)u.edgeRead=null;continue;}
  const edge=site.edge,axis=edge.axis==='y'?'y':'x',dir=edge.direction<0?-1:1;
  const lip=(edge.value-u[axis])*dir;
  if(lip>=(edge.margin??6)||lip< -3||edge.parapet===true){u.edgeRead=null;continue;}
  let hostile=0,allied=0;
  for(const other of guards){
   if(other.u===u||other.u.z!==u.z||distance(other.u,u)>13)continue;
   const inward=(u[axis]-other.u[axis])*dir;
   if(other.q.team!==q.team&&inward>2)hostile++;
   else if(other.q.team===q.team&&inward>0)allied++;
  }
  const pressed=hostile>0&&(q.rout||q.brokenFormation||hostile>=Math.min(3,allied+2));
  if(!pressed){u.edgeRead=null;continue;}
  const e=u.edgeRead?.id===site.id?u.edgeRead:{id:site.id,seconds:0,warned:false};
  u.edgeRead=e;e.seconds+=dt;
  if(!e.warned&&e.seconds>=.35){
   e.warned=true;u.edgeStumbleUntil=s.time+.35;
   if(!q.edgeNoticeUntil||q.edgeNoticeUntil<s.time){api.say?.(s,q.name+' is losing footing at the wall edge.');q.edgeNoticeUntil=s.time+2;}
  }
  if(e.seconds<1.02||typeof api.fall!=='function')continue;
  u.edgeRead=null;
  api.fall(s,q,u,clip(edge.height??1,.89,1),{...edge.fallTo});
 }
}
function ballistaStatus(s,team){
 const g=s.crossings,unit=g?.ballistae.find(v=>v.team===team),post=g?.posts.find(p=>p.id===unit?.post);
 if(!post)return null;
 return {...post,ammo:unit.ammo,readyAt:unit.readyAt,reloading:unit.readyAt>(s.time??0)};
}
function setPost(s,team,id){
 if(s.mode!=='deploy')return false;
 const g=s.crossings,unit=g?.ballistae.find(v=>v.team===team),post=g?.posts.find(p=>p.id===id&&p.team===team);
 if(!unit||!post)return false;
 unit.post=post.id;unit.ammo=post.ammo+(team==='red'&&s.campaignPreparation==='stores'?2:0);unit.readyAt=0;
 return true;
}
function assess(s,team,target,api){
 const ballista=ballistaStatus(s,team);
 if(!ballista)return {ok:false,reason:'No ballista is assigned to this side.'};
 if(s.mode!=='battle')return {ok:false,reason:'Start the battle before firing.'};
 if(!legalTarget(target)||(target.team??'blue')===team)return {ok:false,reason:'Choose an enemy siege engine.'};
 const gap=distance(ballista,target),heading=Math.atan2(target.y-ballista.y,target.x-ballista.x);
 if(gap>ballista.range||gap<ballista.minRange)return {ok:false,reason:'Engine is outside ballista range.'};
 if(Math.abs(angle(heading,ballista.face))>ballista.arc*.5)return {ok:false,reason:'Engine is outside this post’s arc.'};
 if(!api.visible?.(s,team,target))return {ok:false,reason:'Engine has not been spotted.'};
 if(!api.line?.(s,ballista,target))return {ok:false,reason:'Solid cover blocks the shot.'};
 if(ballista.ammo<=0)return {ok:false,reason:'Ballista is out of bolts.'};
 if(ballista.reloading)return {ok:false,reason:'Ballista is reloading.'};
 return {ok:true,post:ballista};
}
function shoot(s,team,target,api){
 const decision=assess(s,team,target,api);
 if(!decision.ok)return decision;
 const g=s.crossings,p=decision.post,engine=g.ballistae.find(v=>v.team===team);
 engine.ammo--;engine.readyAt=s.time+p.reload;
 g.bolts.push({team,target:target.id,x:p.x,y:p.y,tx:target.x,ty:target.y,time:0,
   life:p.flight+distance(p,target)/580,damage:p.damage});
 api.say?.(s,'Ballista fires at '+(target.name||target.id)+'.');
 return {ok:true};
}
function tick(s,dt,api={}){
 if(!s.crossings||s.mode!=='battle'||s.paused||!Number.isFinite(dt)||dt<=0)return;
 if(s.crossings.sites.length)battleEdges(s,dt,api);
 const active=[];
 for(const bolt of s.crossings.bolts){
  bolt.time+=dt;
  if(bolt.time<bolt.life){active.push(bolt);continue;}
  const target=api.target?.(s,bolt.target)||(s.craft||[]).find(v=>v.id===bolt.target);
  if(legalTarget(target)&&distance(target,{x:bolt.tx,y:bolt.ty})<=23)api.damageCraft?.(s,target,bolt.damage,bolt.team);
 }
 s.crossings.bolts=active;
}
const api={init,deployWall,wallStatus,stepTravel,releaseFront,ratio,landing,view,ballistaStatus,setPost,assess,shoot,tick};
root.RiverCrossings=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
