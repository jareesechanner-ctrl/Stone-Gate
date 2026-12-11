(function(global){
'use strict';
const M=global.StoneMap||require('./map-data.js');
const GEO=global.RiverGeometry,March=GEO&&(global.RiverMarch||(typeof require==='function'&&require('./riverbend-march.js')));
const Town=GEO&&(global.RiverTown||(typeof require==='function'&&require('./riverbend-town.js')));
const Siege=Town&&(global.RiverSiege||(typeof require==='function'&&require('./riverbend-siege.js')));
const Ambush=Town&&(global.RiverAmbush||(typeof require==='function'&&require('./riverbend-ambush.js')));
const Motion=GEO&&(global.RiverMotion||(typeof require==='function'&&require('./riverbend-motion.js')));
const Flow=GEO&&(global.RiverFlow||(typeof require==='function'&&require('./riverbend-flow.js')));
const Friction=GEO&&(global.RiverFriction||(typeof require==='function'&&require('./riverbend-friction.js')));
const Morale=GEO&&(global.RiverMorale||(typeof require==='function'&&require('./riverbend-morale.js')));
const mod=(name,path)=>GEO&&(global[name]||(typeof require==='function'&&require(path)));
const Foundation=mod('RiverFoundation','./riverbend-foundation.js'),Plans=mod('RiverPlans','./riverbend-plans.js'),Weather=mod('RiverWeather','./riverbend-weather.js');
const Ground=mod('RiverGround','./riverbend-ground-tactics.js'),Cross=mod('RiverCrossings','./riverbend-crossings.js'),Dispatch=mod('RiverDispatch','./riverbend-dispatch.js');
const N=M.nodes,edges=M.edges,nodes=M.orderNodes;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), p=(key)=>({x:N[key][0],y:N[key][1],z:N[key][2]});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const outerMouth=M.openings[0];
const atGateMouth=q=>M.gatePassage.nodes.includes(q.node)&&q.x>M.gatePassage.queueX&&(!outerMouth||q.x<=outerMouth.x1+13);
const count=q=>q.units.filter(u=>u.hp>0).length;
function arrowSeconds(distance){
 // Close shots retain the old rhythm; the longer ones get visible hang time.
 const extra=clamp((distance-48)/155,0,1);
 return Math.min(.56,.18+distance*.0015)+.36*extra;
}
// Optional playtest presentation feed. No fields are added to the simulation or its replay.
function visual(unit,kind,time,data){
 if(global.RiverAngleArt)try{global.RiverAngleArt.note?.(unit,kind,time,data);}catch{/* artwork cannot stop the simulation */}
}
const CFG=global.StoneConfig||require('./config.js');
const F=global.StoneForm||require('./formations.js');
const R=global.StoneRival||require('./ai-formations.js');
const Clash=global.StoneClash||require('./clash.js');
const L=global.StoneLayers||require('./layers.js');
const Will=global.StoneWill||require('./at-will.js');
const Defense=global.StoneDefense||require('./defense-rules.js');
const AttackAI=global.StoneAttackAI||require('./attack-ai.js');
const HOLD_TIME=70;
const player=s=>s.playerTeam||'blue';
const mine=(s,q)=>q&&q.team===player(s);
const turnBy=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const turnTo=(a,b,most)=>a+clamp(turnBy(a,b),-most,most);
const inArc=(facing,from,to)=>Math.abs(turnBy(facing,Math.atan2(to.y-from.y,to.x-from.x)))<=CFG.facing.arc+1e-9;
const shut=(s,q,gate)=>s.gates[gate]>0&&!(gate==='inner'&&q.team==='red');
/** Moves a point on the ground out of any wall, by the shortest way. */
function outOfWalls(s,q,pt){
 for(const w of M.walls){
  if(pt.x<=w.x0||pt.x>=w.x1||pt.y<=w.y0||pt.y>=w.y1||w.gate&&!shut(s,q,w.gate))continue;
  const left=pt.x-w.x0,right=w.x1-pt.x,up=pt.y-w.y0,down=w.y1-pt.y,least=Math.min(left,right,up,down);
  if(least===left)pt.x=w.x0;else if(least===right)pt.x=w.x1;else if(least===up)pt.y=w.y0;else pt.y=w.y1;
 }
 return pt;
}
function random(s){s.seed=(s.seed*1664525+1013904223)>>>0;return s.seed/4294967296;}
function say(s,msg){if(s.log[0]?.msg===msg)return;s.log.unshift({msg,time:s.time});s.log.length=Math.min(CFG.report.log,s.log.length);}
function status(s,id){return s.craft.find(c=>c.id===id);}
/** A battle at deployment. The same seed and the same orders on the same ticks give the same battle. */
function fresh(seed=345011,scenario='assault'){
 const s={mode:'deploy',shortKingsSiege:!!global.SiegeShortKings,scenario:scenario==='defense'?'defense':'assault',playerTeam:scenario==='defense'?'red':'blue',time:0,defenseDeadline:scenario==='defense'?HOLD_TIME:null,seed:seed>>>0,gates:{...M.gates},gatehouse:0,keep:0,won:false,craft:global.StoneCraft.newCraft(),
 squads:M.squads.map(([id,name,team,role,x,y,legacyN,node])=>{const n=global.SiegeShortKings?Math.min(8,legacyN):legacyN;return ({id,name,team,role,x,y,n,node,z:N[node][2],formation:'line',morale:CFG.morale.start,ammo:role==='archers'?CFG.ranged.ammo:0,orders:[],engaging:null,coveredUntil:0,path:[],travel:null,contactAt:-9,looseAt:-9,pinnedAt:-9,touched:null,moving:false,face:team==='blue'?0:Math.PI,wanted:null,units:Array.from({length:n},(_,i)=>({i,x:x+((i%5)-2)*8,y:y+(Math.floor(i/5)-1)*8,z:N[node][2],hp:i===0?CFG.health.officer:CFG.health.soldier,cd:i*.04,angle:team==='blue'?0:Math.PI,disorder:0})),ai:'',actionUntil:0,acted:false});}),nextAI:0,log:[],projectiles:[],fx:[],failed:false,shock:false,fallBack:false,terrainVersion:0};
 if(Town){Town.init(s);Siege.init(s,M);}
 for(const c of s.craft)c.enabled=c.id==='ram'||c.id==='ladder'||c.id==='tower';
 // A standing inner line gives retreating defenders somewhere real to regroup.
 if(s.scenario==='defense'){
  const source=s.squads.find(v=>v.id==='redgate'),[x,y,z]=N.inner;
  const n=global.SiegeShortKings?8:18;
  const ward={...source,id:'innerward',name:'Inner Ward',x,y,z,node:'inner',n,orders:[],path:[],units:Array.from({length:n},(_,i)=>({i,x,y,z,hp:i===0?CFG.health.officer:CFG.health.soldier,cd:i*.04,angle:Math.PI,disorder:0}))};
  s.squads.push(ward);F.set(s,ward,'guard');place(s,ward);
  const q=id=>s.squads.find(v=>v.id===id);
  const south=q('redsouth');south.y=GEO?N.swall[1]:474;south.face=Math.PI/2;south.wanted=Math.PI/2;
  for(const [id,drill] of [['redsouth','guard'],['redgate','pike'],['chief','guard']]){F.set(s,q(id),drill);place(s,q(id));}
 }
 global.FieldHeroes?.assign(s,'siege');
 global.SiegeShortKings?.bind(s);
 if(GEO)for(const q of s.squads)place(s,q);
 return s;
}
function route(s,from,to,q,ignoreClosed=false){
 if(!N[from]||!N[to]||from===to)return [];
 const open=new Set(Object.keys(N)),cost={[from]:0},via={};
 while(open.size){let best=null;for(const x of open)if(cost[x]!=null&&(!best||cost[x]<cost[best]))best=x;
 if(best===null)break;open.delete(best);if(best===to){const out=[];while(via[best]){out.unshift({key:best,kind:via[best][1]});best=via[best][0];}return out;}
 for(const [a,b,k] of (s.foundation?[...edges,...M.foundation.edges]:edges)){const t=a===best?b:b===best?a:null;if(!open.has(t))continue;
 if(!s.foundation&&[best,t].some(key=>key==='breachField'||key==='breachCourt'))continue;
 if(k==='breach'&&(!s.foundation||!ignoreClosed&&s.gates.breach>0||q.role==='cavalry'))continue;
 if(s.foundation&&Ground?.blocksMove(s,q,p(best),p(t))&&!q.clearingPath)continue;
 if(!ignoreClosed&&(k==='outer'||k==='inner'||k==='innerFoot')&&shut(s,q,k==='innerFoot'?'inner':k))continue;
 if(k==='ladder'||k==='tower'){if(q.team==='red'||q.role==='cavalry'||!(ignoreClosed?status(s,k).enabled:global.StoneCraft.routeReady(status(s,k))))continue;}
 if(q.role==='cavalry'&&(N[t][2]||k==='foot'||k==='innerFoot'))continue;
 const d=cost[best]+dist(p(best),p(t))+(k==='ladder'?145:k==='tower'?52:0);
 if(cost[t]==null||d<cost[t]){cost[t]=d;via[t]=[best,k];}
 }}
 return [];
}
function engineWhy(c){
 const name=c.id==='tower'?'siege tower':'ladders';
 if(!c.enabled)return name+' not deployed';
 if(c.status==='repelled')return name+' pushed off the wall';
 if(c.hp<=0||c.status==='destroyed')return name+' destroyed';
 return name+' not in place yet';
}
/** In a few words, what stands between a squad and a node. */
function why(s,q,key){
 if(q.role==='cavalry'&&N[key][2])return 'horses cannot climb';
 for(const {kind} of route(s,q.node,key,q,true)){
  if((kind==='outer'||kind==='inner'||kind==='innerFoot')&&shut(s,q,kind==='innerFoot'?'inner':kind))return (kind==='outer'?'outer':'inner')+' gate closed';
  if((kind==='ladder'||kind==='tower')&&!global.StoneCraft.routeReady(status(s,kind)))return engineWhy(status(s,kind));
 }
 return GEO&&q.role==='cavalry'?'horses need the river road':'no way through';
}
function goto(s,q,key){if(q.travel)return;const sig=q.node+'-'+key+'-'+(s.terrainVersion||0)+'-'+s.gates.outer+'-'+s.gates.inner+'-'+s.craft.map(c=>global.StoneCraft.routeReady(c)).join('');if(sig!==q.sig){q.sig=sig;q.path=route(s,q.node,key,q);q.why=q.path.length?null:why(s,q,key);}}
function move(q,x,y,dt,speed,s){const d=Math.hypot(q.x-x,q.y-y);if(d>.01){const step=Math.min(d,dt*speed);let ux=(x-q.x)/d,uy=(y-q.y)/d;
 if(Flow&&s&&q.z===0&&!q.travel&&!q.narrowHop&&current(q)?.type!=='CREW'&&room(q.x,q.y,0)===room(x,y,0)&&d>7&&GEO.obstructed(s,q,q.x+ux*7,q.y+uy*7)){
  const a=Flow.steer(s,q,q.x,q.y,x,y);if(a){ux=a.x;uy=a.y;}
 }
 const nx=q.x+ux*step,ny=q.y+uy*step;
 if(s?.foundation&&!q.clearingPath&&Ground?.blocksMove(s,q,q,{x:nx,y:ny})){q.blocked=true;q.why='Barricade blocks this lane';return false;}
 if(GEO&&q.z===0&&s)GEO.step(s,q,q,nx,ny);else{q.x=nx;q.y=ny;}}return d<3;}
function nearest(keys,x,y){return keys.reduce((a,b)=>Math.hypot(N[a][0]-x,N[a][1]-y)<Math.hypot(N[b][0]-x,N[b][1]-y)?a:b);}
function moveOrder(x,y){
 const R=M.clickRegions;
 const keys=M.clickNodes[GEO?M.roomKey(x,y):x<R.westX?'west':x<R.wallX?'wall':x>R.keep.x&&y>R.keep.y[0]&&y<R.keep.y[1]?'keep':'court'];
 const key=nearest(keys,x,y);
 return {type:'move',key,x:key==='field'?clamp(x,...M.fieldMove.x):undefined,y:key==='field'?clamp(y,...M.fieldMove.y):undefined};
}
/* Orders are plain data: {type, params, trigger, status}. A squad's orders run first in, first out;
 * orders[0] is the current one. The player and the enemy commander both go through issueOrder.
 * Types: MOVE {key,x,y,facing}, ATTACK {target}, HOLD {facing}, HALT, WAIT {seconds},
 * CHANGE_FORMATION {name}, ATTACK_MOVE {key,x,y}, GUARD {friend} or {key,x,y}, RETREAT {key,x,y}, SECURE {target,key}, ASSAULT_GATE {target,key}, CROSS {engine,key},
 * CREW {target}, and FLEE {key} for a broken squad. */
const current=q=>q.orders[0]||null;
const make=(type,params={})=>({type,params:Object.fromEntries(Object.entries(params).filter(([,v])=>v!==undefined)),trigger:null,status:'pending'});
const ready=(s,q)=>q&&!q.rout&&q.morale>=CFG.morale.breaks&&count(q)>0;
/** Forgets what the squad was doing, so the order at the head starts clean. */
function reset(q){q.sig=null;q.path=[];q.blocked=false;q.touched=null;q.engaging=null;if(q.will)q.will.post=null;}
/** Starts the order at the head. A formation change takes no time, so the one behind it follows at once. */
function activate(s,q){
 let o;
 while((o=current(q))){
  reset(q);o.status='active';
  if(o.type==='RETREAT')q.coveredUntil=s.time+CFG.orders.retreatCover;
  if(o.type==='HOLD')o.base=o.params.facing??q.face;
  if(o.type!=='CHANGE_FORMATION')return;
  F.set(s,q,o.params.name);o.status='done';
  if(q.orders.length===1)return;
  q.orders.shift();
 }
}
/** Gives a squad an order, in place of its queue or behind it. Returns false when refused.
 * During deployment orders can only be planned: they are carried out when the battle begins. */
function issueOrder(s,q,order,append=false){
 if(!q||!order||s.mode==='ended')return false;
 if(order.type==='CHANGE_FORMATION'){
  if(!ready(s,q)||!F.eligible(q,order.params.name))return false;
  // An immediate change of formation leaves the other orders running.
  if(!append){const changed=q.formation!==order.params.name;const ok=F.set(s,q,order.params.name);if(ok&&changed&&s.mode==='deploy')place(s,q);return ok;}
 }
 if(!ready(s,q))return false;
 if(Town&&q.inBuilding&&['MOVE','ATTACK_MOVE','FLEE','RETREAT','ATTACK','GUARD','SECURE','CROSS','CREW'].includes(order.type))Town.leave(s,q,m=>say(s,m));
 if(order.type==='HALT'){Will.interrupt(q,order,append);q.orders=[];reset(q);return true;}
 if(s.mode==='deploy'&&!append)return false;
 const entry=make(order.type,{...order.params});
 if(!append){Will.interrupt(q,order,append);q.orders=[entry];activate(s,q);return true;}
 // A finished order makes way for the new one.
 const head=current(q),finished=head&&head.status==='done';
 if(q.orders.length-(finished?1:0)>CFG.orders.queueLimit)return false;
 if(finished)q.orders.shift();
 q.orders.push(entry);
 if(s.mode==='battle'&&q.orders.length===1)activate(s,q);
 return true;
}
function moveParams(x,y,facing,pace){
 const R=M.clickRegions;
 const keys=M.clickNodes[GEO?M.roomKey(x,y):x<R.westX?'west':x<R.wallX?'wall':x>R.keep.x&&y>R.keep.y[0]&&y<R.keep.y[1]?'keep':'court'];
 const key=nearest(keys,x,y);
 return {key,x:key==='field'?clamp(x,...M.fieldMove.x):undefined,y:key==='field'?clamp(y,...M.fieldMove.y):undefined,facing,pace};
}
/** Stops a squad where it is. A crossing already under way is finished first. */
function hold(s,q,facing){
 if(s.mode!=='battle')return false;
 return issueOrder(s,q,make('HOLD',facing==null?{}:{facing}));
}
/** Stops a squad and turns it to an angle. */
function turn(s,q,angle){return Number.isFinite(angle)&&hold(s,q,angle);}
/** Stops a squad and forgets everything it was told. */
function halt(s,q){return issueOrder(s,q,make('HALT'));}
/** Stands for a time before the next order. Always joins the back of the queue. */
function wait(s,q,seconds=CFG.orders.waitSeconds){
 return seconds>0&&issueOrder(s,q,make('WAIT',{seconds}),true);
}
/** Adds a move or an attack to carry out after what the squad is already doing. */
function queue(s,q,{x,y,target,face,pace}){
 if(!mine(s,q))return false;
 if(target){
  const e=s.squads.find(v=>v.id===target&&v.team!==q.team);
  if(!e||!count(e))return false;
  return issueOrder(s,q,make('ATTACK',{target}),true);
 }
 return issueOrder(s,q,make('MOVE',moveParams(x,y,face,pace)),true);
}
/** A click on the ground: placement during deployment, a march in battle. */
function place(s,q){let i=0;const living=count(q);
 for(const u of q.units){if(u.hp<=0)continue;
 const raw=i++,rank=q.king?.hp>0&&global.SiegeShortKings?.open(s,q,q)?global.GateWardInitiative.protectedRank(q,raw,living):raw;
 const loc=slot(s,q,rank);
 if(GEO&&q.z===0&&GEO.obstructed(s,q,loc.x,loc.y)){
  for(let k=.92;k>=0;k-=.08){const x=q.x+(loc.x-q.x)*k,y=q.y+(loc.y-q.y)*k;
   if(!GEO.obstructed(s,q,x,y)){loc.x=x;loc.y=y;break;}}
 }u.x=loc.x;u.y=loc.y;u.z=q.z;u.angle=slotFace(s,q,rank);}}
function groundOrder(s,q,x,y,face,pace){
 if(!mine(s,q))return false;
 if(s.mode==='deploy'){
  if(q.team==='blue'){
   if(x>M.deploy.maxX)return false;q.x=clamp(x,...M.deploy.x);q.y=clamp(y,...M.deploy.y);q.node='field';q.z=0;
  }else if(GEO){
   const region=M.roomKey(x,y);if(region==='west'||region==='court'&&GEO.obstructed(s,q,x,y))return false;
   if(region==='wall'&&q.role==='cavalry')return false;
   const key=nearest(M.clickNodes[region],x,y);
   if(s.foundation&&N[key][2]===1&&q.z!==1&&count(q)>(Cross?.wallStatus?.(s,q.team)?.available??Infinity)){
    say(s,'Not enough room on the wall walk for that squad. Keep it below the stairs as relief.');return false;
   }
   q.node=key;q.z=N[key][2];q.x=N[key][0];q.y=N[key][1];
  }else{
   if(x<426||x>807||y<158||y>539)return false;
   if(x<454){
    if(q.role==='cavalry')return false;
    q.node=nearest(['nwall','mwall','swall'],x,y);q.x=440;q.y=clamp(y,166,529);q.z=1;
   }else{
    const key=nearest(['hold','yard','courtN','courtS','ig','nd','sd'],x,y);
    q.node=key;q.x=Math.max(466,x);q.y=y;q.z=0;
   }
  }
  if(face!=null)q.face=face;place(s,q);return true;
 }
 return issueOrder(s,q,make('MOVE',moveParams(x,y,face,pace)));
}
/** Advances to a point, fighting any enemy met on the way. */
function attackMove(s,q,{x,y,append,pace}){
 if(!mine(s,q))return false;
 return issueOrder(s,q,make('ATTACK_MOVE',moveParams(x,y,undefined,pace)),append||s.mode==='deploy');
}
/** Protects a friendly squad, or a point. */
function guard(s,q,{friend,x,y,append,reinforce}){
 if(!mine(s,q))return false;
 if(friend&&!s.squads.some(v=>v.id===friend&&v.team===q.team&&v!==q&&count(v)))return false;
 return issueOrder(s,q,make('GUARD',friend?{friend,...(reinforce?{reinforce:true}:{})}:moveParams(x,y)),append||s.mode==='deploy');
}
/** Breaks off and makes for the edge of the staging field. */
function retreat(s,q,{append,x,y}={}){
 if(!mine(s,q))return false;
 const goal=Motion&&Number.isFinite(x)&&Number.isFinite(y)?moveParams(x,y):q.team==='red'?{key:q.z===1?(q.y<350?'nd':'sd'):'ig'}:
  {key:'field',x:Motion?clamp(Math.min(q.x-42,M.deploy.maxX-CFG.orders.retreatDepth),...M.fieldMove.x):M.deploy.maxX-CFG.orders.retreatDepth,y:clamp(q.y,...M.fieldMove.y)};
 return issueOrder(s,q,make('RETREAT',goal),append||s.mode==='deploy');
}
/** Takes one order out of a squad's queue. */
function removeOrder(s,q,index){
 if(!mine(s,q)||s.mode==='ended'||q.rout||!q.orders[index])return false;
 q.orders.splice(index,1);
 if(index===0){reset(q);if(s.mode==='battle')activate(s,q);}
 return true;
}
/** Moves the point an order leads to. Orders aimed at a squad or an engine cannot be moved. */
function editOrder(s,q,index,x,y){
 const o=mine(s,q)&&!q.rout&&s.mode!=='ended'?q.orders[index]:null;
 if(!o||!['MOVE','ATTACK_MOVE','GUARD','RETREAT'].includes(o.type)||o.params.friend)return false;
 o.params=make(o.type,moveParams(x,y,o.params.facing,o.params.pace)).params;
 if(index===0){reset(q);o.status=s.mode==='battle'?'active':'pending';}
 return true;
}
/** Where a march to a clicked point would end. */
const landing=(x,y)=>spot(moveParams(x,y));
/** How fast a squad marches. */
function pace(q){return CFG.move.speed[q.role]*F.get(q.formation).pace*(q.brokenFormation?.83:1)*(q.scout?1.15:1);}
/** The ground a squad's ranks cover, for showing where it will stand. */
function footprint(q){
 return F.footprint(q,count(q));
}
function ramCrewCheck(s,q){
 const ram=status(s,'ram');
 if(player(s)!=='blue')return 'The ram belongs to the attackers.';
 if(!ram?.enabled)return 'The ram is not in this loadout.';
 if(s.gates.outer<=0||ram.status==='spent')return 'The outer gate is already open.';
 if(ram.hp<=0||ram.status==='destroyed')return 'The ram has been destroyed.';
 if(!q||q.team!==player(s)||!['swords','spears'].includes(q.role))return 'Choose swords or spears for the ram crew.';
 if(!ready(s,q)||q.morale<=CFG.craft.crewBreaks||count(q)<CFG.craft.minCrew)return 'The crew needs at least three steady soldiers.';
 if(q.z!==0||q.travel||q.inBuilding||q.x>M.openings[0].x0)return 'The crew must be on the ground outside the castle.';
 return null;
}
function ramCrew(s,q){
 if(s.mode!=='battle')return false;
 const reason=ramCrewCheck(s,q);
 if(reason){say(s,reason);return false;}
 const ram=status(s,'ram');
 if(ram.crew===q.id&&current(q)?.params.target==='ram')return true;
 if(!command(s,q,'ram'))return false;
 Plans?.cancelSquad(s,q.id,planAdapter,'assigned to the ram');
 Will.interrupt(q,{type:'CREW'},false);
 say(s,q.name+' assigned to the ram. It will advance as soon as the crew reaches it.');
 return true;
}
/** An order to a named thing: a siege engine, an enemy squad or an objective. */
function command(s,q,id,asAI=false){
 if(!(asAI?q&&q.team==='blue':mine(s,q))||s.mode!=='battle'||!ready(s,q))return false;
 const c=status(s,id);
 if(c){
  if(q.team!=='blue'||!c.enabled)return false;
  if(global.StoneCraft.routeReady(c)&&id!=='ram'){
   if(q.role==='cavalry'){say(s,'Mounted troops can only enter through the gates.');return false;}
   return issueOrder(s,q,make('CROSS',{engine:id,key:id==='ladder'?'nwall':'swall'}));
  }
  if(id==='ram'&&s.gates.outer===0)return issueOrder(s,q,make('SECURE',{target:'gatehouse',key:'hold'}));
  const ok=global.StoneCraft.assign(s,q,id);
  if(!ok)say(s,'Choose swords or spears to crew available siege craft.');else reset(q);
  return ok;
 }
 const target=s.squads.find(v=>v.id===id&&v.team!==q.team);
 if(target&&count(target)&&!target.inBuilding&&(!GEO||asAI||GEO.visible(s,target)))return issueOrder(s,q,make('ATTACK',{target:id}));
 const key=nodes[id]||id;if(!N[key])return false;
 return issueOrder(s,q,make(id==='inner'?'ASSAULT_GATE':'SECURE',{target:id,key}));
}
/** Geometry plus an ordinary path check; both are read-only so the mouse preview can use them. */
function layerPreview(s,slots,anchor,team='blue'){
 const plan=L.preview(s,slots,anchor,{team});
 if(!plan.ok)return plan;
 for(const pos of plan.positions){
  const q=s.squads.find(v=>v.id===pos.id);
  if(!ready(s,q)||!N[pos.key]||s.mode==='battle'&&q.node!==pos.key&&!route(s,q.node,pos.key,q).length)
   return {...plan,ok:false,reason:q.name+' has no open route to that position.'};
 }
 return plan;
}
/** Commits all slots or none. Slot geometry is the same for the player and rivals. */
function applyLayer(s,slots,anchor,team='blue'){
 if(s.mode!=='deploy'&&s.mode!=='battle')return false;
 const plan=layerPreview(s,slots,anchor,team);
 if(!plan.ok){if(team==='blue')say(s,plan.reason||'That line will not fit here.');return false;}
 const members=plan.positions.map(pos=>({pos,q:s.squads.find(v=>v.id===pos.id)}));
 const shared=Math.min(...members.map(({q})=>pace(q)));
 const placements=members.map(({pos,q})=>{
  if(s.mode==='deploy'){
   q.x=pos.x;q.y=pos.y;q.node=pos.key;q.z=0;q.face=pos.face;q.wanted=pos.face;q.orders=[];reset(q);place(s,q);
  }else{
   issueOrder(s,q,make('MOVE',{key:pos.key,x:pos.x,y:pos.y,facing:pos.face,pace:shared}));
   issueOrder(s,q,make('HOLD',{facing:pos.face}),true);
  }
  return {...pos};
 });
 const prev=s.layerPlans?.[team];
 if(prev)for(const q of s.squads)if(q.team===team&&q.layerTag)delete q.layerTag;
 (s.layerPlans??={})[team]={placements,reserve:placements.find(p=>p.slot==='reserve')?.id||null,released:false};
 for(const pos of placements){const q=s.squads.find(v=>v.id===pos.id);q.layerTag=pos.slot;}
 say(s,team==='blue'?'Battle line placed. The reserve holds its slot until released.':'The castellan forms a second line in the courtyard.');
 return true;
}
function commitReserve(s,id,target,team='blue'){
 const plan=s.layerPlans?.[team];
 if(s.mode!=='battle'||!plan||plan.released||plan.reserve!==id)return false;
 const reserve=s.squads.find(q=>q.id===id&&q.team===team);
 const front=plan.placements.filter(p=>p.slot.startsWith('front')).map(p=>s.squads.find(q=>q.id===p.id&&q.team===team)).filter(q=>ready(s,q));
 const to=target?front.find(q=>q.id===target):front[0];
 if(!ready(s,reserve)||!to||reserve===to||reserve.travel||current(reserve)?.type==='CREW')return false;
 if(!issueOrder(s,reserve,make('GUARD',{friend:to.id,reinforce:true})))return false;
 plan.released=true;reserve.layerTag='committed';
 say(s,reserve.name+' released to support '+to.name+'.');
 return true;
}
function formation(s,q,name,append){return issueOrder(s,q,make('CHANGE_FORMATION',{name}),append);}
function active(s,q){if(!q||s.mode!=='battle'||s.time<q.actionUntil||!count(q))return false;
 if(q.role==='archers'&&s.shortKingsSiege&&global.SiegeShortKings)return global.SiegeShortKings.command(s,q,'archer-volley');
 if(q.role==='archers'){if(q.ammo<CFG.ability.volley.minAmmo){say(s,'Not enough arrows for a volley.');return false;}q.volleyUntil=s.time+CFG.ability.volley.lasts;q.actionUntil=s.time+CFG.ability.volley.again;}
 else if(q.role==='cavalry'){q.chargeUntil=s.time+CFG.ability.charge.lasts;q.actionUntil=s.time+CFG.ability.charge.again;}
 else{if(q.formation!=='pike'&&q.formation!=='square'&&q.formation!=='testudo')F.set(s,q,'guard');q.braceUntil=s.time+CFG.ability.brace.lasts;q.actionUntil=s.time+CFG.ability.brace.again;}
 return true;
}
function combatStyle(s,q,id){
 return global.RiverCombatDock?.command(s,q,id,{say,shove:shieldPush,
  archer:(s,q,id)=>global.SiegeShortKings?.command(s,q,id)??false,
  brace:(s,q)=>{if(!F.set(s,q,'pike'))return false;q.braceUntil=s.time+CFG.ability.brace.lasts;q.actionUntil=s.time+CFG.ability.brace.again;return true;},
  charge:(s,q)=>{if(!canHorseCharge(q)){say(s,'The cavalry needs a clear road to build speed.');return false;}F.set(s,q,'wedge');return active(s,q);}
 })??false;
}
function shieldPush(s,q){
 if(!q||q.team!==player(s)||q.role!=='swords'||s.mode!=='battle'||q.rout||q.travel||q.z!==0||q.inBuilding||
    q.brokenFormation||q.morale<30||s.time<(q.nextShieldPush??0))return false;
 const enemy=s.squads.filter(v=>v.team!==q.team&&!v.z&&!v.travel&&!v.inBuilding&&!v.rout&&count(v)&&dist(v,q)<66);
 const pairs=[];
 for(const a of q.units){
  if(a.hp<=0||a.fall||a.longSword||a.frontRank===false||a.disorder>s.time)continue;
  for(const v of enemy)for(const b of v.units){
   if(b.hp<=0||b.fall||b.z!==a.z||b.shovedUntil>s.time)continue;
   const d=dist(a,b);if(d<.5||d>12.5||!inArc(q.face,a,b)||!inArc(a.angle,a,b)||!canReach(s,a,b,false))continue;
   pairs.push({a,b,v,d});
  }
 }
 if(!pairs.length){say(s,q.name+': Shield Push needs a rival just in front of the shield line.');return false;}
 const used=new Set(),victims=new Set();let shoved=0,checked=0;
 pairs.sort((x,y)=>x.d-y.d||x.a.i-y.a.i||x.b.i-y.b.i);
 for(const {a,b,v,d} of pairs){
  if(used.size>=4||used.has(a)||victims.has(b))continue;
  used.add(a);victims.add(b);
  const fi=Math.atan2(b.y-a.y,b.x-a.x);
  a.bashAt=s.time;a.bashFacing=fi;a.cd=Math.max(a.cd,.43);
  const facing=inArc(b.angle,b,a)&&!v.brokenFormation;
  if(v.role==='cavalry'||facing&&F.brace(s,v,true)){checked++;continue;}
  const force=facing&&v.formation==='guard'&&F.settled(s,v)?2.1:6.2;
  b.shovedUntil=s.time+.30;b.shove={x:Math.cos(fi)*force,y:Math.sin(fi)*force,end:b.shovedUntil};
  b.disorder=Math.max(b.disorder??0,s.time+.43);b.cd=Math.max(b.cd,.46);shoved++;
 }
 q.nextShieldPush=s.time+7;
 say(s,q.name+(shoved?' pushes back '+shoved+' rival'+(shoved===1?'':'s')+'.':' pushes, but the opposing line stands firm.')+(shoved&&checked?' Some defenders stand firm.':''));
 return true;
}
function resolveShieldPush(s,dt,q,u){
 const a=u.shove;if(!a)return;
 if(s.time<=a.end+1e-8&&u.hp>0&&!u.z&&!u.fall){
  const k=Math.min(1,dt/.30),x=u.x+a.x*k,y=u.y+a.y*k;
  if(!s.foundation||!Ground?.blocksMove(s,q,u,{x,y}))GEO.step(s,q,u,x,y);
 }else delete u.shove;
}
function prepareDrill(s){
 if(s.commandPost?.mode!=='academy')return;
 s.gates.outer=0;s.terrainVersion++;
 const q=s.squads.find(v=>v.id==='chief'&&v.team!==player(s));
 if(q&&player(s)==='blue'){
  const node=s.drillVariant?'courtS':'hold',at=p(node);
  Object.assign(q,{x:at.x,y:at.y,z:at.z,node});place(s,q);
 }
}
function execute(s){if(s.mode!=='deploy')return false;if(s.scenario!=='defense'&&!s.craft.some(c=>c.enabled))return false;s.mode='battle';prepareDrill(s);for(const q of s.squads){
 if(s.scenario==='defense'&&q.team==='red'&&!q.orders.length&&['rednorth','redsouth','redgate','innerward'].includes(q.id))q.orders=[make('HOLD',{facing:q.face})];
 activate(s,q);
 }say(s,s.scenario==='defense'?'Scouts report an approaching army. Read the approaches and place your reserves.':'Assault begun. Select infantry, then click a siege engine.');return true;}
function inside(q){return q.z===0&&q.x>M.courtyard.x[0]&&q.x<M.courtyard.x[1];}
const BPressure=(s,q)=>Clash.meter(s,q)?.pressure||0;
const defensiveAPI={
 count,clash:Clash.meter,say,formation,
 visible:(s,q,e)=>dist(q,e)<196&&canReach(s,q,e,q.role==='archers'||q.z===1),
 ready:(s,q)=>ready(s,q)&&!q.travel,
 send:(s,q,o)=>issueOrder(s,q,o)
};
const attackAPI={count,say,active,visible:(s,q,e)=>dist(q,e)<190&&canReach(s,q,e,q.role==='archers')&&(!s.foundation||canObserve(s,'blue',e.x,e.y,e)),
 command:(s,q,id)=>command(s,q,id,true),send:(s,q,o)=>issueOrder(s,q,o),formation};
function defenseView(s){
 const d=Defense.view(s,defensiveAPI);
 return {...d,attackPhase:s.scenario==='defense'?(s.attackAI?.label||'Approaching'):null,clock:s.scenario==='defense'?Math.max(0,(s.defenseDeadline??HOLD_TIME)-s.time):null};
}
function rallyCue(s,q){
 const ok=Clash.rally(s,q);
 if(ok)for(const u of q.units)if(u.hp>0)visual(u,'rally',s.time);
 return ok;
}
function defenseOrder(s,o){
 if(s.playerTeam!=='red')return false;
 return Defense.order(s,o,defensiveAPI,{automated:false});
}
function loseCastellan(s){
 const boss=s.squads.find(q=>q.id==='chief');
 if(boss&&!boss.units[0].hp&&!s.shock){s.shock=true;for(const d of s.squads.filter(q=>q.team==='red'))d.morale=Math.max(0,d.morale-CFG.morale.castellanFallen);say(s,'The castellan has fallen. The defense loses coordination.');}
}
function decide(s){
 if(s.time<s.nextAI)return;s.nextAI=s.time+CFG.ai.thinks;
 const blues=s.squads.filter(q=>q.team==='blue'&&count(q)&&q.morale>=CFG.morale.breaks);
 const boss=s.squads.find(q=>q.id==='chief');
 loseCastellan(s);
 const near=(x,y,r,z)=>blues.filter(q=>(z==null||q.z===z)&&Math.hypot(q.x-x,q.y-y)<r).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
 const north=status(s,'ladder'),south=status(s,'tower'),ram=status(s,'ram');
 const W=M.watch,northThreat=near(...W.north.wall)||near(...W.north.foot),southThreat=near(...W.south.wall)||near(...W.south.foot);
 const hold=near(...W.gate),deep=blues.find(q=>inside(q)&&q.x>M.courtyard.deepX);
 if(!s.fallBack&&(s.gatehouse>=1&&(deep||blues.filter(inside).length>=2)||s.gates.inner<=0)){s.fallBack=true;say(s,'The defenders fall back toward the keep.');}
 // The rival uses the same layer orders, only after observing an attacker already in the courtyard.
 const redGate=s.squads.find(q=>q.id==='redgate'),redBows=s.squads.find(q=>q.id==='redbow');
 const visibleCourt=blues.filter(q=>inside(q)&&q.x>465&&[redGate,redBows,boss].some(d=>ready(s,d)&&d.z===q.z&&dist(d,q)<128&&canReach(s,d,q,true)));
 const wallThreat=northThreat?.z===1||southThreat?.z===1;
 let line=s.layerPlans?.red;
 if(!line&&!s.fallBack&&!s.shock&&!wallThreat&&s.gates.outer<=0&&visibleCourt.length&&[redGate,redBows,boss].every(q=>ready(s,q)&&q.z===0)){
  applyLayer(s,{'front-left':redGate.id,support:redBows.id,reserve:boss.id},M.layerAnchor||{x:606,y:365,face:Math.PI},'red');
  line=s.layerPlans?.red;
 }
 if(line&&!line.ended){
  if(s.fallBack||s.shock||wallThreat||!ready(s,redGate)){line.ended=true;}
  else if(visibleCourt.length>=2||BPressure(s,redGate)>.5)commitReserve(s,line.reserve,redGate.id,'red');
 }
 for(const q of s.squads.filter(q=>q.team==='red'&&q.morale>=CFG.morale.breaks&&count(q))){
 if(global.RiverManeuvers?.busy(s,q)||q.regroup||q.pursuit||q.defenseAssignment?.until>s.time||q.townUntil>s.time||q.inBuilding)continue;
 if(line&&!line.ended&&line.placements.some(p=>p.id===q.id)){
  const threatened=visibleCourt.filter(v=>dist(q,v)<128).sort((a,b)=>dist(q,a)-dist(q,b))[0];
  const front=q.layerTag?.startsWith('front');
  const drill=R.select(s,q,{key:q.node,ai:'Hold courtyard line',seen:threatened,distance:threatened?dist(q,threatened):Infinity,postDistance:0});
  if(drill&&drill!==q.formation&&F.eligible(q,drill))formation(s,q,drill,false);
  if(q.brokenFormation&&q.morale>=CFG.morale.breaks)rallyCue(s,q);
  q.ai=q.layerTag==='reserve'?'Hold courtyard reserve':q.layerTag==='committed'?'Reinforce courtyard front':front?'Hold courtyard front':'Support courtyard front';
  continue;
 }
 let key=q.node,t=null,ai='';
 if(s.fallBack&&!s.shock){
  key='keep';t=near(...W.keep);ai='Fall back to keep';
 }else if(q.wallReserveFor){
  const north=q.wallReserveFor==='rednorth', wall=north?'nwall':'swall', stairs=north?'nd':'sd';
  const holder=s.squads.find(a=>a.id===q.wallReserveFor), threat=north?northThreat:southThreat;
  const room=Cross?.wallStatus?.(s,'red');
  const local=threat?.z===1&&canObserve(s,'red',threat.x,threat.y,threat);
  const steps=q.travel?.kind==='stair'&&q.travel.to===(north?'ns':'ss');
  const weak=!holder||holder.z!==1||count(holder)<=2||holder.brokenFormation;
  const relieve=q.z===1||steps||local&&weak&&room?.available>=Math.min(2,count(q));
  key=relieve?wall:stairs;t=relieve&&local?threat:null;ai=relieve?'Relieve the wall line':'Hold below the wall';
 }else if(q.id==='rednorth'){key='nwall';t=northThreat?.z===1?northThreat:null;ai='Hold north battlement';}
 else if(q.id==='redsouth'){key='swall';t=southThreat?.z===1?southThreat:null;ai='Hold south battlement';}
 else if(q.id==='redgate'){key=s.gates.outer<=0?'hold':'yard';t=s.gates.outer<=0?hold:null;ai='Defend the gatehouse';}
 else if(q.id==='redbow'){key=deep?'courtS':'courtN';ai='Overwatch';}
 else {
  const gateScore=(ram?.crew?2:0)+(s.gates.outer<=0?4:0)+(hold&&inside(hold)?3:0);
  const nScore=(northThreat?2:0)+(north?.crew?1:0)+(northThreat?.z===1?4:0);
  const sScore=(southThreat?2:0)+(south?.crew?1:0)+(southThreat?.z===1?4:0);
  if(!s.shock){key=gateScore>=Math.max(nScore,sScore)&&gateScore?'hold':sScore>nScore?'swall':nScore?'nwall':'yard';t=key==='hold'&&s.gates.outer<=0?hold:key==='swall'&&southThreat?.z===1?southThreat:key==='nwall'&&northThreat?.z===1?northThreat:null;ai=key==='hold'?'Reinforce gatehouse':key==='nwall'?'Reinforce north wall':key==='swall'?'Reinforce south wall':'Hold reserve';}
 }
 const seen=blues.filter(b=>b.z===q.z&&dist(q,b)<CFG.ai.notice).sort((a,b)=>dist(q,a)-dist(q,b))[0];
 const clear=seen&&canReach(s,q,seen,true)?seen:null;
 const pos=N[key], postDistance=pos?Math.hypot(q.x-pos[0],q.y-pos[1]):0;
 const drill=R.select(s,q,{key,ai,seen:clear,distance:clear?dist(q,clear):Infinity,postDistance});
 if(drill&&drill!==q.formation&&F.eligible(q,drill)){
  formation(s,q,drill,false);
  if(q.id==='chief')say(s,q.name+' forms '+F.get(drill).name+'.');
 }
 if(q.brokenFormation&&q.morale>=CFG.morale.breaks)rallyCue(s,q);
 const next=t&&t.z===q.z&&dist(q,t)<CFG.ai.engage?make('ATTACK',{target:t.id}):make('MOVE',{key,facing:seen?Math.atan2(seen.y-q.y,seen.x-q.x):undefined});
 const now=current(q);
 // The same intention is refreshed, not given again.
 if(now&&now.type===next.type&&now.params.target===next.params.target&&now.params.key===next.params.key)now.params=next.params;
 else issueOrder(s,q,next);
 if(ai&&q.id==='chief'&&q.ai!==ai&&ai!=='Hold reserve'&&ai!=='Fall back to keep')say(s,'Castellan: '+ai+'.');q.ai=ai;
 }
}
/** The nearest enemy squad within reach of a point, on the same level and not behind a wall. */
function nearbyFoe(s,q,at,radius){
 let best=null,near=radius;
 for(const e of s.squads){
  if(e.team===q.team||e.z!==q.z||e.morale<CFG.morale.breaks||!count(e))continue;
  const d=dist(at,e);if(d<near&&canReach(s,{x:at.x,y:at.y,z:q.z},e,false)){near=d;best=e;}
 }
 return best;
}
/** Where an order's point is: its own spot, or the node it names. */
const spot=g=>({x:g.x??N[g.key][0],y:g.y??N[g.key][1]});
function chase(q,e){
 q.engaging=e.id;
 if(q.node===e.node&&q.z===e.z||q.z===e.z&&q.z===0&&q.x<M.openFieldX&&e.x<M.openFieldX)return {key:q.node,x:e.x,y:e.y,foe:e};
 return {key:e.node,foe:e};
}
function reinforcePost(s,q,front){
 if(!front||!GEO||front.z!==0||q.z!==0||front.travel||front.inBuilding||q.travel||count(front)<1)return null;
 if(front.node!==q.node&&room(front.x,front.y,0)!==room(q.x,q.y,0))return {key:front.node};
 const peers=s.squads.filter(v=>v!==q&&v.team===q.team&&!v.rout&&count(v)&&current(v)?.params.reinforce&&current(v).params.friend===front.id);
 const rank=[q,...peers].sort((a,b)=>Number(a.role==='archers')-Number(b.role==='archers')||a.id.localeCompare(b.id)).indexOf(q);
 const angle=Number.isFinite(front.face)?front.face:0,fx=Math.cos(angle),fy=Math.sin(angle);
 // One relief line, then staggered supports. No teleporting men into the front.
 const relief=rank===0&&q.role!=='archers'&&(front.brokenFormation||front.rout||current(front)?.type==='RETREAT');
 const depth=relief?-14:(q.role==='archers'?51:37)+Math.floor(rank/3)*20;
 const side=rank===0?0:(rank%2?1:-1)*(q.role==='cavalry'?39:30);
 for(const off of [side,side+(side<0?-15:15),side+(side<0?15:-15)]){
  const t={x:front.x-fx*depth-fy*off,y:front.y-fy*depth+fx*off,z:0};
  if(room(t.x,t.y,0)!==room(front.x,front.y,0)||GEO.obstructed(s,q,t.x,t.y))continue;
  if(s.foundation&&Ground?.blocksMove(s,q,q,t))continue;
  if(s.squads.some(v=>v!==front&&v!==q&&v.team===q.team&&!v.z&&!v.rout&&count(v)&&dist(t,v)<19))continue;
  const key=GEO.reach(s,q,t,false)?q.node:moveParams(t.x,t.y).key;
  return {key,x:t.x,y:t.y,relief,facing:angle};
 }
 return {key:q.node,x:q.x,y:q.y,waiting:true,facing:angle};
}
function desired(s,q){
 if(Town&&q.inBuilding){if(q.morale<CFG.morale.breaks)Town.leave(s,q,m=>say(s,m),false);else return null;}
 if(q.morale<CFG.morale.breaks&&!q.rout){
  q.rout=true;Morale?.rout(s,q);say(s,q.name+' breaks!'+(q.orders.length?' Its orders are dropped.':''));
  q.orders=[make('FLEE',{key:M.flee[q.team].key})];activate(s,q);
 }
 const o=current(q);if(!o)return null;
 const g=o.params;
 if(Town&&o.type==='GARRISON'){
  const b=Town.at(s,g.id);
  if(!b?.hp||b.garrison){q.orders.shift();reset(q);return null;}
  if(q.node===b.node&&Town.enter(s,q,b.id,m=>say(s,m)))return null;
  return {key:b.node,x:b.door.x,y:b.door.y};
 }
 if(o.type==='MOVE'||o.type==='SECURE'||o.type==='ASSAULT_GATE'||o.type==='RETREAT')return {key:g.key,x:g.x,y:g.y};
 if(o.type==='ATTACK_MOVE'){
  const e=nearbyFoe(s,q,q,CFG.orders.engage);if(e)return chase(q,e);
  q.engaging=null;return {key:g.key,...spot(g)};
 }
 if(o.type==='GUARD'){
  const friend=g.friend&&s.squads.find(v=>v.id===g.friend);
  if(g.friend&&(!friend||!count(friend))){
   say(s,q.name+': nothing left to guard.');q.orders.shift();reset(q);activate(s,q);return null;
  }
  if(g.reinforce&&friend){
   const post=reinforcePost(s,q,friend);
   if(post){q.engaging=null;return post;}
  }
  const anchor=friend||spot(g),away=dist(q,anchor);
  const e=nearbyFoe(s,q,anchor,CFG.orders.guardChase);
  if(e&&away<=CFG.orders.guardChase)return chase(q,e);
  q.engaging=null;
  if(away<=CFG.orders.guardStay)return null;
  return {key:friend?friend.node:g.key,x:anchor.x,y:anchor.y};
 }
 if(o.type==='CREW'){const c=status(s,g.target);if(!c||c.crew!==q.id)return null;return {key:q.x<M.crewApproachX&&q.z===0?q.node:nodes[c.id],x:c.x-12,y:c.y};}
 if(o.type==='CROSS'){
  const c=status(s,g.engine),origin=nodes[g.engine];
  if(q.z===1)return {key:g.key};
  if(!global.StoneCraft.routeReady(c)){q.blocked=true;q.why=engineWhy(c);return null;}
  if(q.node!==origin)return {key:origin};
  return {key:g.key,forced:g.engine};
 }
 if(o.type==='ATTACK'){const e=s.squads.find(v=>v.id===g.target);
  if(!e||!count(e)){
   if(mine(s,q))say(s,q.name+': '+(e?e.name:'the target')+' is destroyed.');
   q.orders.shift();reset(q);activate(s,q);return null;
  }
  if(Motion&&q.role==='cavalry'&&e.rout&&q.z===0&&e.z===0&&room(q.x,q.y,0)===room(e.x,e.y,0)&&canReach(s,q,e,false)&&dist(q,e)<150)return {key:q.node,x:e.x,y:e.y,foe:e,pursuit:true};
  if(q.node===e.node&&q.z===e.z)return {key:e.node,x:e.x,y:e.y,foe:e};
  if(q.z===e.z&&q.z===0&&q.x<M.openFieldX&&e.x<M.openFieldX)return {key:q.node,x:e.x,y:e.y,foe:e};
  return {key:e.node,foe:e};
 }
 if(o.type==='FLEE')return global.FieldPursuit?.escape?.(s,q)??{key:g.key,x:M.flee[q.team].x,y:M.flee[q.team].y};
 return null;   // HOLD and WAIT stand still
}
// Whether the current order has nothing left to do, so a queued one may start.
function done(q){
 const o=current(q);if(!o)return false;
 const g=o.params;
 if(o.type==='HOLD'||o.status==='done')return true;
 if(o.type==='WAIT')return o.elapsed+1e-9>=g.seconds;
 if(o.type==='MOVE'||o.type==='SECURE'||o.type==='RETREAT')return q.node===g.key&&(g.x==null||Math.hypot(q.x-g.x,q.y-g.y)<CFG.orders.arrive);
 if(o.type==='ATTACK_MOVE')return !q.engaging&&q.node===g.key&&dist(q,spot(g))<CFG.orders.arrive;
 return o.type==='CROSS'&&q.z===1&&q.node===g.key;
}
/** Moves on to the next order when the current one is finished. A hold lasts until something follows it. */
function advance(s,q,dt){
 const o=current(q);if(!o||q.travel||q.rout)return;
 if(o.type==='WAIT'&&o.status==='active')o.elapsed=(o.elapsed||0)+dt;
 if(!done(q))return;
 if(q.orders.length>1){q.orders.shift();activate(s,q);}
 else if(o.type==='WAIT'){q.orders=[];reset(q);}
 else if(o.type!=='HOLD')o.status='done';
}
/** The engine behind a crossing is gone: those over stay over, the rest fall back to the foot. */
function cutCrossing(s,q){
 const t=q.travel,from=p(t.from),to=p(t.to),across=[],behind=[],ladder=t.kind==='ladder';
 let fell=0;
 q.units.filter(u=>u.hp>0).forEach((u,i)=>{
  if(u.z===to.z){across.push(u);return;}
  behind.push(u);
  if(Motion){
   const rule=CFG.climb[t.kind],ratio=clamp((t.elapsed-i*rule.gap)/rule.climb,0,1);
   const height=u.crossHeight??clamp(ratio/.63,0,1);
   const impact=Motion.fallImpact(height);
   if(impact){
    // Land on approach side, not inside or beyond the wall. The fall only
    // touches those on the lost crossing; the waiting line is unaffected.
    const target={x:from.x-4-(u.i%3)*4,y:from.y+(Math.floor(i/3)%5-2)*4};
    if(GEO.obstructed(s,q,target.x,target.y)){target.x=from.x;target.y=from.y;}
    u.fall={...impact,start:s.time,x0:u.x,y0:u.y,...target};fell++;
    u.weaponPose=null;u.vx=0;u.vy=0;
   }
  }else if(ladder&&t.elapsed>i*CFG.climb.ladder.gap)hit(s,q,u,CFG.climb.fallDamage);
  u.crossHeight=undefined;
 });
 const settle=(squad,end,node)=>Object.assign(squad,{travel:null,node,x:end.x,y:end.y,z:end.z,crossed:0,sig:null,path:[]});
 const lost=ladder?'The ladders are lost. ':'The siege tower is lost. ';
 if(fell)say(s,q.name+': '+fell+(fell===1?' soldier fell':' soldiers fell')+' from the crossing.');
 if(!behind.length){settle(q,to,t.to);return;}
 if(!across.length){settle(q,from,t.from);say(s,lost+q.name+' falls back.');return;}
 // The larger part keeps the squad's name and card; the other becomes its own squad.
 const forward=across.length<behind.length,small=forward?across:behind;
 const part={...q,id:q.id+'-'+s.squads.length,parent:q.id,name:q.name+(forward?' (forward)':' (rear)'),
  units:small,n:small.length,orders:q.orders.map(o=>({...o,params:{...o.params}})),
  ammo:Math.floor(q.ammo*small.length/(across.length+behind.length))};
 q.ammo-=part.ammo;q.n-=part.n;q.units=q.units.filter(u=>!small.includes(u));
 settle(forward?part:q,to,t.to);settle(forward?q:part,from,t.from);
 s.squads.push(part);
 say(s,lost+q.name+' is split: '+across.length+' across, '+behind.length+' fall back.');
}
const marketKeys=new Set(['gw','hold','yard','marketNorth','marketSouth','marketReserve']);
function marketCandidate(s,q){
 if(!M.marketStaging||s.gates.outer>0||s.gatehouse>=1||q.z||q.inBuilding||q.travel||q.rout||q.explicitHold||q.regroup||q.pursuit||q.scout||q.x>618)return false;
 const o=current(q);
 if(!o||o.maneuverToken||o.status==='done'||!['MOVE','SECURE','ATTACK_MOVE','ATTACK'].includes(o.type))return false;
 // Player clicks, scheduled routes, and player-directed reinforcements stay exact.
 if(q.team===player(s)&&!o.willOrder)return false;
 const target=o.type==='ATTACK'?s.squads.find(e=>e.id===o.params.target):null;
 return target?marketKeys.has(target.node)&&target.x>452&&target.x<617:marketKeys.has(o.params.key)&&!o.params.target?.startsWith('inner');
}
function assignMarket(s){
 if(!M.marketStaging||s.time<(s.marketTrafficNext??-1))return;
 s.marketTrafficNext=s.time+.18;
 const setting=M.marketStaging,{front,slots}=setting,prior=new Map();
 for(const q of s.squads){prior.set(q,q.marketPost);delete q.marketPost;}
 if(s.gates.outer>0||s.gatehouse>=1)return;
 const rank=(q)=>q.x>453?0:35;
 for(const team of ['blue','red']){
  const fellows=s.squads.filter(q=>q.team===team&&!q.z&&!q.travel&&!q.rout&&!q.inBuilding&&count(q));
  const candidates=fellows.filter(q=>marketCandidate(s,q)).sort((a,b)=>
   Number(!a.contactRead?.engaged)-Number(!b.contactRead?.engaged)||
   Number(a.role==='archers')-Number(b.role==='archers')||rank(a)-rank(b)||dist(a,front)-dist(b,front)||a.id.localeCompare(b.id));
  const fixed=fellows.filter(q=>!candidates.includes(q));
  const occupied=q=>q.x>466&&dist(q,front)<30;
  let centre=fixed.some(occupied)||candidates.some(q=>q.contactRead?.engaged);
  const used=new Set();
  for(const q of candidates){
   if(q.contactRead?.engaged)continue;
   if(!centre&&q.role!=='archers'&&(!prior.get(q)||!candidates.some(v=>v!==q&&!prior.get(v)&&v.role!=='archers'))){centre=true;continue;}
   const options=slots.filter(p=>!used.has(p.key)&&!GEO.obstructed(s,q,p.x,p.y)&&
    !fixed.some(v=>dist(v,p)<25)&&!candidates.some(v=>v!==q&&v.contactRead?.engaged&&dist(v,p)<24));
   options.sort((a,b)=>(q.role==='archers'?(a.key==='marketReserve'?-33:0)-(b.key==='marketReserve'?-33:0):0)+
    dist(a,q)-dist(b,q)+(prior.get(q)===a.key?-22:0)+(prior.get(q)===b.key?22:0));
   const post=options[0];q.marketPost=post?.key??'wait';if(post)used.add(post.key);
  }
 }
}
function marketPost(s,q){
 if(!q.marketPost||q.contactRead?.engaged||!marketCandidate(s,q))return null;
 return q.marketPost==='wait'?{key:q.node,x:q.x,y:q.y,waiting:true}:{key:q.marketPost,...p(q.marketPost)};
}
function locomote(s,q,dt){
 advance(s,q,dt);
 const asked=desired(s,q),d=asked&&(marketPost(s,q)??asked), most=current(q)?.params.pace??Infinity, read=q.contactRead;
 const withdrawing=current(q)?.type==='RETREAT';
 const slow=read?.engaged&&!q.rout&&!d?.pursuit&&current(q)?.type!=='CREW'?(withdrawing?.78:1-.52*read.pin):1;
 const speed=Math.min(pace(q),most)*slow*(q.rout?CFG.move.rout:d?.pursuit?1.14:1)*(s.foundation?(Weather.pace(s,q)||1)*(Ground?.pace(s,q)||1):1);
 const drill=F.get(q.formation);
 if(q.travel){
  const t=q.travel,ticks=t.seconds,up=p(t.to);
  if((t.kind==='ladder'||t.kind==='tower')&&!global.StoneCraft.routeReady(status(s,t.kind))){cutCrossing(s,q);return;}
  const crossing=s.foundation&&Cross?.stepTravel(s,q,dt,CFG.climb[t.kind],p(t.from),up);
  if(crossing?.cancelled){q.travel=null;q.crossed=0;q.sig=null;return;}
  if(crossing?.split&&Cross?.releaseFront(s,q,p(t.from),up))return;
  if(!crossing)t.elapsed+=dt;
  q.crossed=crossing?.crossed??q.units.filter(u=>u.hp>0&&u.z===up.z).length;
  if(crossing?.done||!crossing&&t.elapsed>=ticks){q.node=t.to;q.x=up.x;q.y=up.y;q.z=up.z;q.travel=null;q.sig=null;q.crossed=0;q.units.forEach(u=>{u.z=q.z;});}
  return;
 }
 if(!d||!N[d.key])return;
 q.chokeHeld=false;
 if(q.node!==d.key){
  goto(s,q,d.key);
  const hop=d.forced?{key:d.key,kind:d.forced}:q.path[0];if(!hop){q.blocked=true;return;}q.blocked=false;
  const dest=p(hop.key),from=p(q.node);
  if(withdrawing&&read?.engaged){q.pullRisk=pullRisk(s,q,dest);}
  if(Town?.blocking(s,q,dest)){q.chokeHeld=true;return;}
  if(dest.z!==q.z){
   if(!move(q,from.x,from.y,dt,speed,s))return;
   const n=count(q);
   q.travel={from:q.node,to:hop.key,kind:hop.kind,elapsed:0,seconds:(CFG.climb[hop.kind]||CFG.climb.stair).base+n*(CFG.climb[hop.kind]||CFG.climb.stair).gap};
   return;
  }
  q.narrowHop=hop.kind==='foot'||hop.kind==='innerFoot';
  const heading=Math.atan2(dest.y-q.y,dest.x-q.x);
  if(March&&q.narrowHop){q.stairTick=true;q.stairHeading=heading;}
  const ride=March&&q.role==='cavalry'?March.horsePace(q,heading,dt):1;
  const narrow=q.narrowHop||hop.kind==='outer'||hop.kind==='inner'||atGateMouth(q);
  if(move(q,dest.x,dest.y,dt,speed*ride*(1-.44*(q.pullRisk||0))*(narrow?(q.narrowHop?(q.formation==='column'?.88:Math.min(.75,drill.narrow)):Math.min(1,drill.narrow)):1),s)){q.node=hop.key;q.path.shift();q.sig=null;}return;
 }
 q.blocked=false;q.narrowHop=false;
 if(d.x!=null){
 if(withdrawing&&read?.engaged)q.pullRisk=pullRisk(s,q,d);
 const keepBack=d.foe&&(q.role==='archers'?(q.z===1?CFG.ranged.wallStandOff:CFG.ranged.standOff):CFG.objectives.meleeStandOff);
 if(!d.foe||d.pursuit||dist(q,d.foe)>keepBack){const ride=March&&q.role==='cavalry'?March.horsePace(q,Math.atan2(d.y-q.y,d.x-q.x),dt):1;move(q,d.x,d.y,dt,speed*ride*(1-.44*(q.pullRisk||0)),s);}
 else{
  const correction=global.GateWardInitiative?.closeFront?.(s,q,d.foe,current(q));
  if(correction)move(q,correction.x,correction.y,dt,speed*.68,s);
 }
 }
 if(current(q)?.type==='ASSAULT_GATE'&&q.node===M.innerGateNode&&s.gates.inner>0&&s.gatehouse<1){
 if(q.role!=='archers'&&q.role!=='cavalry')s.gates.inner=Math.max(0,s.gates.inner-count(q)*CFG.objectives.gateDamage*dt);
 }
}
function room(x,y,z){if(GEO)return M.roomAt(x,y,z);const R=M.rooms;if(z===1)return 'wall';if(x<R.fieldX)return 'field';if(x>R.keep.x&&y>R.keep.y[0]&&y<R.keep.y[1])return 'keep';return 'court';}
const through=(door,a,b)=>Math.abs(a.y-door.y)<door.half&&Math.abs(b.y-door.y)<door.half;
function canReach(s,a,b,arrow){if(s.foundation&&arrow&&Ground?.blocksSight(s,a,b))return false;if(Town&&(a.inBuilding||b.inBuilding))return false;if(GEO)return GEO.reach(s,a,b,arrow);const ar=room(a.x,a.y,a.z),br=room(b.x,b.y,b.z);
 if(ar===br)return true;
 if(ar==='wall'||br==='wall')return arrow&&(ar==='field'||br==='field'||ar==='court'||br==='court');
 if(ar==='keep'||br==='keep')return s.gates.inner<=0&&through(M.doors.inner,a,b);
 return s.gates.outer<=0&&through(M.doors.outer,a,b);
}
/** Where soldier i of a squad stands when it is not climbing. */
function slot(s,q,i){
 const d=F.get(q.formation),rows=F.files(q);
 const deep=d.deep||7,wide=d.wide||7,W=M.wallWalk,G=M.gatePassage;
 if(q.z===1){
  // The wall walk runs north and south and takes a few abreast.
  const files=Math.min(rows,W.files),ranks=Math.ceil(count(q)/files);
  return {x:clamp(q.x+(i%files-(files-1)/2)*6,...W.x),y:clamp(q.y+(Math.floor(i/files)-(ranks-1)/2)*6,...W.y)};
 }
 if(atGateMouth(q)){
  // In the gate passage: files across the opening, the rest queue behind.
  const files=Math.min(rows,G.files),ahead=Math.cos(q.face)<0?-1:1;
  return outOfWalls(s,q,{x:q.x+ahead*(1-Math.floor(i/files))*deep,y:clamp(q.y+(i%files-(files-1)/2)*wide,...G.y)});
 }
 const openSlot=global.GateWardInitiative?.fieldSlot?.(s,q,i,count(q));
 const {forward,side}=openSlot??F.local(q,i,count(q)),cos=Math.cos(q.face),sin=Math.sin(q.face);
 const expanded=q.role==='cavalry'&&global.SiegeShortKings?.open(s,q,q)&&global.GateWardInitiative?.openContact?.(s);
 const openFeet=!openSlot&&q.role!=='cavalry'&&global.SiegeShortKings?.open(s,q,q)&&global.GateWardInitiative?.footRoom?.(s);
 const sideFactor=expanded?1.58:openFeet?(q.formation==='loose'?1:(q.formation==='guard'||q.formation==='pike')?1.44:1.23):1;
 const depth=expanded?forward*1.38:openFeet?forward*1.13:forward,wideSide=side*sideFactor;
 const full={x:q.x+depth*cos-wideSide*sin,y:q.y+depth*sin+wideSide*cos};
 return outOfWalls(s,q,March?March.slot(q,i,full):full);
}
function slotFace(s,q,i){
 if(q.formation!=='square'||q.z!==0||atGateMouth(q))return q.face;
 return q.face+(F.local(q,i,count(q)).face||0);
}
/** A soldier on the far side of a wall from where they are going makes for the opening first. */
function through_(u,to,s){
 if(s?.foundation&&s.gates.breach<=0&&to.y>325&&to.y<365)return to;
 for(const d of M.openings){
  const west=u.x<d.x0+1&&to.x>d.x1-1,east=u.x>d.x1-1&&to.x<d.x0+1;
  if((west||east)&&(u.y<d.y0+3||u.y>d.y1-3))return {x:west?d.x0-2:d.x1+2,y:clamp(u.y,d.y0+6,d.y1-6)};
 }
 return to;
}
function contestedPost(s,a,b){
 if(a.z!==b.z)return false;
 if(a.z===1)return [N.nwall,N.swall].some(p=>Math.hypot(a.x-p[0],a.y-p[1])<66&&Math.hypot(b.x-p[0],b.y-p[1])<66);
 return [N.hold,N.ig,N.keep].some(p=>Math.hypot(a.x-p[0],a.y-p[1])<79&&Math.hypot(b.x-p[0],b.y-p[1])<79);
}
function pullRisk(s,q,dest){
 if(!Friction||!q.contactRead?.engaged)return 0;
 const enemy=s.squads.find(a=>a.id===q.contactRead.enemyId);
 if(!enemy)return 0;
 const r=Friction.retreat(s,q,{...q.contactRead,enemy},dest);
 return r?.through?Math.max(.55,Math.min(1,r.alignment||0)):0;
}
function march(s,q,u,i,enemies,dt,friends){
 if(q.king?.hp>0&&global.SiegeShortKings?.open(s,q,u))i=global.GateWardInitiative?.protectedRank?.(q,i,count(q))??i;
 u.onStair=null;
 if(u.fall){
  const f=u.fall,t=clamp((s.time-f.start)/f.duration,0,1),drift=t*(2-t);
  u.x=f.x0+(f.x-f.x0)*drift;u.y=f.y0+(f.y-f.y0)*drift;u.z=0;
  u.fallLift=f.lift*(1-t*t);
  if(t>=1){
   u.fall=null;u.fallLift=0;u.downUntil=s.time+f.recovery;u.landUntil=s.time+.28;
   hit(s,q,u,f.damage);
  }
  return;
 }
 let x=q.x,y=q.y,z=q.z;
 let advance=false,respond=null,pursuing=null,field=null,steppingTurn=null;
 const disordered=s.time<u.disorder;
 const settled=F.settled(s,q)&&!q.brokenFormation;
 const locked=settled&&!q.moving&&['guard','pike','square','testudo'].includes(q.formation);
 u.frontRank=global.GateWardInitiative?.fieldSlot?.(s,q,i,count(q))?.front??(i<F.files(q));
 const oldX=u.x,oldY=u.y;
 const ownFace=q.stairActive?(q.stairFacing??q.face):slotFace(s,q,i);
 if(q.travel){const t=q.travel,a=p(t.from),b=p(t.to),{gap,climb}=CFG.climb[t.kind]||CFG.climb.stair;
   const ratio=(s.foundation?Cross?.ratio(q,u):null)??clamp((t.elapsed-i*gap)/climb,0,1);
   const stairs=Motion&&t.kind==='stair',stair=stairs&&ratio>0&&ratio<1?Motion.stairStride(ratio,i):null;
   const part=stair?.travel??ratio;
   u.onStair=stair;
   if(t.kind==='ladder'||t.kind==='tower')u.crossHeight=clamp(ratio/.63,0,1);
   if(stairs){
    u.stairSource??={x:u.x,y:u.y};
    const entry=.30,lane=(i%2-.5)*3.8;
    if(part<entry){
     const k=part/entry;x=u.stairSource.x+(a.x-u.stairSource.x)*k;y=u.stairSource.y+(a.y+lane-u.stairSource.y)*k;
    }else{
     const k=(part-entry)/(1-entry);x=a.x+(b.x-a.x)*k;y=a.y+(b.y-a.y)*k+lane;
    }
    z=part>.74?b.z:a.z;
   }else{
    x=a.x+(b.x-a.x)*part;y=a.y+(b.y-a.y)*part;z=ratio>.63?b.z:a.z;
    if(ratio===0){x-=u.i%3*5;y+=(Math.floor(i/3)%5-2)*5;}else if(ratio===1){
     const exit=s.foundation&&Cross?.landing(q,u,b);
     if(exit){x=exit.x;y=exit.y;}else{x+=(i%3-1)*6;y+=(Math.floor(i/3)%7-3)*6;}
    }
   }
 }else{
   u.crossHeight=undefined;u.stairSource=undefined;
   // A disordered soldier has lost their place and stays where they are.
   ({x,y}=disordered?u:slot(s,q,i));
   if(!disordered){
    const v=March?.fieldTarget(s,q,u,i,{x,y});
    const turn=March?.wheelTarget(s,q,u,{x,y});
    if(v&&!GEO.obstructed(s,q,v.x,v.y)){({x,y}=v);field=v;}
    if(turn&&(!field||['guard','pike','testudo','square','column','wedge'].includes(q.formation))){
     const mix=field ? .55*turn.organic : 1;
     const tx=x+(turn.x-x)*mix,ty=y+(turn.y-y)*mix;
     if(!GEO.obstructed(s,q,tx,ty)){x=tx;y=ty;steppingTurn=turn;}
    }
   }
   let close=null,m=CFG.melee.notice;
   const o=current(q), target=o?.type==='ATTACK'&&o.params.target;
   if(Motion&&q.role==='cavalry'&&target&&q.z===0&&!q.rout&&!q.stairActive&&enemies.some(e=>e.q.id===target&&e.q.rout)){
    pursuing=Motion.pursuit(q,u,enemies.filter(e=>e.q.id===target),s.time,(a,b)=>canReach(s,a,b,false));
    if(pursuing){({x,y}=pursuing.aim);advance=true;}
   }
   if(Motion&&q.contactRead?.flank&&!pursuing&&i>=F.files(q)&&!q.rout&&!q.stairActive){
    let zone=23;
    for(const e of enemies){
     const d=dist(u,e.u);if(d>=zone||e.u.z!==u.z||!canReach(s,u,e.u,false))continue;
     const result=Motion.edgeResponse(q,u,{x,y},e.u);
     if(result){zone=d;respond=result;}
    }
    if(respond){({x,y}=respond);advance=true;}
   }
   if(!pursuing&&!respond&&!marketPost(s,q)&&!current(q)?.params.reinforce&&q.role!=='archers'&&!q.rout&&current(q)?.type!=='CREW'&&current(q)?.type!=='HOLD'&&!locked&&!(q.stairActive||q.stairWidth>.48)){
    for(const e of enemies){const d=dist(u,e.u);if(d<m&&e.u.z===z&&canReach(s,u,e.u,false)){m=d;close=e.u;}}
    const gap=close&&global.GateWardInitiative?.targetGap?.(s,q,u,close,enemies);
    if(close&&m>(gap??CFG.melee.stop)){
     const d=Math.hypot(u.x-close.x,u.y-close.y),tx=close.x+(u.x-close.x)/d*(gap??CFG.melee.hold),ty=close.y+(u.y-close.y)/d*(gap??CFG.melee.hold);
     const drift=Math.hypot(tx-x,ty-y);
     // Individual soldiers approach a foe, but an intact front doesn't dissolve into pursuit.
     const limit=q.brokenFormation?43:q.formation==='loose'?31:q.formation==='wedge'?27:22;
     const part=drift>limit?limit/drift:1;
     x+=(tx-x)*part;y+=(ty-y)*part;advance=true;
    }
   }
 }
 const initiative=global.GateWardInitiative;
 const local=initiative?.contact?.(s,q,u,enemies);
 if(initiative)u.localFacing=local?.target??null;
 if(local){if(local.guard)u.localGuardUntil=s.time+.12;const to=local.at;if(to&&(!GEO||!GEO.obstructed(s,q,to.x,to.y))){x=to.x;y=to.y;advance=true;}}
 if(!local&&initiative&&!pursuing&&!respond&&!q.travel&&!q.rout&&!locked&&z===0){
  const move=initiative.support(s,q,u,{x,y},friends,enemies);
  if(move){x=move.x;y=move.y;advance=true;}
 }
 const aim=q.travel||z!==0?{x,y}:through_(u,{x,y},s);
 const dx=aim.x-u.x,dy=aim.y-u.y,d=Math.hypot(dx,dy);
 let step=Math.min(d,dt*(advance&&!q.travel?CFG.move.closing:CFG.move.soldier));
 if(Motion&&z===0&&!q.travel){
  const onMarch=q.moving&&!q.stairActive&&!(q.stairWidth>.3)&&current(q)?.type!=='CREW'&&!atGateMouth(q);
  const free=onMarch&&!q.contactRead?.engaged;
  const v=Motion.walk(s,q,u,aim,dt,pursuing?CFG.move.speed.cavalry*1.21:advance?CFG.move.closing:CFG.move.soldier,{
   free,field:!advance&&(steppingTurn||field),pursuit:!!pursuing,engaged:q.contactRead?.engaged,withdraw:current(q)?.type==='RETREAT',
   blocked:(x,y)=>GEO.obstructed(s,q,x,y),
   flow:Flow&&free?(x,y,ax,ay)=>Flow.steer(s,q,x,y,ax,ay):null
  });
  const old=u.x,oy=u.y;GEO.step(s,q,u,v.x,v.y);step=Math.hypot(u.x-old,u.y-oy);
 }else if(d>.08){const nx=u.x+dx/d*step,ny=u.y+dy/d*step;if(GEO&&z===0&&!q.travel)GEO.step(s,q,u,nx,ny);else{u.x=nx;u.y=ny;}}
 u.z=z;
 if(z===0&&!q.travel)outOfWalls(s,q,u);
 // Face the nearest foe within reach, else the way being walked, else the squad's front.
 let threat=null,reach=CFG.melee.reach+3;
 for(const e of enemies){if(e.u.hp<=0||e.u.z!==u.z)continue;const r=dist(u,e.u);if(r<reach&&canReach(s,u,e.u,false)){reach=r;threat=e.u;}}
 if(!q.travel&&!advance&&d-step>CFG.report.looseDistance)q.loose++;
 const face=angle=>{u.angle=turnTo(u.angle,angle,CFG.facing.soldierTurn*dt);};
 const toward=v=>Math.atan2(v.y-u.y,v.x-u.x);
const stride=(field||steppingTurn)&&step>.06?Math.atan2(u.y-oldY,u.x-oldX):null;
 // Track the same local opponent in recovery as on a strike; the squad heading is not a look target.
 const localThreat=initiative?.face?.(s,q,u,threat,locked);
 const rest=()=>face(local?local.face:respond?respond.angle:pursuing?toward(pursuing.prey.u):localThreat?toward(localThreat):locked&&!steppingTurn?ownFace:threat?toward(threat):steppingTurn?(stride??steppingTurn.face):stride??(d>3?Math.atan2(dy,dx):ownFace));
 u.cd-=dt;
 if(pursuing){
  const {u:v,q:opp}=pursuing.prey;
  rest();
  if(u.cd<=0&&dist(u,v)<10&&canReach(s,u,v,false)){
   u.cd=.88;u.runningStrike=s.time+.19;u.weaponPose={until:s.time+.19,aim:toward(v),tucked:Motion.allyInLane(u,toward(v),10,friends)};visual(u,'strike',s.time,{facing:u.weaponPose.aim});hit(s,opp,v,10+Math.min(4,Math.hypot(u.vx||0,u.vy||0)*.052));
  }
  return;
 }
 if(u.downUntil>s.time)return;if(local?.noAttack||u.cd>0||q.rout||q.travel&&u.z!==p(q.travel.to).z||current(q)?.type==='CREW'){rest();return;}
 const bow=q.role==='archers'&&q.ammo>0;
 if(bow&&s.time<(q.volleyUntil||0))u.cd=CFG.ranged.volleyDelay;
 let range=bow?(u.z===1?CFG.ranged.wallRange:CFG.ranged.range):CFG.melee.reach+(locked&&q.formation==='pike'?4.5:0);
 if(!bow){range=initiative?.meleeRange?.(s,q,u,range)??range;if(q.role==='spears'&&q.combatStyle==='pike-reach')range+=2.0;if(u.longSword)range+=1.6;}
 if(bow&&current(q)?.type==='ATTACK')range+=CFG.ranged.ordered;
 if(bow&&s.foundation)range*=Weather.sight(s);
 // The nearest foe in front, or failing that the nearest at all, to turn toward.
 const paddedRange=!bow&&initiative?.openContact?.(s)?Math.max(range,19):range;
 let target=null,best=paddedRange,behind=null,nearer=paddedRange,priority=false;
 let bestShot=-Infinity, withhold=false;
 const picked=bow&&q.will?.acting?q.will.target:null;
 for(const e of enemies){if(e.u.hp<=0)continue;const r=dist(u,e.u);
 const reachHere=bow?range:initiative?.pairReach?.(s,q,e.q,range)??range;
 if(r>reachHere||!canReach(s,u,e.u,bow))continue;
 if(!bow&&e.u.z!==u.z)continue;
 if(Motion&&bow&&e.u.z===u.z&&r<=38&&Motion.allyInLane(u,toward(e.u),Math.min(21,r-.65),friends,2.5))continue;
 if(local?.target&&e.u!==local.target)continue;
 if(inArc(u.angle,u,e.u)||respond&&Math.abs(turnBy(respond.angle,toward(e.u)))<.75){
  if(initiative&&bow){
   const shot=initiative.shot(s,q,u,e,friends,r,range);
   if(shot==null){withhold=true;continue;}
   if(shot>bestShot){target=e;best=r;bestShot=shot;}
   continue;
  }
  const wanted=picked===e.q.id;
  if(wanted&&!priority||wanted===priority&&r<=best){target=e;best=r;priority=wanted;}
 }else if(r<=nearer){behind=e;nearer=r;}}
 if(!target){if(withhold&&initiative)initiative.holdShot(s,q,u);if(behind&&!locked)face(toward(behind.u));else rest();return;}
 const v=target.u,opp=target.q;
 const chosen=initiative?.chooseMove?.(s,q,u,opp,v,{bow,distance:best});
 if(chosen?.wait>0){u.cd=chosen.wait;face(toward(v));return;}
 if(initiative&&bow)initiative.fire(s,q,u,target);
 const recovery=chosen?.recovery??1;
 if(Motion)u.weaponPose={until:s.time+.19,aim:toward(v),
  tucked:!bow&&Motion.allyInLane(u,toward(v),q.role==='spears'?13:9,friends,3.2)};
 face(local?toward(v):respond?respond.angle:localThreat?toward(v):locked?ownFace:toward(v));
 // A blow from outside the victim's front finds no shield and breaks their place in the ranks.
 const covered=inArc(v.angle,v,u)&&!(s.time<v.disorder);
 if(!bow&&covered&&!opp.brokenFormation&&!opp.rout&&initiative?.guardMove?.(s,opp,v,q))v.localGuardUntil=s.time+.12;
 if(!bow){if(inArc(q.face,u,v))q.pinnedAt=s.time;if(inArc(opp.face,v,u))opp.pinnedAt=s.time;}
 const shield=factor=>v.longSword?(!bow&&covered&&v.localGuardUntil>s.time?.88:1):covered&&v.localGuardUntil>s.time?(bow?factor:.82):opp.brokenFormation||opp.rout||v.respondUntil>s.time||opp.pullRisk>.6?1:F.shield(s,opp,covered,bow,factor);
 if(respond)u.respondUntil=s.time+.28;
 q.contactAt=s.time;if(!bow){opp.contactAt=s.time;if(current(opp)?.type==='ATTACK'&&current(opp).params.target===q.id)opp.touched=q.id;}
 if(current(q)?.type==='ATTACK'&&current(q).params.target===opp.id)q.touched=opp.id;
 if(bow){
  q.ammo--;const [least,more]=s.time<(q.volleyUntil||0)?CFG.ranged.volley:CFG.ranged.cooldown;u.cd=(least+random(s)*more)*recovery;
  const drift=s.foundation?Weather.volleySpread(s,best,u.i+Math.round(s.time*60)):{x:0,y:0};
  let protection;
  const heroShot=global.FieldHeroes?.shot(s,q,u,opp,v,best)??1;
  const life=arrowSeconds(best),long=best>=90,lead=long?Math.min(.29,life*.42):0;
  const offs=(speed)=>clamp((speed||0)*lead,-10,10);
  const guess={x:v.x+offs(v.vx),y:v.y+offs(v.vy),z:v.z};
  const point=lead&&canReach(s,u,guess,true)?guess:v;
  const arrow={x:u.x,y:u.y,z:u.z,tx:point.x+drift.x,ty:point.y+drift.y,
   wind:long||best>110&&(Math.abs(drift.x)+Math.abs(drift.y)>.2),tz:v.z,time:0,life,v,opp,flank:!inArc(v.angle,v,u),amount:heroShot*(CFG.ranged.damage[0]+random(s)*CFG.ranged.damage[1])*(protection=shield(CFG.ranged.guard))*(Motion?Motion.hill(u,v):v.z===1&&u.z===0?CFG.ranged.uphill:1)};
  s.projectiles.push(arrow);
  visual(u,'shot',s.time,{facing:toward(v),volley:s.time<(q.volleyUntil||0)});
  if(protection<1)visual(arrow,'shieldedFlight',s.time);

 } else {
  u.cd=(CFG.melee.cooldown[0]+random(s)*CFG.melee.cooldown[1])*recovery;
  visual(u,'strike',s.time,{facing:toward(v)});
  const sector=Morale?.sector(opp,u),front=sector?sector==='front':inArc(opp.face,v,u);
  Morale?.contact(s,opp,u);
  const braced=q.role==='cavalry'&&!opp.brokenFormation&&F.brace(s,opp,front);
  const rushing=q.role==='cavalry'&&s.time<(q.chargeUntil||0)&&(!March||(q.chargeRun||0)>18);
  const impact=rushing&&(q.chargeRun||0)>24&&q.formation==='wedge'&&q.z===0&&(!March?q.x<M.openFieldX:canHorseCharge(q));
  const chargeStopped=Boolean(Friction&&impact&&braced&&u.impactUntil!==q.chargeUntil);
  if(Friction&&impact&&u.impactUntil!==q.chargeUntil){
   u.impactUntil=q.chargeUntil;
   const bump=Friction.impact(s,{...q,moving:q.moving||s.time-(q.lastStrideAt??-9)<.24},u,opp,v,{braced});
   const dx=v.x-u.x,dy=v.y-u.y,d=Math.hypot(dx,dy)||1,push=bump?.push||0;
   if(push>0){v.skidX=dx/d*push*4;v.skidY=dy/d*push*4;v.skidUntil=s.time+.48;if(bump.stagger>.25)v.downUntil=s.time+bump.stagger;}
   if(braced){q.chargeRun=Math.min(4,q.chargeRun||0);q.chargeUntil=s.time;visual(u,'checked',s.time,{facing:toward(v)});}
  }
  if(!inArc(v.angle,v,u)||impact&&!braced)v.disorder=s.time+CFG.facing.disorder;
  const formationAttack=(q.formation==='loose'?.81:q.formation==='testudo'?.69:1)*(March?.reforming(s,q) ? .73 : 1);
  const flank=front||s.time<opp.coveredUntil&&!opp.pullRisk||opp.formation==='square'&&!opp.brokenFormation&&F.brace(s,opp,front)?1:sector==='rear'?CFG.melee.sideBonus*1.10:CFG.melee.sideBonus;
  // Fronts last long enough to reinforce. A well-timed wedge retains a sharper impact.
  let protection;
  const heroDef=global.FieldHeroes?.defend(s,opp,v,q,u,covered)??1;
  const heroHit=global.FieldHeroes?.strike(s,q,u,opp,v,best)??1;
  const damage=heroDef*heroHit*flank*(CFG.melee.damage[0]+random(s)*CFG.melee.damage[1])*(impact?1:.78)*(protection=shield(CFG.melee.guard))*formationAttack*
    (braced?.73:impact?1.72:rushing&&q.formation!=='wedge'?1.18:1)*(q.brokenFormation?.79:1);
  // Intact fronts at fortified positions exert pressure before inflicting a flood of casualties.
  const contested=contestedPost(s,q,opp)&&!opp.brokenFormation;
  const protectedWithdrawal=opp.defenseAssignment?.timely&&current(opp)?.type==='RETREAT'&&s.time<opp.coveredUntil+1.7;
  const incoming=Math.atan2(u.y-v.y,u.x-v.x);
  if(v.hp>0&&(protection<1||heroDef<1))visual(v,'covered',s.time,{facing:incoming});
  // Observer only: receives confirmed contact, never participates in battle calculations.
  try{global.RiverGatehouseArt?.observe(s,M,q,u,opp,v,protection<1);}catch{}
  const dock=global.RiverCombatDock;
  const dealt=damage*(dock?.power(q,opp,covered)??1)*(dock?.guard(opp,covered)??1)*(contested?(front?.47:.64):1)*(protectedWithdrawal&&!opp.pullRisk?.60:1)*(1+.36*(opp.pullRisk||0))*(Motion?Motion.hill(u,v):1);
  hit(s,opp,v,dealt,incoming);
  const shieldWall=protection<1&&opp.formation==='guard'&&!(covered&&v.localGuardUntil>s.time);
  const pikeReach=locked&&q.formation==='pike'&&best>(initiative?.pairReach?.(s,q,opp,CFG.melee.reach)??CFG.melee.reach);
  initiative?.observeMelee?.(s,q,u,opp,v,{front,braced,rushing,chargeStopped,shieldWall,pikeReach,guarded:protection<1,damage:dealt});
  if(dealt>0)global.RiverCombatDock?.note(s,q,u,opp,v,{guard:protection<1});
  if(local?.target===v)initiative?.contactHit?.(s,q,u,opp,v,damage);
  Clash.record(s,q,opp,damage,front);
 }
}
function hit(s,q,u,a,facing){
 if(u.hp<=0)return;u.hp=Math.max(0,u.hp-a);if(a>0)visual(u,'hit',s.time,{facing});if(u.hp<=0){q.morale=Math.max(0,q.morale-(u.i===0?CFG.morale.officerLost:CFG.morale.soldierLost));if(u.i===0)say(s,q.name+' loses its officer.');}
}
function effects(s,dt){
 for(const a of s.projectiles){
  a.time+=dt;if(a.time+1e-9<a.life)continue;
  const landed=a.v?.hp>0&&(!a.wind||a.tz===a.v.z&&Math.hypot(a.tx-a.v.x,a.ty-a.v.y)<8);
  if(landed){if(a.flank)a.v.disorder=s.time+CFG.facing.disorder;const facing=Math.atan2(a.y-a.v.y,a.x-a.v.x);visual(a,'arrowImpact',s.time,{unit:a.v,facing});hit(s,a.opp,a.v,a.amount,facing);}
  visual(a,'arrowArrival',s.time,{state:s,team:a.opp.team==='red'?'blue':'red',landed,x:landed?a.v.x:a.tx,y:landed?a.v.y:a.ty,z:landed?a.v.z:a.tz});
 }
 s.projectiles=s.projectiles.filter(a=>a.time+1e-9<a.life);
}
/** Wheels a squad toward where it is marching, whom it is attacking, or the facing it was given.
 * A squad engaged to its front cannot wheel. */
function wheel(s,q,dx,dy,dt){
 const o=current(q);let wanted=null;
 if(q.will?.acting&&q.will.face!=null)wanted=q.will.face;
 else if(Math.hypot(dx,dy)>.05)wanted=Math.atan2(dy,dx);
 else if(o?.type==='GUARD'&&o.params.reinforce){wanted=s.squads.find(v=>v.id===o.params.friend)?.face??q.wanted;}
 else if(o?.type==='ATTACK'){const e=s.squads.find(v=>v.id===o.params.target);if(e&&count(e)&&dist(q,e)>1)wanted=Math.atan2(e.y-q.y,e.x-q.x);}
 else if(o?.type==='HOLD'){
  // Toward a threat at or just past the front, else back to the facing it was told to keep.
  const e=nearbyFoe(s,q,q,CFG.orders.holdNotice),to=e&&dist(q,e)>1?Math.atan2(e.y-q.y,e.x-q.x):null;
  wanted=to!=null&&Math.abs(turnBy(o.base,to))<=CFG.facing.arc+CFG.orders.holdSlack?to:o.base??q.wanted;
 }
 else if(o?.params.facing!=null)wanted=o.params.facing;
 else if(!o||o.type==='WAIT')wanted=q.wanted;
 q.wanted=wanted;
 if(wanted!=null&&s.time-q.pinnedAt>CFG.facing.pinned)q.face=turnTo(q.face,wanted,CFG.facing.wheelRate*F.get(q.formation).turn*dt);
}
/** Soldiers on the same level push each other apart, so crowds queue instead of stacking. */
function spread(s){
 const all=[];
 for(const q of s.squads)if(!q.travel&&!q.inBuilding)for(const u of q.units)if(u.hp>0&&!u.fall)all.push({q,u,open:global.SiegeShortKings?.open(s,q,u)??(u.z===0&&u.x<405)});
 // A few passes, because parting one pair can close another.
 const mixedSpace=global.GateWardInitiative?.openContact?.(s), feetSpace=global.GateWardInitiative?.footRoom?.(s), localWindow=mixedSpace?19:feetSpace?13:CFG.spacing.apart+(March?3:0);
 for(let pass=0;pass<CFG.spacing.passes;pass++){
 all.sort((a,b)=>a.u.x-b.u.x);
 for(let i=0;i<all.length;i++){
  const a=all[i].u;
  for(let j=i+1;j<all.length&&all[j].u.x-a.x<localWindow;j++){
   const b=all[j].u;if(a.z!==b.z)continue;
   const qa=all[i].q,qb=all[j].q;
   const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
   if(d>=localWindow)continue;
   const ground=all[i].open&&all[j].open;
   const market=a.z===0&&global.SiegeShortKings?.marketRoom(a)&&global.SiegeShortKings?.marketRoom(b);
   const friendly=qa.team===qb.team;
   const crowd=market&&friendly&&qa!==qb?(qa.role==='cavalry'||qb.role==='cavalry'?13.2:11.5):0;
   const floor=Math.max(crowd,(ground&&mixedSpace&&global.ContactSpace?.space(qa,qb))||(ground&&feetSpace&&global.GateWardInitiative?.gapFromGuard(qa,qb))||CFG.spacing.apart);
   if(d>=floor+2.8)continue;
   const [shareA,shareB]=March&&a.z===0?March.yieldWeights(qa,qb,s.time):[.5,.5];
   const early=shareA!==.5?2.8:0,preferred=floor+early;
   if(d>=preferred)continue;
   // Ease friendly yielding before contact; normal pair separation still resolves real overlap.
   const nx=d>.001?dx/d:Math.cos(i+j),ny=d>.001?dy/d:Math.sin(i+j);
   const gap=Math.max(0,floor-d)+Math.min(.52,Math.max(0,preferred-Math.max(d,floor))*.22);
   const pa=gap*shareA,pb=gap*shareB;
   if(GEO&&a.z===0){
    GEO.step(s,qa,a,a.x-nx*pa,a.y-ny*pa);
    GEO.step(s,qb,b,b.x+nx*pb,b.y+ny*pb);
   }else{a.x-=nx*pa;a.y-=ny*pa;b.x+=nx*pb;b.y+=ny*pb;}
  }
 }
 for(const {q,u} of all)if(u.z===0)outOfWalls(s,q,u);
 }
}
function distanceToFront(q,e){
 let best=Infinity;
 for(const u of e.units)if(u.hp>0&&u.z===q.z)best=Math.min(best,dist(q,u));
 return best;
}
const sayFor=s=>m=>say(s,m);
function garrison(s,q,id){
 const b=Town?.at(s,id);
 if(s.mode!=='battle'||!b?.hp||b.burnUntil>s.time||b.garrison||q.role!=='archers'||q.inBuilding||q.travel||!ready(s,q))return false;
 return issueOrder(s,q,make('GARRISON',{id,key:b.node}));
}
function townLeave(s,q){return s.mode==='battle'&&Town?.leave(s,q,sayFor(s));}
const townFx=s=>({say:sayFor(s),hit,weather:s.foundation?Weather:null,smoke:s.foundation?Ground:null});
const craftTarget=(s,id)=>s.foundation&&s.craft.find(c=>c.id===id&&c.enabled&&c.hp>0);
const siegeTarget=(s,id)=>Foundation?.target(M,s,id)||craftTarget(s,id)||Town.target(s,id);
const siegeAPI=s=>({
 say:sayFor(s),count,building:id=>siegeTarget(s,id),targets:()=>s.buildings.map(b=>Town.target(s,b.id)),
 line:(st,q,target)=>!(s.foundation&&Ground?.blocksSight(st,q,target))&&Town.line(st,q,target),
 canFire:(st,team,target)=>!st.foundation||(!craftTarget(st,target.id)||team==='red'&&canObserve(st,team,target.x,target.y)), 
 damage:(id,n,kind,team)=>{
  if(s.foundation&&id===M.foundation?.breach?.id){
   if(team!==player(s)||team!=='blue'||kind!=='catapult'||s.gates[id]<=0)return false;
   s.gates[id]=Math.max(0,s.gates[id]-n);
   if(!s.gates[id]){s.terrainVersion++;say(s,'North curtain breached. Infantry can enter here.');}
   return true;
  }
  const craft=craftTarget(s,id);
  if(craft&&team==='red'&&kind==='catapult'){crossingHooks(s).damageCraft(s,craft,Math.round(n*.58));return true;}
  return Town.hurt(s,Town.at(s,id),n,kind,team,townFx(s));
 },
 splash:({x,y,radius,amount})=>{for(const q of s.squads)if(!q.inBuilding&&q.z===0&&Math.hypot(x-q.x,y-q.y)<radius+35)
   for(const u of q.units)if(u.hp>0&&Math.hypot(x-u.x,y-u.y)<radius)hit(s,q,u,amount);}
});
function siegeShot(s,o){
 if(!Siege)return false;
 return Siege.issue(s,{type:o.kind==='catapult'?'catapult':o.kind==='fire'?'fire-arrow':null,team:player(s),target:o.building,squad:o.squad},siegeAPI(s));
}
const ambushAPI={map:M,count,ready,garrison,leave:townLeave,send:issueOrder,formation,say,
 visible:(s,q,e)=>dist(q,e)<168&&!e.inBuilding&&(!s.foundation||!Ground?.blocksSight(s,q,e))&&Town.canSee(s,q,e),
 canShoot:(s,q,e)=>(!s.foundation||!Ground?.blocksSight(s,q,e))&&Town.canSee(s,q,e)};
function counterSiege(s){
 if(!s.siege||s.time<(s.nextCounterSiege??0))return;
 s.nextCounterSiege=s.time+1;
 const team=s.playerTeam==='blue'?'red':'blue',engine=s.siege.engines.find(c=>c.team===team&&c.ammo>0&&c.readyAt<=s.time);
 if(!engine)return;
 const known=s.buildings.find(b=>b.hp>0&&b.garrison&&b.revealedUntil>s.time&&
   s.squads.some(q=>q.id===b.garrison&&q.team!==team&&count(q))&&dist(engine,b.pos)<460&&dist(engine,b.pos)>57&&
   !s.squads.some(q=>q.team===team&&q.z===0&&dist(q,b.pos)<35&&count(q)));
 if(known)Siege.issue(s,{type:'catapult',team,target:known.id},siegeAPI(s));
}
const canHorseCharge=q=>q.x<M.openFieldX||M.riverRoad?.includes(q.node)&&!M.gatePassage.nodes.includes(q.node)&&!['ig','inner'].includes(q.node);
function contactMap(s){
 if(!Friction||s.time<(s.nextContactRead||0))return;
 s.nextContactRead=s.time+.14;
 for(const q of s.squads){
  q.contactRead=null;
  if(!count(q)||q.rout||q.travel||q.inBuilding)continue;
  const m=Friction.measure(s,q,{count,canReach,settled:F.settled,brace:F.brace});
  if(m?.engaged)q.contactRead={front:m.front,flank:m.flank,rear:m.rear,engaged:true,pin:m.pin,enemyId:m.enemy?.id,dx:m.dx,dy:m.dy,force:m.force,retreatThrough:m.retreatThrough};
 }
}
// Campaign reinforcements are real native squads. Keep the rear column out of
// the battle proper (and out of casualty/selection queries) until it can enter.
const campaignUnitRole={line:'swords',pikes:'spears',bows:'archers',horse:'cavalry'};
function companySquads(units,total,pace,column){
 const roster=Array.isArray(units)?units.filter(u=>u&&typeof u.name==='string'&&/^(line|pikes|bows|horse):\d{1,2}$/.test(u.slot)).slice(0,96):
  Array.from({length:Number.isFinite(total)?clamp(Math.trunc(total),0,96):0},(_,i)=>({name:'',role:column==='vanguard'&&pace==='light'&&i<3?'cavalry':'swords'}));
 const groups={};
 for(const u of roster)(groups[campaignUnitRole[u.slot?.split(':')[0]]||u.role||'swords']??=[]).push(u);
 const out=[];
 const names={swords:'Foot',spears:'Pikes',archers:'Bows',cavalry:'Horse'};
 for(const [role,people] of Object.entries(groups)){
  for(let start=0;start<people.length;start+=8){
   const chunk=people.slice(start,start+8),n=chunk.length,face=Math.PI;
   const name=(column==='vanguard'?'Vanguard':'Company')+' '+names[role]+(start?' '+(start/8+1):'');
   out.push({id:'company-'+column+'-'+role+'-'+start,name,team:'red',role,campaignCompany:true,
    x:0,y:0,z:0,node:'quay',n,formation:'line',morale:CFG.morale.start,ammo:role==='archers'?CFG.ranged.ammo:0,
    orders:[],engaging:null,coveredUntil:0,path:[],travel:null,contactAt:-9,looseAt:-9,pinnedAt:-9,touched:null,moving:false,
    face,wanted:null,ai:'',actionUntil:0,acted:false,
    units:chunk.map((u,i)=>{
     const base=i===0?CFG.health.officer:CFG.health.soldier;
     const max=base*(1+(u.warHealth??0)/100);
     return {i,x:0,y:0,z:0,hp:u.injury==='light'?max*.7:max,companyMaxHp:max,companySlot:u.slot,name:u.name||name+' '+(i+1),cd:i*.04,angle:face,disorder:0};
    })});
  }
 }
 return out;
}
function stageCompany(s,squads,nodes,spread,entry=false){
 const planned=[];
 for(const q of squads){
  let spot=null;
  for(const key of nodes){
   const base=p(key);
   for(const [dx,dy] of spread){
    const test={x:base.x+dx,y:base.y+dy,z:0};
    if(GEO?.obstructed(s,q,test.x,test.y))continue;
    if(planned.some(a=>dist(a.pos,test)<28))continue;
    if(s.squads.some(a=>count(a)&&a.z===0&&(dist(a,test)<(a.team==='blue'&&entry?65:24)||
     a.team==='blue'&&entry&&a.units.some(u=>u.hp>0&&dist(u,test)<38))))continue;
    spot={pos:test,key,q};break;
   }
   if(spot)break;
  }
  if(!spot)return false; // no partial deployment or safe-point teleport through a contested room
  planned.push(spot);
 }
 for(const {pos,key,q} of planned){
  Object.assign(q,pos,{node:key});
  s.squads.push(q);F.set(s,q,q.role==='archers'?'loose':'line');
  global.SiegeShortKings?.registerScout(s,q);
  place(s,q);
 }
 return true;
}
const companySpread=[[0,0],[20,22],[-20,22],[20,-22],[-20,-22],[40,0],[-40,0],[0,38],[0,-38]];
const reliefNodes=['dock','bridge','mill','quay','bend'];
function initCampaignColumn(s,c){
 if(!c||!['light','split','full'].includes(c.pace))return;
 const vanguard=companySquads(c.vanguardUnits,c.vanguard,c.pace,'vanguard'),main=companySquads(c.mainUnits,c.main,c.pace,'main');
 const delay=Number.isFinite(c.delaySeconds)&&c.pace!=='full'?clamp(c.delaySeconds,0,54):0;
 if(!vanguard.length&&!main.length)return;
 const gate=s.squads.find(q=>q.id==='redgate');
 if(gate){gate.units=gate.units.slice(0,6);gate.n=gate.units.length;place(s,gate);}
 const staged=stageCompany(s,delay>0?vanguard:[...vanguard,...main],['courtS','yard','courtN','quay','bend','ig','sideWard','ramp','mill','dock'],companySpread);
 if(!staged){say(s,'The company had no safe room to deploy. The Riverbend garrison holds its posts.');return;}
 if(delay>0&&main.length)s.campaignColumn={due:delay,main,rook:c.rook===true&&(Array.isArray(c.mainUnits)?c.mainUnits.some(u=>/\brook\b/i.test(u?.name||'')):true),arrived:false,notice:false};
}
function tickCampaignColumn(s){
 const col=s.campaignColumn;
 if(!col||col.arrived||s.time+1e-8<col.due)return;
 // The eastern river approach remains an actual entry lane. If contested,
 // reinforcements wait outside instead of spawning inside occupied ground.
 if(!stageCompany(s,col.main,reliefNodes,companySpread,true))return;
 col.arrived=true;col.at=s.time;col.notice=true;
 say(s,col.rook?'Rook and the main column have reached the river approach.':'The company’s rear column has reached the river approach.');
}
function step(s,dt){
 if(s.mode!=='battle')return;
 dt=Math.min(.06,Math.max(0,dt));s.time+=dt;
 tickCampaignColumn(s);
 contactMap(s);
 Morale?.tick(s,dt,{count,say,sees:(st,q,w)=>q.inBuilding?false:canReach(st,q,w,true)});
 if(s.scenario==='defense'){loseCastellan(s);AttackAI.update(s,attackAPI);}
 else{Ambush?.update(s,ambushAPI);decide(s);}
 if(Town){
  const plan=s.townAmbush?.plan;
  for(const q of s.squads)q.townBlock=!!(plan?.spring&&plan.body===q.id&&plan.holdOrder)||
   !!(q.team===s.playerTeam&&current(q)?.type==='HOLD');
  counterSiege(s);
 }
 const before=s.gates.outer;
 if(s.foundation){
  for(const d of s.nativeDispatches||[])if(!d.delivered&&d.at<=s.time){
   d.delivered=true;
   const ok=global.StoneOrders?.carryDelivered(s,d.order);
   if(d.order.type==='ramCrew')d.accepted=Boolean(ok);
   say(s,ok?'Dispatch delivered. The captain acknowledged the order.':'Dispatch delivered, but the captain could not carry it out.');
  }
  Weather.tick(s,dt);Plans.tick(s,planAdapter);
  Ground?.tick(s,dt,groundHooks(s));Dispatch?.tick(s,dt,dispatchHooks(s));
  global.RiverCaptain?.watch(s,{visible:(st,team,target)=>canObserve(st,team,target.x,target.y,target)});
  Cross?.tick(s,dt,crossingHooks(s));
  if(player(s)==='blue'&&s.time>(s.nextFoundationCounter??0)){
   s.nextFoundationCounter=s.time+1.2;
   const api=crossingHooks(s);
   const target=s.craft.find(c=>Cross?.assess(s,'red',c,api)?.ok&&c.status!=='idle'&&((s.foundationShots||{})[c.id]||0)<(c.id==='ladder'?1:2));
   // The rival keeps enough bolts for a second approach, rather than emptying the rack.
   if(target&&(Cross.ballistaStatus(s,'red')?.ammo??0)>2&&Cross.shoot(s,'red',target,api).ok){const seen=s.foundationShots??={};seen[target.id]=(seen[target.id]||0)+1;}
  }
 }
 global.StoneCraft.tick(s,dt,{count,say:m=>say(s,m),pace:c=>s.foundation?Weather.enginePace(s,c):1,underFire:c=>{
  const close=s.squads.filter(q=>q.team==='red'&&q.morale>=12&&count(q)>0&&q.z===1&&Math.hypot(q.x-c.x,q.y-c.y)<100);
  const support=s.squads.some(q=>q.team==='blue'&&q.role==='archers'&&q.volleyUntil>s.time&&Math.hypot(q.x-c.x,q.y-c.y)<245);
  const concentrated=c.kind==='ladder'&&close.length>1?1.48:1;
  return close.reduce((pressure,q)=>pressure+(q.role==='archers'?.50:.32)*count(q)/12,0)*concentrated*(support?.25:1);
 }});
 if(before>0&&s.gates.outer<=0)say(s,s.scenario==='defense'?'Outer gate breached. The gatehouse can still be defended.':'Outer gate breached. Send infantry to the gatehouse.');
 global.SiegeShortKings?.before(s);
 global.RiverManeuvers?.tick(s,maneuverAPI);
 assignMarket(s);
 for(const q of s.squads.filter(q=>count(q)&&!q.inBuilding)){
  if(q.will?.mission)Will.runMission(s,q,missionAdapter);
  const {x,y}=q, o=current(q), enemy=o?.type==='ATTACK'&&s.squads.find(e=>e.id===o.params.target&&count(e));
  const held=!q.rout&&!q.brokenFormation&&!q.travel&&q.role!=='archers'&&enemy&&enemy.z===q.z&&distanceToFront(q,enemy)<43&&s.time-q.pinnedAt<.67;
  q.givingGround=false;q.pullRisk=0;if(March)q.stairTick=false;
  const push=q.brokenFormation&&!q.rout&&!q.travel&&q.z===0&&Clash.meter(s,q);
  const opposed=push&&s.squads.find(e=>e.id===push.opponent);
  if(opposed&&push.advantage<.45&&push.pressure>.36&&opposed.z===q.z&&dist(q,opposed)<42&&
     ['ATTACK','ATTACK_MOVE','HOLD','GUARD','SECURE'].includes(o?.type)){
   const d=dist(q,opposed);
   const slide=dt*(5+8*push.pressure);
   const tryAt={x:x+(x-opposed.x)/Math.max(1,d)*slide,y:y+(y-opposed.y)/Math.max(1,d)*slide};
   if(room(x,y,q.z)===room(tryAt.x,tryAt.y,q.z)&&tryAt.x>38&&tryAt.x<1008&&tryAt.y>45&&tryAt.y<603){
    if(GEO)GEO.step(s,q,q,tryAt.x,tryAt.y);else{outOfWalls(s,q,tryAt);q.x=tryAt.x;q.y=tryAt.y;}
   }
   q.givingGround=true;
  }else if(!held)locomote(s,q,dt);
  if(q.contactRead?.engaged&&!q.rout&&!q.travel&&q.z===0&&['ATTACK','ATTACK_MOVE','HOLD','GUARD','SECURE'].includes(o?.type)){
   const c=q.contactRead;
   const enemyLine=s.squads.find(a=>a.id===c.enemyId)?.contactRead;
   const support=F.settled(s,q)&&!q.brokenFormation&&['guard','pike','square'].includes(q.formation)?.14:0;
   const advantage=c.force-(enemyLine?.force??.37)-support+(c.rear||0)*.16;
   const gain=clamp((advantage-.045)*5,0,2.2)*dt;
   if(gain&&GEO){GEO.step(s,q,q,q.x-c.dx*gain,q.y-c.dy*gain);if(advantage>.24)q.givingGround=true;}
  }
  if(q.pullRisk){q.morale=Math.max(0,q.morale-q.pullRisk*1.25*dt);}

  if(q.will&&!q.will.mission&&!q.givingGround){
   Will.run(s,q,dt,{
    visible:(a,b,bow)=>canReach(s,a,b,bow),
    safe:(a,b)=>room(a.x,a.y,a.z)===room(b.x,b.y,b.z)&&b.x>39&&b.y>46&&b.x<1007&&b.y<609&&
     [.25,.5,.75,1].every(k=>{
      const pt={x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k},clear=outOfWalls(s,q,{...pt});
      return pt.x===clear.x&&pt.y===clear.y&&(!GEO||!GEO.obstructed(s,q,pt.x,pt.y));
     }),
    move:(a,b,seconds,factor)=>move(a,b.x,b.y,seconds,pace(a)*factor,s)
   });
  }
  q.moving=q.x!==x||q.y!==y;
  if(q.moving)q.lastStrideAt=s.time;
  const d=Math.hypot(q.x-x,q.y-y);
  const charge=q.role==='cavalry'&&q.z===0&&!q.travel&&q.x<M.openFieldX&&s.time<(q.chargeUntil||0);
  if(March){
   if(q.role==='cavalry')March.horseMomentum(s,q,(q.x-x)*(s.foundation?Weather.charge(s,q):1),(q.y-y)*(s.foundation?Weather.charge(s,q):1),dt,canHorseCharge(q));
   else if(q.stairTick||q.stairActive||q.stairWidth>0||March.onSteps(q))March.posture(s,q,q.stairTick||March.onSteps(q),q.stairTick?q.stairHeading:null,dt);
  }else q.chargeRun=charge?Math.max(0,Math.min(82,(q.chargeRun||0)+(d>dt*22?d:-dt*32))):0;
  const prior=q.face;
  if(!q.givingGround)wheel(s,q,q.x-x,q.y-y,dt);
  if(s.foundation)Weather.fatigue(s,q,dt,{moving:q.moving,climbing:!!q.travel,engaged:!!q.contactRead?.engaged,running:q.chargeUntil>s.time});
  March?.wheelTick(s,q,prior,q.wanted,q.z===0&&!q.rout&&!q.travel&&!q.brokenFormation&&!q.givingGround&&
    !q.contactRead?.engaged&&!q.stairActive&&!(q.stairWidth>.025)&&!q.narrowHop&&
    !atGateMouth(q)&&!q.inBuilding&&q.formation!=='loose'&&current(q)?.type!=='CREW');
  const type=current(q)?.type;
  March?.fieldTick(s,q,q.x-x,q.y-y,dt,q.z===0&&(q.x<385||global.SiegeShortKings?.marketRoom(q))&&!q.rout&&!q.travel&&!q.narrowHop&&
   !q.stairActive&&!q.contactRead?.engaged&&!q.givingGround&&!(q.chargeUntil>s.time)&&
   (!type||['MOVE','ATTACK_MOVE','GUARD','ATTACK','HOLD','HALT','WAIT'].includes(type)));
 }
 Motion?.trafficFrame(s);
 const by={blue:[],red:[]};for(const q of s.squads)if(!q.inBuilding)for(const u of q.units)if(u.hp>0)by[q.team].push({q,u});
 for(const q of s.squads){if(q.inBuilding)continue;let i=0;q.loose=0;for(const u of q.units)if(u.hp>0){march(s,q,u,i++,by[q.team==='blue'?'red':'blue'],dt,by[q.team]);resolveShieldPush(s,dt,q,u);}
  if(q.loose>i*CFG.report.looseShare)q.looseAt=s.time;
  q.lastCohesion=!i||q.loose<i*.55;
 }
 spread(s);
 if(Town){Siege.tick(s,dt,siegeAPI(s));Town.tick(s,dt,townFx(s));}
 effects(s,dt);
 Clash.update(s,dt,msg=>say(s,msg));
 if(s.heroEvents?.length){
  for(let i=s.heroRead??0;i<s.heroEvents.length;i++)if(s.heroEvents[i].team===s.playerTeam)say(s,s.heroEvents[i].text);
  s.heroRead=s.heroEvents.length;
 }
 Defense.update(s,dt,defensiveAPI);
 const inCircle=(team,x,y,r)=>s.squads.filter(q=>q.team===team&&!q.scout&&q.morale>=12&&!q.inBuilding).reduce((n,q)=>n+q.units.filter(u=>u.hp>0&&u.z===0&&Math.hypot(u.x-x,u.y-y)<r).length,0);
 const holds=o=>{const b=inCircle('blue',o.x,o.y,o.radius);return b>=o.minimum&&b>inCircle('red',o.x,o.y,o.radius);};
 const {gatehouse,keep}=M.objectives;
 if(s.gatehouse<1){
  if(holds(gatehouse))s.gatehouse=Math.min(1,s.gatehouse+dt*gatehouse.gain*.73);
  else if(inCircle('red',gatehouse.x,gatehouse.y,gatehouse.radius)>=3)
   s.gatehouse=Math.max(0,s.gatehouse-dt*.07);
  if(s.gatehouse>=1){s.gates.inner=0;say(s,GEO?'Market secured. Both citadel entrances are open. Choose the stairs or river road.':'Gatehouse seized. The inner gate is open. Take the keep!');}
 }
 if(holds(keep))s.keep=Math.min(1,s.keep+dt*keep.gain*.78);else s.keep=Math.max(0,s.keep-dt*keep.loss);
 const blue=s.squads.some(q=>q.team==='blue'&&count(q)&&q.morale>=12);
 const red=s.squads.some(q=>q.team==='red'&&count(q)&&q.morale>=12);
 if(s.scenario==='defense'){
  if(s.keep>=1||!red){s.failed=true;s.mode='ended';s.outcome=s.keep>=1?'keep lost':'garrison broken';say(s,s.keep>=1?'The keep is lost.':'The garrison can no longer hold.');}
  else if(!blue||s.time>=(s.defenseDeadline??HOLD_TIME)){s.won=true;s.mode='ended';s.outcome=blue?'relief arrives':'assault repelled';say(s,blue?'Relief arrives. Stonegate holds.':'The assault breaks. Stonegate holds.');}
 }else{
  if(s.keep>=1){s.won=true;s.mode='ended';say(s,'Stonegate is yours.');}
  if(!blue&&!s.won&&!global.FieldPursuit?.pending?.(s)){s.failed=true;s.mode='ended';say(s,'Your army has broken.');}
 }
 if(s.foundation&&s.mode==='battle')global.RiverChampions?.tick(s,{visible:(st,team,t)=>canObserve(st,team,t.x,t.y,t),say:sayFor(s)});
}
const foe=(s,o)=>s.squads.find(v=>v.id===o.params.target);
/** An order in words. */
function intent(s,o){
 const g=o.params;
 if(o.type==='ATTACK')return 'Attack '+(foe(s,o)?.name||'target');
 if(o.type==='SECURE')return g.target==='gatehouse'?'Secure gatehouse':g.target==='keep'?'Take the keep':'Advance · '+g.target;
 if(o.type==='ASSAULT_GATE')return 'Attack inner gate';
 if(o.type==='CROSS')return 'Cross to the wall';
 if(o.type==='ATTACK_MOVE')return 'Attack-move';
 if(o.type==='GUARD')return g.friend?(g.reinforce?'Supporting ':'Guarding ')+(s.squads.find(v=>v.id===g.friend)?.name||'a squad'):'Guarding this ground';
 if(o.type==='RETREAT')return 'Retreating';
 if(o.type==='WAIT')return 'Waiting '+Math.ceil(g.seconds-(o.elapsed||0)-1e-9)+'s';
 return o.type==='MOVE'?'Redeploy':'';
}
/** What the squad is doing now: routing, climbing, crewing, unreachable, fighting, losing (contact),
 * reforming, moving or holding. */
function condition(s,q){
 if(q.rout)return 'routing';
 if(q.inBuilding)return 'garrisoned';
 if(q.pullRisk>.3)return 'pulling through';
 if(q.contactRead?.flank&&q.contactRead?.front)return 'refusing flank';
 if(q.chokeHeld)return 'lane blocked';
 if(q.travel)return 'climbing';
 if(current(q)?.type==='CREW')return 'crewing';
 if(q.blocked&&current(q))return 'unreachable';
 if(q.brokenFormation)return q.givingGround?'giving ground':'formation broken';
 if(q.stairActive)return 'filing';
 if(March?.reforming(s,q))return 'reforming';
 const broken=q.units.filter(u=>u.hp>0&&s.time<u.disorder).length;
 if(broken>=Math.max(CFG.facing.flankedMin,count(q)*CFG.facing.flankedShare))return 'flanked';
 const bow=q.role==='archers'&&q.ammo>0;
 if(s.time-q.contactAt<(bow?CFG.report.contact.shooting:CFG.report.contact.melee))return 'fighting';
 if(current(q)?.type==='ATTACK'&&q.touched===current(q).params.target)return 'losing';
 if((!March?.fieldMarching(q)&&March?.wheeling(q))||(q.wanted!=null&&Math.abs(turnBy(q.face,q.wanted))>.35))return 'turning';
 if(s.time<(q.reformUntil||0)||s.time-q.looseAt<CFG.report.reformLinger)return 'reforming';
 return q.moving?'moving':'holding';
}
/** The condition and the order in words, for cards and the command bar. */
function label(s,q){
 const state=condition(s,q),o=current(q),behind=q.orders.length-1,waiting=behind>0?' (+'+behind+' queued)':'';
 if(state==='routing')return 'Routing';
 if(state==='garrisoned')return 'Garrisoned · '+(Town.at(s,q.inBuilding)?.name||'Building');
 if(state==='pulling through')return 'Pulling through · exposed';
 if(state==='refusing flank')return 'Front held · refusing flank';
 if(current(q)?.type==='ATTACK'&&q.role==='cavalry'&&foe(s,current(q))?.rout)return 'Pursuing routed troops';
 if(state==='lane blocked')return 'Lane blocked · clear the defender';
 const stage=marketPost(s,q);if(stage)return stage.waiting?'Waiting for a clear market lane':'Forming up · '+M.marketStaging.slots.find(p=>p.key===stage.key).label;
 if(state==='climbing')return (q.travel.kind==='ladder'?'Climbing ':q.travel.kind==='tower'?'Crossing ':q.z>p(q.travel.to).z?'Descending stairs ':'Climbing stairs ')+q.crossed+'/'+count(q)+waiting;
 if(state==='crewing'){const c=status(s,o.params.target);return c?.crew===q.id?(global.StoneCraft.statusLabel(c)||'Crewing')+' · '+c.name:'Crew released';}
 if(state==='unreachable'){
  const goal=o.type==='ATTACK'?foe(s,o)?.name||'the target':o.type==='CROSS'?'the wall':o.type==='ASSAULT_GATE'?'the inner gate':'the destination';
  return 'Cannot reach '+goal+' · '+(q.why||'no way through')+waiting;
 }
 const bow=q.role==='archers'&&q.ammo>0;
 const words={'giving ground':'Giving ground','formation broken':'Formation broken',fighting:bow?'Shooting':'Fighting',losing:'Losing contact',flanked:'Flanked',filing:'Stairs · Two files',turning:'Turning',reforming:'Reforming',moving:'Moving',holding:'Holding'}[state];
 const headline=March?.fieldMarching(q)&&['moving','turning','reforming'].includes(state)?'Marching':words;
 const aim=o?intent(s,o):q.ai||'';
 return (aim?headline+' · '+aim:headline)+waiting;
}
/** An order in words, for the queue list. */
function describe(s,o){
 const g=o.params;
 if(o.type==='MOVE')return 'March';
 if(o.type==='HOLD')return 'Hold';
 if(o.type==='CHANGE_FORMATION')return 'Form '+F.get(g.name).name;
 if(o.type==='CREW')return 'Crew the '+(status(s,g.target)?.name||g.target);
 if(o.type==='FLEE')return 'Flee';
 return intent(s,o);
}
function goalOf(s,o){
 const g=o.params;
 if(o.type==='GUARD'&&g.friend){const f=s.squads.find(v=>v.id===g.friend);return f&&count(f)?[f.x,f.y]:null;}
 if(o.type==='ATTACK'){const e=foe(s,o);return e&&count(e)?[e.x,e.y]:null;}
 if(o.type==='CREW'){const c=status(s,g.target);return c?[c.x,c.y]:null;}
 return g.x!=null?[g.x,g.y]:N[g.key]?N[g.key].slice(0,2):null;
}
/** Where a squad's orders lead, for drawing them: the points still to walk, the attacked squad,
 * whether the way is closed, and the queued points. Null when no order leads anywhere.
 * An order that has not run yet (given while paused or deploying) is routed here. */
function course(s,q){
 if(!count(q))return null;
 const o=current(q),goal=o&&goalOf(s,o);
 const marks=q.orders.map((next,index)=>({index,type:next.type,point:goalOf(s,next),movable:['MOVE','ATTACK_MOVE','GUARD','RETREAT'].includes(next.type)&&!next.params.friend})).filter(m=>m.point);
 const queued=marks.filter(m=>m.index>0).map(m=>m.point);
 if(!goal)return queued.length?{type:o?.type,points:[[q.x,q.y]],target:null,blocked:false,queued,marks}:null;
 const target=o.type==='ATTACK'?foe(s,o):null,key=target?target.node:o.params.key;
 let path=q.path,blocked=!!q.blocked;
 if(!q.sig&&!q.travel&&key&&key!==q.node){
  path=route(s,q.node,key,q);
  blocked=!path.length&&!(target&&q.z===0&&target.z===0&&q.x<M.openFieldX&&target.x<M.openFieldX);
 }
 const points=[[q.x,q.y]];
 if(!blocked){
  for(const hop of path)points.push(N[hop.key].slice(0,2));
  // The last node of a route gives way to the exact goal.
  if(path.length&&path.at(-1).key===key)points.pop();
 }
 points.push(goal);
 return {type:o.type,points,target,blocked,queued,marks};
}
// Standing missions select destinations, then go through normal battle orders.
const willLocations={market:{label:'Market Square',key:'hold'},keep:{label:'Inner Keep',key:'keep'},
 north:{label:'North Wall',key:'nwall'},south:{label:'South Wall',key:'swall'},
 inner:{label:'Inner Gate',key:'ig'}};
const willNode=(key,label,wait)=>N[key]?{key,...p(key),label,wait}:null;
const willOpen=(s,q)=>q.team==='red'||s.gates.outer<=0||(s.foundation&&s.gates.breach<=0&&q.role!=='cavalry')||q.z===1||
 (q.role!=='cavalry'&&s.craft.some(c=>global.StoneCraft.routeReady(c)));
function willPoint(point,q){
 if(point.x<28||point.x>1065||point.y<42||point.y>(M.size?M.size.height-23:620))return null;
 const result=moveParams(point.x,point.y);
 if(q.role==='cavalry'&&N[result.key]?.[2])return null;
 return {key:result.key,z:N[result.key]?.[2]||0,x:point.x,y:point.y,label:'map marker'};
}
function willObjective(s,q,id){
 const selected=id==='next'?(q.team==='red'?(s.gatehouse>=1||s.gates.inner<=0?'keep':'market'):(s.gatehouse>=1?'keep':'market')):id;
 const goal=willLocations[selected];if(!goal)return null;
 if(!willOpen(s,q)&&!['north','south'].includes(selected))return willNode('lg','outer gate approach','Waiting for an opening');
 if(selected==='keep'&&q.team==='blue'&&s.gatehouse<1)return willNode('hold','Market Square');
 return willNode(goal.key,goal.label);
}
const missionAdapter={
 known:id=>Object.hasOwn(willLocations,id),
 point:willPoint,
 clear:q=>{if(current(q)?.willOrder){q.orders=[];reset(q);}},
 hasPlan:(s,q)=>Boolean(s.plans?.items.some(x=>x.squadId===q.id&&!['done','completed','complete','cancelled','failed','blocked'].includes(x.status))),
 objective:willObjective,
 sweep:(s,q)=>q.team==='red'?willNode(s.gatehouse>=1?'ig':'hold',s.gatehouse>=1?'inner approach':'market approach'):
  !willOpen(s,q)?willNode('lg','outer gate approach','Watching the gate · no visible foe'):willObjective(s,q,'next'),
 targetable:(s,q,e,bow)=>count(e)>0&&!e.inBuilding&&(!e.rout||q.role==='cavalry')&&
  (bow||q.z===e.z)&&canReach(s,q,e,bow)&&(!GEO||GEO.visible(s,e))&&
  (!s.foundation||canObserve(s,q.team,e.x,e.y,e,q)),
 reachable:(s,q,d)=>d.key===q.node||route(s,q.node,d.key,q).length>0,
 issue:(s,q,kind,target,scale)=>{
  const motion=kind==='move',attack=kind==='attack';
  const goal=motion?{key:target.key,x:target.x,y:target.y,pace:pace(q)*scale}:attack?{target:target.id}:{};
  if(motion&&GEO&&GEO.obstructed(s,q,goal.x,goal.y)){delete goal.x;delete goal.y;}
  q.will.issuing=true;
  let ok;try{ok=issueOrder(s,q,make(motion?'MOVE':attack?'ATTACK':'HOLD',goal));}finally{delete q.will.issuing;}
  if(ok&&current(q)){
   current(q).willOrder=true;
   if(attack&&q.will.posture==='aggressive'&&q.role==='cavalry'&&scale>1&&dist(q,target)>49&&
      canHorseCharge(q)&&target.z===0&&(!s.foundation||Weather.charge(s,q)>.78)&&
      (!Flow||Flow.direct(s,q,q.x,q.y,target.x,target.y)))active(s,q);
  }
  return ok;
 }
};
function standingOrder(s,q,on,spec){
 if(!on){missionAdapter.clear(q);return Will.set(s,q,false);}
 return spec?Will.configure(s,q,spec,missionAdapter):Will.set(s,q,true);
}
function resolvePlan(leg,q,s){
 const a=leg.params||{},target=a.target&&s.squads.find(e=>e.id===a.target&&e.team!==q.team&&count(e)&&canObserve(s,q.team,e.x,e.y,e));
 if(target)return {key:target.node,x:target.x,y:target.y};
 if(a.target)return null;
 if(leg.kind==='hold')return {key:q.node,x:q.x,y:q.y};
 if(a.key&&N[a.key])return {key:a.key,x:a.x,y:a.y};
 if(!Number.isFinite(a.x)||!Number.isFinite(a.y))return null;
 const dest=moveParams(a.x,a.y);
 if(GEO&&N[dest.key][2]===0&&!GEO.obstructed(s,q,a.x,a.y)){dest.x=a.x;dest.y=a.y;}
 return dest;
}
// Preview the routes the engine actually evaluates; an unopened gate isn't a usable road.
function previewPlan(s,q,legs){
 let at={key:q.node,x:q.x,y:q.y},stalled=false;
 return legs.map(leg=>{
  const dest=resolvePlan(leg,q,s);
  if(!dest||stalled)return {status:'blocked',points:[[at.x,at.y]],reason:'Previous waypoint is unreachable.'};
  const same=at.key===dest.key;
  const open=same?[]:route(s,at.key,dest.key,q);
  const possible=open.length||same?open:route(s,at.key,dest.key,q,true);
  const condition=Boolean(leg.conditions?.length);
  const status=!same&&!possible.length?'blocked':condition||!same&&!open.length?'conditional':'open';
  const end=[dest.x??N[dest.key][0],dest.y??N[dest.key][1]];
  const points=[[at.x,at.y],...possible.map(h=>N[h.key].slice(0,2))];
  if(status==='blocked'||Math.hypot(points.at(-1)[0]-end[0],points.at(-1)[1]-end[1])>1)points.push(end);
  stalled=status==='blocked';at={key:dest.key,x:end[0],y:end[1]};
  return {status,points,reason:status==='blocked'?'No route for this squad.':status==='conditional'?'Waiting on route or trigger.':null};
 });
}
const planEnv={resolve:resolvePlan,count,route,momentum:(s,q)=>Weather.charge(s,q)};
const planAdapter={
 squad:(s,id)=>s.squads.find(x=>x.id===id),
 check:(s,q,c,leg)=>Foundation.check(s,M,q,c,leg,planEnv),
 issue:(s,q,leg,plan)=>{
  const params=resolvePlan(leg,q,s);
  if(!params||!count(q)||q.rout||q.travel)return {ok:false,reason:'Squad not ready.'};
  const charging=leg.kind==='charge';
  if(charging&&(q.role!=='cavalry'||q.actionUntil>s.time))return {ok:false,reason:'Cavalry charge is not ready.'};
  const target=leg.params?.target&&s.squads.find(v=>v.id===leg.params.target&&v.team!==q.team&&count(v));
  const order=target&&['attack','charge'].includes(leg.kind)?make('ATTACK',{target:target.id}):
   leg.kind==='hold'?make('HOLD'):leg.kind==='attack'?make('ATTACK_MOVE',params):make('MOVE',params);
  if(!issueOrder(s,q,order))return {ok:false,reason:'Order refused by the battle.'};
  const token=String(plan.id??'plan')+':'+s.time.toFixed(5);
  q.orders[0].planToken=token;
  if(charging){
   F.set(s,q,'wedge');
   q.chargeUntil=s.time+Math.max(4.8,CFG.ability.charge.lasts);
   q.actionUntil=s.time+CFG.ability.charge.again;
  }
  return {ok:true,token};
 },
 progress:(s,q,leg,token)=>{
  const live=q.orders.find(x=>x.planToken===token);
  if(!live)return leg.params?.target&&!s.squads.some(v=>v.id===leg.params.target&&count(v))?'done':'cancelled';
  if(leg.kind==='hold'||live.status==='done')return 'done';
  if(q.blocked&&!q.travel)return {status:'blocked',reason:q.why||'This route is blocked.'};
  return 'active';
 },
 stop:(s,q,plan)=>{if(q?.orders[0]?.planToken?.startsWith(String(plan.id)+':'))hold(s,q);},
 report:()=>{}
};
const maneuverAPI={
 issue:issueOrder,say,
 sees:(s,team,target)=>canObserve(s,team,target.x,target.y,target),
 reaches:(s,q,target)=>target.node===q.node||route(s,q.node,target.node,q).length>0,
 point:(s,q,x,y)=>{
  if(GEO.obstructed(s,q,x,y))return null;
  const d=moveParams(x,y);const point={key:d.key,x,y,z:0};
  if(N[d.key]?.[2]||M.roomAt(x,y,0)!==M.roomAt(N[d.key][0],N[d.key][1],0))return null;
  if(d.key!==q.node&&!route(s,q.node,d.key,q).length)return null;
  if(!canReach(s,{...p(d.key),team:q.team},point,false))return null;
  if(s.foundation&&Ground?.blocksMove(s,q,p(d.key),point))return null;
  return point;
 }
};
function maneuver(s,o){
 const api=global.RiverManeuvers;if(!api)return false;
 if(o.kind==='cancel')return api.cancel(s,maneuverAPI);
 const ok=api.issue(s,o,maneuverAPI);
 if(!ok)say(s,'Maneuver unavailable. Check the squads, the visible target, and the route.');
 return ok;
}
function canObserve(s,team,x,y,target={x,y,z:0},observer=null){
 target={...target,z:target.z??0};
 const scouts=observer?[observer]:s.squads.filter(q=>q.team===team);
 if(target.inBuilding&&!observer?.inBuilding)return false;
 return scouts.some(q=>q&&count(q)&&!q.rout&&dist(q,target)<(q.scout?166:q.z===1?200:120)*(Weather?.sight(s)||1)&&
   (q.z===target.z||q.z===1||target.z===1)&&(target.cloudSurface||!Ground?.blocksSight(s,q,target))&&
   GEO.reach(s,q,target,true,q.inBuilding,target.inBuilding));
}
const groundHooks=s=>({move:(q,x,y,site)=>issueOrder(s,q,make('MOVE',site?.key?{key:site.key,x,y}:moveParams(x,y))),
 hold:q=>hold(s,q),visible:(team,x,y,target)=>canObserve(s,team,x,y,target),say:m=>say(s,m),wind:Weather.drift(s,1)});
const dispatchHooks=s=>({visible:(st,team,observer,target)=>canObserve(st,team,target.x,target.y,target,observer),
 submit:(st,spec)=>Plans.submit(st,spec,planAdapter),report:(st,event)=>event?.text&&say(st,'Dispatch received: '+event.text),obstacles:(st,r)=>(Ground?.view(st,player(st),groundHooks(st))?.barricades||[]).filter(v=>dist(v,r)<r.radius)});
const crossingHooks=s=>({fall:(st,q,u,height,landing)=>{
 if(u.fall||u.hp<=0)return false;
 const effect=Motion.fallImpact(height);if(!effect)return false;
 if(GEO.obstructed(st,q,landing.x,landing.y))return false;
 u.fall={...effect,start:st.time,x0:u.x,y0:u.y,x:landing.x,y:landing.y};u.weaponPose=null;return true;
 },say:(st,msg)=>say(st,msg),visible:(st,team,t)=>canObserve(st,team,t.x,t.y,{...t,z:0}),
 line:(st,p,t)=>!Ground?.blocksSight(st,p,t)&&GEO.reach(st,p,{...t,z:0},true),
 damageCraft:(st,t,amount)=>{t.hp=Math.max(0,t.hp-amount);if(t.hp<=0){const crew=st.squads.find(q=>q.id===t.crew);if(crew?.orders[0]?.params.target===t.id)halt(st,crew);t.crew=null;t.status='destroyed';}}
});
function foundationAction(s,o){
 if(!Foundation||!Plans||s.mode==='ended')return false;
 let r=false;
 const who=player(s),q=s.squads.find(v=>v.id===o.squadId&&v.team===who);
 const action=({cancel:'cancelPlan','ballista-post':'ballistaPost','ballista-shot':'ballistaShoot','breach-shot':'bombard'})[o.action]||o.action;
 if(action==='enable'){
  if(s.mode!=='deploy'||s.foundation)return false;
  s.foundation=true;Weather.init(s,M,'dry');Ground?.init(s,M.groundTactics);Cross?.init(s,M);Cross?.deployWall(s,M,{place});
  if(s.scenario==='defense'&&['stores','rally'].includes(o.campaignPrep)){
   s.campaignPreparation=o.campaignPrep;
   if(o.campaignPrep==='rally'){s.defenseDeadline=62;say(s,'Campaign relief pact: allied relief arrives eight seconds earlier.');}
   else{
    const bows=s.squads.find(q=>q.id==='redbow'&&q.team==='red');
    if(bows)bows.ammo+=24;
    const ballista=s.crossings?.ballistae.find(v=>v.team==='red');
    if(ballista)ballista.ammo+=2;
    say(s,'Campaign stores: 24 extra arrows for Court Bows and two ballista bolts.');
   }
  }
  if(s.scenario==='defense'&&o.campaignTravel){
   s.campaignTravel=o.campaignTravel;
   if(s.campaignTravel.arrival==='late')s.defenseDeadline+=8;
   const bows=s.squads.find(v=>v.id==='redbow'&&v.team==='red');
   const rear=Array.isArray(s.campaignTravel.rear)?new Set(s.campaignTravel.rear.filter(k=>/^bows:[1-7]$/.test(k)).slice(0,2)).size:0;
   if(!s.campaignTravel.siegeColumn&&bows&&rear&&bows.units.length>rear+1){bows.units=bows.units.slice(0,-rear);bows.n=bows.units.length;place(s,bows);}
  }
  const base=s.squads.find(v=>v.team===who&&v.role==='swords'),node=who==='blue'?'field':'yard',spot=p(node);
  const scout={...base,king:undefined,pursuit:undefined,regroup:undefined,type:'scout',id:'scout',name:'Scout Detachment',scout:true,x:spot.x-29,y:spot.y-21,z:0,node,n:5,orders:[],path:[],formation:'loose',units:Array.from({length:5},(_,i)=>({i,x:spot.x,y:spot.y,z:0,angle:base.face,hp:13,cd:i*.09,disorder:0}))};
  s.squads.push(scout);global.SiegeShortKings?.registerScout(s,scout);place(s,scout);
  if(s.campaignTravel?.scouted===true){const gate=p(M.orderNodes.outer);const dir=Number.isFinite(gate?.x)?Math.sign(gate.x-scout.x):1;scout.x+=dir*15;place(s,scout);}
  if(s.scenario==='defense')initCampaignColumn(s,s.campaignTravel?.siegeColumn);
  Dispatch?.init(s,M.commandPost,{mode:o.mode||'direct',team:who});s.drillVariant=o.variant===1?1:0;return true;
 }
 if(!s.foundation)return false;
 if(action==='acknowledgeReserve'){if(!s.campaignColumn?.notice)return false;s.campaignColumn.notice=false;return true;}
 if(action==='weather')return s.mode==='deploy'&&['dry','rain'].includes(o.mode)&&Boolean(Weather.setMode(s,o.mode));
 if(action==='mode'){if(s.mode!=='deploy'||!['direct','command','academy'].includes(o.mode))return false;Dispatch?.init(s,M.commandPost,{mode:o.mode,team:who});s.drillVariant=o.variant===1?1:0;return true;}
 if(action==='plan'){
  const raw=o.spec||o,owned=s.squads.find(v=>v.id===raw.squadId&&v.team===who);
  if(!owned)return false;
  r=Plans.submit(s,{squadId:owned.id,team:who,source:raw.source,legs:raw.legs,delay:raw.source==='dispatch'?2.2:0},planAdapter);
 }
 if(action==='cancelPlan')return Boolean(Plans.cancel(s,o.planId||o.id,planAdapter));
 if(action==='ground')r=Ground?.issue(s,who,o.order||{type:o.kind,siteId:o.siteId,squadId:q?.id},groundHooks(s));
 if(action==='ballistaPost')r=Cross?.setPost(s,who,o.id);
 if(action==='ballistaShoot')r=Cross?.shoot(s,who,s.craft.find(c=>c.id===(o.id||o.targetId)),crossingHooks(s));
 if(action==='bombard')return (who==='blue'&&o.id===M.foundation.breach.id||who==='red'&&craftTarget(s,o.id))&&siegeShot(s,{kind:'catapult',building:o.id});
 if(action==='ride'){if(s.mode!=='battle')return false;r=Dispatch?.ride(s);}
 if(action==='championsReply')return global.RiverChampions?.reply(s,o,sayFor(s))??false;
 if(action==='captainReply')return global.RiverCaptain?.reply(s,M,o,{ride:Dispatch.ride})===true;
 if(action==='captainDeliver')return global.RiverCaptain?.deliver(s,o.nonce,{issue:(st,a)=>{
  const squad=st.squads.find(q=>q.id===a.squad&&q.team===who);
  if(!squad||!count(squad)||squad.travel||squad.rout||['CREW','CROSS'].includes(squad.orders[0]?.type))return false;
  const k=a.params.key;if(k&&k!==squad.node&&!route(st,squad.node,k,squad).length)return false;
  const ok=issueOrder(st,squad,make(a.type,a.params));
  if(ok)Plans.cancelSquad(st,squad.id,planAdapter,'replaced by captain’s orders');
  return ok;
 }})===true;
 if(action==='reply')r=Dispatch?.reply(s,o.choiceId||o.id,dispatchHooks(s));
 if(action==='academyNote')return Boolean(Dispatch?.predict(s,o.routeId));
 if(r?.reason&&!r.ok)say(s,r.reason);
 return r===true||Boolean(r?.ok);
}
function foundationView(s){
 if(!s.foundation)return {enabled:false};
 const who=player(s),status=Cross?.wallStatus?.(s,who);
 const visibleRivals=status?s.squads.filter(q=>q.team!==who&&!q.inBuilding).reduce((n,q)=>n+q.units.filter(u=>u.hp>0&&u.z===1&&!u.fall&&canObserve(s,who,u.x,u.y,{...u,z:1})).length,0):0;
 const wall=status?{capacity:status.capacity,occupied:Math.min(status.capacity,status.friendly+visibleRivals),partial:true}:null;
 return {enabled:true,wall,weather:Weather.status(s),plans:Plans.list(s,who),dispatch:Dispatch?.view(s),ground:Ground?.view(s,who,groundHooks(s)),
  nativeDispatches:(s.nativeDispatches||[]).filter(d=>!d.delivered),drillVariant:s.drillVariant,
  openings:M.foundation.openings.map(o=>({...o,open:s.gates[o.hpKey]<=0})),
  crossings:Cross?.view(s,who),ballista:Cross?.ballistaStatus(s,who),ballistaPosts:M.ballistaPosts.filter(o=>o.team===who),
  craft:s.craft.filter(c=>c.enabled&&who==='red'&&canObserve(s,who,c.x,c.y)).map(c=>({id:c.id,label:c.name,x:c.x,y:c.y,status:c.status})),
  breach:Foundation.target(M,s,M.foundation.breach.id),scoutId:'scout'};
}
global.StoneBattle={fresh,step,maneuver,combatStyle,ramCrew,ramCrewCheck,shieldPush,arrowSeconds,marketPost,reinforcePost,foundationAction,foundationView,canObserve,
 foundationVisible:(s,q,u=q)=>!s.foundation||q.team===player(s)||canObserve(s,player(s),u.x,u.y,{x:u.x,y:u.y,z:u.z,inBuilding:q.inBuilding}),execute,garrison,townLeave,siegeShot,issueOrder,attackMove,guard,retreat,removeOrder,editOrder,landing,pace,footprint,describe,moveParams,previewPlan,groundOrder,command,hold,halt,wait,turn,queue,formation,active,count,label,condition,course,route,N,say,layerPreview,applyLayer,commitReserve,atWill:standingOrder,willGoals:willLocations,defenseView,defenseOrder,initiativePost:Will.footprint,clash:Clash.meter,rally:(s,q)=>{if(s.mode!=='battle')return false;const ok=rallyCue(s,q);if(ok)say(s,q.name+' rallies.');return ok;}};
})(typeof window==='undefined'?globalThis:window);
