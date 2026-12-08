(function(global){
'use strict';
const M=global.StoneMap||require('./map-data.js');
const N=M.nodes,edges=M.edges,nodes=M.orderNodes;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), p=(key)=>({x:N[key][0],y:N[key][1],z:N[key][2]});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const count=q=>q.units.filter(u=>u.hp>0).length;
const CFG=global.StoneConfig||require('./config.js');
const F=global.StoneForm||require('./formations.js');
const R=global.StoneRival||require('./ai-formations.js');
const Clash=global.StoneClash||require('./clash.js');
const Attacks=global.StoneAttackModes||require('./attack-modes.js');
const L=global.StoneLayers||require('./layers.js');
const Will=global.StoneWill||require('./at-will.js');
const Defense=global.StoneDefense||require('./defense-rules.js');
const Wd=global.StoneWithdrawal||require('./cover-withdrawal.js');
const ArrowBalance=global.StoneArrowBalance||require('./arrow-balance.js');
const AttackAI=global.StoneAttackAI||require('./attack-ai.js');
const LastStand=global.StoneLastStand||require('./last-stand.js');
const Terrain=global.StoneTerrain||require('./terrain.js');
const Cloak=global.StoneConcealment||require('./concealment.js');
const knows=(s,t,q)=>Cloak.squadVisible(s,t,q);
const Town=global.StoneTown||require('./town.js'),X=M.castleX;
const HOLD_TIME=70;
const player=s=>s.playerTeam||'blue';
const COMMANDERS={blue:{id:'reserve',title:'Ridge Marshal'},red:{id:'chief',title:'Castellan'}};
const commandTitle=q=>COMMANDERS[q.team]?.id===(q.parent||q.id)&&q.units.some(u=>u.i===0&&u.hp>0)?COMMANDERS[q.team].title:null;
function armyStrength(s,team){
 const own=s.squads.filter(q=>q.team===team);
 const alive=own.reduce((n,q)=>n+count(q),0);
 const fighting=own.reduce((n,q)=>n+(!q.rout&&q.morale>=CFG.morale.breaks?count(q):0),0);
 return {alive,fighting,routing:alive-fighting,started:own.reduce((n,q)=>n+q.n,0)};
}
const mine=(s,q)=>q&&q.team===player(s);
const turnBy=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const turnTo=(a,b,most)=>a+clamp(turnBy(a,b),-most,most);
const inArc=(facing,from,to)=>Math.abs(turnBy(facing,Math.atan2(to.y-from.y,to.x-from.x)))<=CFG.facing.arc+1e-9;
const shut=(s,q,gate)=>s.gates[gate]>0&&!(gate==='inner'&&q.team==='red');
/** Moves a point on the ground out of any wall, by the shortest way. */
function outOfWalls(s,q,pt){
 for(const w of M.walls){
  if(pt.x<=w.x0||pt.x>=w.x1||pt.y<=w.y0||pt.y>=w.y1||w.gate&&!shut(s,q,w.gate)&&!Terrain.mountedBarrier(q,w.gate))continue;
  const left=pt.x-w.x0,right=w.x1-pt.x,up=pt.y-w.y0,down=w.y1-pt.y,least=Math.min(left,right,up,down);
  if(least===left)pt.x=w.x0;else if(least===right)pt.x=w.x1;else if(least===up)pt.y=w.y0;else pt.y=w.y1;
 }
 return Town.eject(pt);
}
function random(s){s.seed=(s.seed*1664525+1013904223)>>>0;return s.seed/4294967296;}
function say(s,msg){if(s.log[0]?.msg===msg)return;s.log.unshift({msg,time:s.time});s.log.length=Math.min(CFG.report.log,s.log.length);}
function status(s,id){return s.craft.find(c=>c.id===id);}
/** A battle at deployment. The same seed and the same orders on the same ticks give the same battle. */
function fresh(seed=345011,scenario='assault'){
 const s={mode:'deploy',scenario:scenario==='defense'?'defense':'assault',playerTeam:scenario==='defense'?'red':'blue',time:0,defenseDeadline:scenario==='defense'?HOLD_TIME:null,seed:seed>>>0,gates:{...M.gates},gatehouse:0,keep:0,won:false,craft:global.StoneCraft.newCraft(),
 squads:M.squads.map(([id,name,team,role,x,y,n,node])=>({id,name,team,role,x,y,n,node,z:N[node][2],formation:'line',morale:CFG.morale.start,ammo:role==='archers'?CFG.ranged.ammo:0,orders:[],engaging:null,coveredUntil:0,path:[],travel:null,contactAt:-9,looseAt:-9,pinnedAt:-9,touched:null,moving:false,face:team==='blue'?0:Math.PI,wanted:null,units:Array.from({length:n},(_,i)=>({i,x:x+((i%5)-2)*8,y:y+(Math.floor(i/5)-1)*8,z:N[node][2],hp:i===0?CFG.health.officer:CFG.health.soldier,cd:i*.04,angle:team==='blue'?0:Math.PI,disorder:0})),ai:'',actionUntil:0,acted:false})),nextAI:0,log:[],projectiles:[],fx:[],failed:false,shock:false,fallBack:false,terrainVersion:0};
 for(const c of s.craft)c.enabled=c.id==='ram'||c.id==='ladder'||c.id==='tower';
 // Defending Stonegate uses the same garrison roster in either view.
 {
  const source=s.squads.find(v=>v.id==='redgate'),[x,y,z]=N.inner;
  const ward={...source,id:'innerward',name:'Inner Ward',x,y,z,node:'inner',n:18,orders:[],path:[],units:Array.from({length:18},(_,i)=>({i,x,y,z,hp:i===0?CFG.health.officer:CFG.health.soldier,cd:i*.04,angle:Math.PI,disorder:0}))};
  s.squads.push(ward);F.set(s,ward,'guard');place(s,ward);
 }
 if(s.scenario==='defense'){
  const q=id=>s.squads.find(v=>v.id===id);
  const south=q('redsouth');south.y=474;south.face=Math.PI/2;south.wanted=Math.PI/2;
  // The garrison's support squad starts on the courtyard side, in practical range of either approach.
  const bow=q('redbow');bow.node='yard';bow.x=X(565);bow.y=369;place(s,bow);
  for(const [id,drill] of [['redsouth','guard'],['redgate','pike'],['chief','guard']]){F.set(s,q(id),drill);place(s,q(id));}
 }
 return s;
}
function route(s,from,to,q,ignoreClosed=false){
 if(!N[from]||!N[to]||from===to)return [];
 const open=new Set(Object.keys(N)),cost={[from]:0},via={};
 while(open.size){let best=null;for(const x of open)if(cost[x]!=null&&(!best||cost[x]<cost[best]))best=x;
 if(best===null)break;open.delete(best);if(best===to){const out=[];while(via[best]){out.unshift({key:best,kind:via[best][1]});best=via[best][0];}return out;}
 for(const [a,b,k] of edges){const t=a===best?b:b===best?a:null;if(!open.has(t)||!Terrain.edgeFits(q,best,t,k))continue;
 if(!ignoreClosed&&(k==='outer'||k==='inner')&&shut(s,q,k))continue;
 if(k==='ladder'||k==='tower'){if(q.team==='red'||q.role==='cavalry'||!(ignoreClosed?status(s,k).enabled:global.StoneCraft.routeReady(status(s,k))))continue;}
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
 if(Terrain.narrowGoal(q,key))return Terrain.WIDTH_REASON+(N[key][2]?' · wall routes are infantry-only':' · inner passage is infantry-only');
 for(const {kind} of route(s,q.node,key,q,true)){
  if((kind==='outer'||kind==='inner')&&shut(s,q,kind))return kind+' gate closed';
  if((kind==='ladder'||kind==='tower')&&!global.StoneCraft.routeReady(status(s,kind)))return engineWhy(status(s,kind));
 }
 return 'no way through';
}
function goto(s,q,key){if(q.travel)return;const sig=q.node+'-'+key+'-'+s.gates.outer+'-'+s.gates.inner+'-'+s.craft.map(c=>global.StoneCraft.routeReady(c)).join('');if(sig!==q.sig){q.sig=sig;q.path=route(s,q.node,key,q);q.why=q.path.length?null:why(s,q,key);}}
function move(q,x,y,dt,speed){
 const goal=q.z===1?{x,y}:Town.eject({x,y}),n=Town.next(q,goal);
 const d=Math.hypot(q.x-n.x,q.y-n.y),toGoal=Math.hypot(q.x-goal.x,q.y-goal.y);
 if(d>.01){const step=Math.min(d,dt*speed);q.x+=(n.x-q.x)/d*step;q.y+=(n.y-q.y)/d*step;}
 return toGoal<3;
}
function nearest(keys,x,y){return keys.reduce((a,b)=>Math.hypot(N[a][0]-x,N[a][1]-y)<Math.hypot(N[b][0]-x,N[b][1]-y)?a:b);}
function moveOrder(x,y){
 const R=M.clickRegions;
 const keys=M.clickNodes[x<R.westX?'west':x<R.wallX?'wall':x>R.keep.x&&y>R.keep.y[0]&&y<R.keep.y[1]?'keep':'court'];
 const key=nearest(keys,x,y);
 return {type:'move',key,x:key==='field'?clamp(x,...M.fieldMove.x):undefined,y:key==='field'?clamp(y,...M.fieldMove.y):undefined};
}
/* Orders are plain data: {type, params, trigger, status}. A squad's orders run first in, first out;
 * orders[0] is the current one. The player and the enemy commander both go through issueOrder.
 * Types: MOVE {key,x,y,facing}, ATTACK {target}, HOLD {facing}, HALT, WAIT {seconds},
 * CHANGE_FORMATION {name}, ATTACK_MOVE {key,x,y}, GUARD {friend} or {key,x,y}, RETREAT {key,x,y}, SECURE {target,key}, ASSAULT_GATE {target,key}, CROSS {engine,key},
 * CREW {target}, and FLEE {key} for a broken squad. */
const current=q=>q.orders[0]||null;
const pickedAttack=q=>Attacks.active(q,current(q));
function armAttack(s,q){
 const mode=pickedAttack(q);q.chargeRun=0;q.peelUntil=0;q.peelReady=0;
 if(mode?.formation)F.set(s,q,mode.formation);
}
function attackProfile(s,q,id){
 if(!mine(s,q)||s.mode==='ended'||!ready(s,q)||!Attacks.select(q,id))return false;
 if(current(q)?.type==='ATTACK')armAttack(s,q);
 return true;
}
const make=(type,params={})=>({type,params:Object.fromEntries(Object.entries(params).filter(([,v])=>v!==undefined)),trigger:null,status:'pending'});
const ready=(s,q)=>q&&!q.rout&&q.morale>=CFG.morale.breaks&&count(q)>0;
/** Forgets what the squad was doing, so the order at the head starts clean. */
function reset(q){q.sig=null;q.path=[];q.blocked=false;q.touched=null;q.engaging=null;if(q.will)q.will.post=null;}
/** Starts the order at the head. A formation change takes no time, so the one behind it follows at once. */
function activate(s,q){
 let o;
 while((o=current(q))){
  reset(q);o.status='active';
  LastStand.endOnOrder(q,o.type);
  if(q.garrison&&!['HOLD','WAIT','CHANGE_FORMATION','GARRISON'].includes(o.type))delete q.garrison;
  if(o.type==='RETREAT')q.coveredUntil=s.time+CFG.orders.retreatCover;
  if(o.type==='HOLD')o.base=o.params.facing??q.face;
  if(o.type==='ATTACK'&&q.attackProfile)armAttack(s,q);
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
 if(order.type==='HALT'){LastStand.endOnOrder(q,'HALT');Will.interrupt(q,order,append);q.orders=[];reset(q);return true;}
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
 if(x>=X(462)){({x,y}=Town.eject({x,y}));}
 const R=M.clickRegions;
 const keys=M.clickNodes[x<R.westX?'west':x<R.wallX?'wall':x>R.keep.x&&y>R.keep.y[0]&&y<R.keep.y[1]?'keep':'court'];
 const key=nearest(keys,x,y);
 const terrain=(keys===M.clickNodes.court&&x>=X(462)&&x<=X(825)&&y>=132&&y<=550)||
  (keys===M.clickNodes.keep&&x>=X(860)&&x<=X(974)&&y>=246&&y<=417);
 const atop=keys===M.clickNodes.wall&&x>=425&&x<=453&&y>=164&&y<=532;
 return {key,x:key==='field'?clamp(x,...M.fieldMove.x):terrain?x:atop?clamp(x,431,448):undefined,
  y:key==='field'?clamp(y,...M.fieldMove.y):terrain||atop?y:undefined,facing,pace};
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
  if(!e||!count(e)||!knows(s,q.team,e))return false;
  return issueOrder(s,q,make('ATTACK',{target}),true);
 }
 return issueOrder(s,q,make('MOVE',moveParams(x,y,face,pace)),true);
}
/** A click on the ground: placement during deployment, a march in battle. */
function place(s,q){let i=0;for(const u of q.units){if(u.hp<=0)continue;const loc=slot(s,q,i++);u.x=loc.x;u.y=loc.y;u.angle=slotFace(s,q,i-1);}}
function groundOrder(s,q,x,y,face,pace){
 if(!mine(s,q))return false;
 if(s.mode==='deploy'){
  if(q.team==='blue'){
   if(x>M.deploy.maxX)return false;q.x=clamp(x,...M.deploy.x);q.y=clamp(y,...M.deploy.y);q.node='field';q.z=0;
  }else{
   if(x<426||x>X(807)||y<158||y>539)return false;
   if(x<X(454)){
    if(q.role==='cavalry')return false;
    q.node=nearest(['nwall','mwall','swall'],x,y);q.x=440;q.y=clamp(y,166,529);q.z=1;
   }else{
    const key=nearest(['hold','yard','courtN','courtS','ig','nd','sd'],x,y);
    q.node=key;q.x=Math.max(X(466),x);q.y=y;q.z=0;Town.eject(q);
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
function guard(s,q,{friend,x,y,append,support=false}){
 if(!mine(s,q))return false;
 if(friend&&!s.squads.some(v=>v.id===friend&&v.team===q.team&&v!==q&&count(v)))return false;
 return issueOrder(s,q,make('GUARD',friend?{friend,...(support?{support:true}:{})}:moveParams(x,y)),append||s.mode==='deploy');
}
/** Breaks off and makes for the edge of the staging field. */
function retreat(s,q,{append}={}){
 if(!mine(s,q))return false;
 const goal=q.team==='red'?{key:q.z===1?(q.y<350?'nd':'sd'):'ig'}:
  {key:'field',x:M.deploy.maxX-CFG.orders.retreatDepth,y:clamp(q.y,...M.fieldMove.y)};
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
function garrison(s,q,id,append=false){
 const h=M.cover[id];
 if(!mine(s,q)||h?.kind!=='house'||q.role==='cavalry'||s.mode!=='battle')return false;
 return issueOrder(s,q,make('GARRISON',{site:id,key:h.key,x:h.x,y:h.y}),append);
}
/** How fast a squad marches. */
function pace(q){return CFG.move.speed[q.role]*F.get(q.formation).pace*(q.brokenFormation?.83:1);}
/** The ground a squad's ranks cover, for showing where it will stand. */
function footprint(q){
 return F.footprint(q,count(q));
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
 if(target&&count(target))return knows(s,q.team,target)&&issueOrder(s,q,make('ATTACK',{target:id}));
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
 if(!issueOrder(s,reserve,make('GUARD',{friend:to.id,support:true})))return false;
 plan.released=true;reserve.layerTag='committed';
 say(s,reserve.name+' released to support '+to.name+'.');
 return true;
}
function formation(s,q,name,append){return issueOrder(s,q,make('CHANGE_FORMATION',{name}),append);}
function active(s,q){if(!q||s.mode!=='battle'||s.time<q.actionUntil||!count(q))return false;
 if(q.role==='archers'){if(q.ammo<CFG.ability.volley.minAmmo){say(s,'Not enough arrows for a volley.');return false;}q.volleyUntil=s.time+CFG.ability.volley.lasts;q.actionUntil=s.time+CFG.ability.volley.again;}
 else if(q.role==='cavalry'){q.chargeUntil=s.time+CFG.ability.charge.lasts;q.actionUntil=s.time+CFG.ability.charge.again;}
 else{if(q.formation!=='pike'&&q.formation!=='square'&&q.formation!=='testudo')F.set(s,q,'guard');q.braceUntil=s.time+CFG.ability.brace.lasts;q.actionUntil=s.time+CFG.ability.brace.again;}
 return true;
}
function execute(s){if(s.mode!=='deploy')return false;if(s.scenario!=='defense'&&!s.craft.some(c=>c.enabled))return false;s.mode='battle';for(const q of s.squads){
 if(!q.orders.length&&(q.id==='innerward'||s.scenario==='defense'&&q.team==='red'&&['rednorth','redsouth','redgate'].includes(q.id)))q.orders=[make('HOLD',{facing:q.face})];
 activate(s,q);
 }say(s,s.scenario==='defense'?'Scouts report an approaching army. Read the approaches and place your reserves.':'Assault begun. Select infantry, then click a siege engine.');return true;}
function inside(q){return q.z===0&&q.x>M.courtyard.x[0]&&q.x<M.courtyard.x[1];}
const BPressure=(s,q)=>Clash.meter(s,q)?.pressure||0;
const withdrawalAPI={
 count,say,send:(s,q,o)=>issueOrder(s,q,o),
 point:(s,q,pt)=>pt&&Number.isFinite(pt.x)&&Number.isFinite(pt.y)&&pt.x>=X(480)&&pt.x<=X(810)&&pt.y>=151&&pt.y<=532?moveParams(pt.x,pt.y):null,
 route:(s,q,key)=>!!N[key]&&(q.node===key||route(s,q.node,key,q).length>0)
};
function withdrawalOptions(s,site){
 const watch=Defense.SITES[site];
 const bad=reason=>({lead:null,candidates:[],rally:null,reason});
 if(!watch||site==='keep')return bad('The keep is the last line; choose a wall or gatehouse.');
 const holder=Defense.view(s,defensiveAPI).sites.find(v=>v.id===site)?.holder;
 const q=s.squads.find(a=>a.id===holder);
 if(!ready(s,q)||q.travel||Wd.participating(s,q.id))return bad('No free squad at this post can withdraw.');
 const [x,y]=N[watch.fallback],rally={x,y};
 const candidates=s.squads.filter(v=>v.team===q.team&&v!==q&&ready(s,v)&&!v.travel&&!Wd.participating(s,v.id)&&
  !['CREW','CROSS','RETREAT'].includes(current(v)?.type)&&!(v.defenseAssignment?.until>s.time)&&
  (v.role==='archers'?v.ammo>0&&dist(v,q)<(v.z===1?232:206)&&canReach(s,v,q,true):dist(v,q)<112&&v.z===q.z)&&
  withdrawalAPI.route(s,v,moveParams(x,y).key))
  .sort((a,b)=>Number(b.role==='archers')-Number(a.role==='archers')||dist(a,q)-dist(b,q)||a.id.localeCompare(b.id))
  .map(v=>({id:v.id,name:v.name}));
 return {lead:q.id,candidates,rally,reason:candidates.length?'':'Move a fresh squad into covering range first.'};
}
function startCoveredWithdrawal(s,o){
 if(s.playerTeam!=='red')return false;
 const lead=s.squads.find(a=>a.id===o.lead&&a.team===s.playerTeam);
 const site=Object.keys(Defense.SITES).find(id=>id!=='keep'&&withdrawalOptions(s,id).lead===lead?.id);
 const plan=site&&withdrawalOptions(s,site);
 if(!plan||!plan.candidates.some(v=>v.id===o.cover))return false;
 return Wd.start(s,{lead:o.lead,cover:o.cover,rally:o.rally,site,team:'red'},withdrawalAPI);
}
function coverForRival(s,lead,site,rally,allow){
 const plan=withdrawalOptions(s,site);
 if(plan.lead!==lead.id)return false;
 const cover=plan.candidates.find(v=>allow(s.squads.find(q=>q.id===v.id)));
 return !!cover&&Wd.start(s,{lead:lead.id,cover:cover.id,rally,site,team:'red'},withdrawalAPI);
}
const defensiveAPI={
 count,clash:Clash.meter,say,formation,cover:coverForRival,
 activeWithdrawal:(s,q)=>!!Wd.participating(s,q.id),
 visible:(s,q,e)=>knows(s,q.team,e)&&dist(q,e)<196&&canReach(s,q,e,q.role==='archers'||q.z===1),
 ready:(s,q)=>ready(s,q)&&!q.travel,
 send:(s,q,o)=>issueOrder(s,q,o)
};
const attackAPI={count,say,active,visible:(s,q,e)=>knows(s,q.team,e)&&dist(q,e)<190&&canReach(s,q,e,q.role==='archers'),
 command:(s,q,id)=>command(s,q,id,true),send:(s,q,o)=>issueOrder(s,q,o),formation};
function defenseView(s){
 const d=Defense.view(s,defensiveAPI);
 return {...d,attackPhase:s.scenario==='defense'?(s.attackAI?.label||'Approaching'):null,clock:s.scenario==='defense'?Math.max(0,HOLD_TIME-s.time):null};
}
function defenseOrder(s,o){
 if(s.playerTeam!=='red')return false;
 return Defense.order(s,o,defensiveAPI,{automated:false});
}
function commanderFell(s,q,u){
 const leader=COMMANDERS[q.team];
 if(u.i!==0||!leader||leader.id!==(q.parent||q.id))return;
 const key=q.team==='red'?'shock':'blueShock';
 if(s[key])return;
 s[key]=true;
 for(const d of s.squads)if(d.team===q.team)d.morale=Math.max(0,d.morale-CFG.morale.commanderFallen);
 say(s,leader.title+' fallen. '+(q.team==='red'?'Red':'Blue')+' loses army morale.');
}
function decide(s){
 if(s.time<s.nextAI)return;s.nextAI=s.time+CFG.ai.thinks;
 const blues=s.squads.filter(q=>q.team==='blue'&&count(q)&&q.morale>=CFG.morale.breaks&&knows(s,'red',q));
 const boss=s.squads.find(q=>q.id==='chief');
 const near=(x,y,r,z)=>blues.filter(q=>(z==null||q.z===z)&&Math.hypot(q.x-x,q.y-y)<r).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
 const north=status(s,'ladder'),south=status(s,'tower'),ram=status(s,'ram');
 const W=M.watch,northThreat=near(...W.north.wall)||near(...W.north.foot),southThreat=near(...W.south.wall)||near(...W.south.foot);
 const hold=near(...W.gate),deep=blues.find(q=>inside(q)&&q.x>M.courtyard.deepX);
 if(!s.fallBack&&(s.gatehouse>=1&&(deep||blues.filter(inside).length>=2)||s.gates.inner<=0)){s.fallBack=true;say(s,'The defenders fall back toward the keep.');}
 // The rival uses the same layer orders, only after observing an attacker already in the courtyard.
 const redGate=s.squads.find(q=>q.id==='redgate'),redBows=s.squads.find(q=>q.id==='redbow');
 const visibleCourt=blues.filter(q=>inside(q)&&q.x>X(465)&&[redGate,redBows,boss].some(d=>ready(s,d)&&d.z===q.z&&dist(d,q)<128&&canReach(s,d,q,true)));
 const wallThreat=northThreat?.z===1||southThreat?.z===1;
 let line=s.layerPlans?.red;
 if(!line&&!s.fallBack&&!s.shock&&!wallThreat&&s.gates.outer<=0&&visibleCourt.length&&[redGate,redBows,boss].every(q=>ready(s,q)&&q.z===0)){
  applyLayer(s,{'front-left':redGate.id,support:redBows.id,reserve:boss.id},{x:X(606),y:365,face:Math.PI},'red');
  line=s.layerPlans?.red;
 }
 if(line&&!line.ended){
  if(s.fallBack||s.shock||wallThreat||!ready(s,redGate)){line.ended=true;}
  else if(visibleCourt.length>=2||BPressure(s,redGate)>.5)commitReserve(s,line.reserve,redGate.id,'red');
 }
 for(const q of s.squads.filter(q=>q.team==='red'&&q.morale>=CFG.morale.breaks&&count(q))){
 if(q.id==='innerward'||q.defenseAssignment?.until>s.time||Wd.participating(s,q.id))continue;
 if(line&&!line.ended&&line.placements.some(p=>p.id===q.id)){
  const threatened=visibleCourt.filter(v=>dist(q,v)<128).sort((a,b)=>dist(q,a)-dist(q,b))[0];
  const front=q.layerTag?.startsWith('front');
  const drill=R.select(s,q,{key:q.node,ai:'Hold courtyard line',seen:threatened,distance:threatened?dist(q,threatened):Infinity,postDistance:0});
  if(drill&&drill!==q.formation&&F.eligible(q,drill))formation(s,q,drill,false);
  if(q.brokenFormation&&q.morale>=CFG.morale.breaks)Clash.rally(s,q);
  q.ai=q.layerTag==='reserve'?'Hold courtyard reserve':q.layerTag==='committed'?'Reinforce courtyard front':front?'Hold courtyard front':'Support courtyard front';
  continue;
 }
 let key=q.node,t=null,ai='';
 if(s.fallBack&&!s.shock){
  key='keep';t=near(...W.keep);ai='Fall back to keep';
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
 if(q.id==='chief'&&!s.fallBack&&!s.shock){
  const realThreat=key==='hold'&&s.gates.outer<=0||key==='nwall'&&northThreat?.z===1||key==='swall'&&southThreat?.z===1;
  if(q.defendChoice&&q.defendChoice.key!==key&&s.time<q.defendChoice.until&&!realThreat)continue;
  if(!q.defendChoice||q.defendChoice.key!==key)q.defendChoice={key,until:s.time+(key==='yard'?1.6:6.3)};
 }
 const seen=blues.filter(b=>b.z===q.z&&dist(q,b)<CFG.ai.notice).sort((a,b)=>dist(q,a)-dist(q,b))[0];
 const clear=seen&&canReach(s,q,seen,true)?seen:null;
 const pos=N[key], postDistance=pos?Math.hypot(q.x-pos[0],q.y-pos[1]):0;
 const drill=R.select(s,q,{key,ai,seen:clear,distance:clear?dist(q,clear):Infinity,postDistance});
 if(drill&&drill!==q.formation&&F.eligible(q,drill)){
  formation(s,q,drill,false);
  if(q.id==='chief'&&knows(s,'blue',q))say(s,q.name+' forms '+F.get(drill).name+'.');
 }
 if(q.brokenFormation&&q.morale>=CFG.morale.breaks)Clash.rally(s,q);
 const next=t&&t.z===q.z&&dist(q,t)<CFG.ai.engage?make('ATTACK',{target:t.id}):make('MOVE',{key,facing:seen?Math.atan2(seen.y-q.y,seen.x-q.x):undefined});
 const now=current(q);
 // A pinned front follows through unless contact is lost or the shared defense playbook orders relief.
 if(now?.type==='ATTACK'&&s.time-q.pinnedAt<CFG.facing.pinned&&
   blues.some(b=>b.id===now.params.target&&b.z===q.z&&dist(q,b)<66)&&
   (next.type!=='ATTACK'||next.params.target!==now.params.target))continue;
 // The same intention is refreshed, not given again.
 if(now&&now.type===next.type&&now.params.target===next.params.target&&now.params.key===next.params.key)now.params=next.params;
 else issueOrder(s,q,next);
 if(ai&&q.id==='chief'&&knows(s,'blue',q)&&q.ai!==ai&&ai!=='Hold reserve'&&ai!=='Fall back to keep')say(s,'Castellan: '+ai+'.');q.ai=ai;
 }
}
/** The nearest enemy squad within reach of a point, on the same level and not behind a wall. */
function nearbyFoe(s,q,at,radius){
 let best=null,near=radius;
 for(const e of s.squads){
  if(e.team===q.team||e.z!==q.z||e.morale<CFG.morale.breaks||!count(e)||Terrain.narrowGoal(q,e.node)||!knows(s,q.team,e))continue;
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
function desired(s,q){
 if(q.morale<CFG.morale.breaks&&!q.rout){
  q.rout=true;say(s,q.name+' breaks!'+(q.orders.length?' Its orders are dropped.':''));
  q.orders=[make('FLEE',{key:M.flee[q.team].key})];activate(s,q);
 }
 const o=current(q);if(!o)return null;
 const g=o.params;
 if(o.type==='GARRISON'){
  const h=M.cover[g.site];if(!h||q.garrison===h.id)return null;
  if(q.z===0&&dist(q,h)<5){
   if(s.squads.some(e=>e!==q&&e.garrison===h.id&&count(e))){
    q.blocked=true;q.why=h.name+' occupied';return null;
   }
   q.garrison=h.id;q.blocked=false;o.status='done';return null;
  }
  return {key:h.key,x:h.x,y:h.y};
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
  const anchor=friend||spot(g),away=dist(q,anchor);
  const e=nearbyFoe(s,q,anchor,CFG.orders.guardChase);
  if(e&&away<=CFG.orders.guardChase)return chase(q,e);
  q.engaging=null;
  const spacing=g.support?28:CFG.orders.guardStay;
  if(away<=spacing&&(!friend||friend.z===q.z))return null;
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
  if(e&&count(e)&&!knows(s,q.team,e)){
   const last=Cloak.known(s,q.team,e.id);
   if(last&&q.z===0){
    const key=moveParams(last.x,last.y).key;
    return {key,x:last.x,y:last.y};
   }
   return null;
  }
  if(!e||!count(e)){
   if(mine(s,q))say(s,q.name+': '+(e?e.name:'the target')+' is destroyed.');
   q.orders.shift();reset(q);activate(s,q);return null;
  }
  const mode=pickedAttack(q);
  if(mode?.hold)return null;
  if(mode&&q.role==='archers'&&q.ammo>0&&canReach(s,q,e,true)){
   if(q.z!==e.z&&dist(q,e)<=mode.reach)return {key:q.node,foe:e,fireOnly:true};
   if(q.z===e.z&&room(q.x,q.y,q.z)===room(e.x,e.y,e.z))return {key:q.node,x:e.x,y:e.y,foe:e};
  }
  if(q.node===e.node&&q.z===e.z)return {key:e.node,x:e.x,y:e.y,foe:e};
  if(q.z===e.z&&q.z===0&&q.x<M.openFieldX&&e.x<M.openFieldX)return {key:q.node,x:e.x,y:e.y,foe:e};
  return {key:e.node,foe:e};
 }
 if(o.type==='FLEE')return {key:g.key,x:M.flee[q.team].x,y:M.flee[q.team].y};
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
 q.units.filter(u=>u.hp>0).forEach((u,i)=>{
  if(u.z===to.z){across.push(u);return;}
  behind.push(u);
  if(ladder&&t.elapsed>i*CFG.climb.ladder.gap)hit(s,q,u,CFG.climb.fallDamage);   // thrown from the rungs
 });
 const settle=(squad,end,node)=>Object.assign(squad,{travel:null,node,x:end.x,y:end.y,z:end.z,crossed:0,sig:null,path:[]});
 const lost=ladder?'The ladders are lost. ':'The siege tower is lost. ';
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
function directPoint(q,d){
 if(d.x==null||d.y==null||d.foe||!N[d.key]||N[d.key][2]!==q.z)return false;
 // Use the exact cursor position only on safe, continuous ground. A wall or gate still uses its route.
 const field=(x,y)=>x>=M.fieldMove.x[0]&&x<=M.fieldMove.x[1]&&y>=M.fieldMove.y[0]&&y<=M.fieldMove.y[1];
 const court=(x,y)=>x>=X(462)&&x<=X(825)&&y>=132&&y<=550;
 const keep=(x,y)=>x>=X(860)&&x<=X(974)&&y>=246&&y<=417;
 const wall=(x,y)=>x>=425&&x<=453&&y>=164&&y<=532;
 return (q.z===1?[wall]:[field,court,keep]).some(room=>room(q.x,q.y)&&room(d.x,d.y));
}
function locomote(s,q,dt){
 advance(s,q,dt);
 const d=desired(s,q), mode=pickedAttack(q), most=current(q)?.params.pace??Infinity, speed=Math.min(pace(q)*(mode?.pace??1),most)*(q.rout?CFG.move.rout:1);
 const drill=F.get(q.formation);
 if(q.travel){
  const t=q.travel,ticks=t.seconds,up=p(t.to);
  if((t.kind==='ladder'||t.kind==='tower')&&!global.StoneCraft.routeReady(status(s,t.kind))){cutCrossing(s,q);return;}
  t.elapsed+=dt;q.crossed=q.units.filter(u=>u.hp>0&&u.z===up.z).length;
  if(t.elapsed>=ticks){q.node=t.to;q.x=up.x;q.y=up.y;q.z=up.z;q.travel=null;q.sig=null;q.crossed=0;q.units.forEach(u=>{u.z=q.z;});}
  return;
 }
 if(!d||!N[d.key])return;
 if(d.fireOnly){q.blocked=false;return;}
 if(q.node!==d.key&&directPoint(q,d)){
  q.blocked=false;q.why=null;q.path=[];q.sig=null;
  if(move(q,d.x,d.y,dt,speed))q.node=d.key;
  return;
 }
 if(q.node!==d.key){
  goto(s,q,d.key);
  const hop=d.forced?{key:d.key,kind:d.forced}:q.path[0];if(!hop){q.blocked=true;return;}q.blocked=false;
  const dest=p(hop.key),from=p(q.node);
  if(dest.z!==q.z){
   if(!move(q,from.x,from.y,dt,speed))return;
   const n=count(q);
   q.travel={from:q.node,to:hop.key,kind:hop.kind,elapsed:0,seconds:(CFG.climb[hop.kind]||CFG.climb.stair).base+n*(CFG.climb[hop.kind]||CFG.climb.stair).gap};
   return;
  }
  const narrow=hop.kind==='outer'||hop.kind==='inner'||M.gatePassage.nodes.includes(q.node)&&q.x>M.gatePassage.queueX;
  if(move(q,dest.x,dest.y,dt,speed*(narrow?drill.narrow:1))){q.node=hop.key;q.path.shift();q.sig=null;}return;
 }
 q.blocked=false;
 if(d.x!=null){
 const gap=d.foe?dist(q,d.foe):Infinity;
 const keepBack=d.foe&&(mode?.stand??(q.role==='archers'?(q.z===1?CFG.ranged.wallStandOff:CFG.ranged.standOff):CFG.objectives.meleeStandOff));
 const retreat=mode?.retreat&&d.foe&&gap<mode.retreat&&gap>1&&(q.role==='archers'||s.time<(q.peelUntil||0));
 if(retreat){
  const back={key:q.node,x:q.x+(q.x-d.foe.x)/gap*6,y:q.y+(q.y-d.foe.y)/gap*6};
  if(directPoint(q,back))move(q,back.x,back.y,dt,speed*.77);
 }else if(!d.foe||gap>keepBack)move(q,d.x,d.y,dt,speed);
 }
 if(current(q)?.type==='ASSAULT_GATE'&&q.node===M.innerGateNode&&s.gates.inner>0&&s.gatehouse<1){
 if(q.role!=='archers'&&q.role!=='cavalry')s.gates.inner=Math.max(0,s.gates.inner-count(q)*CFG.objectives.gateDamage*dt);
 }
}
function room(x,y,z){const R=M.rooms;if(z===1)return 'wall';if(x<R.fieldX)return 'field';if(x>R.keep.x&&y>R.keep.y[0]&&y<R.keep.y[1])return 'keep';return 'court';}
const through=(door,a,b)=>Math.abs(a.y-door.y)<door.half&&Math.abs(b.y-door.y)<door.half;
function canReach(s,a,b,arrow){const ar=room(a.x,a.y,a.z),br=room(b.x,b.y,b.z);
 if(a.z===0&&b.z===0&&!Town.clear(a,b))return false;
 if(ar===br)return true;
 if(ar==='wall'||br==='wall')return arrow&&(ar==='field'||br==='field'||ar==='court'||br==='court');
 if(ar==='keep'||br==='keep')return s.gates.inner<=0&&through(M.doors.inner,a,b);
 return s.gates.outer<=0&&through(M.doors.outer,a,b);
}
/** Where soldier i of a squad stands when it is not climbing. */
function slot(s,q,i){
 const d=F.get(q.formation),rows=F.files(q);
 const deep=d.deep||7,wide=d.wide||7,W=M.wallWalk,G=M.gatePassage;
 if(q.garrison){
  const h=M.cover[q.garrison],files=6;
  return {x:h.x+(i%files-2.5)*6.2,y:h.y+(Math.floor(i/files)-1)*5.1};
 }
 if(i<4&&current(q)?.type==='CREW'){
  const c=status(s,current(q).params.target);
  if(c?.crew===q.id&&['moving','deploying','ramming'].includes(c.status)&&dist(q,c)<28&&['ram','tower'].includes(c.id))
   return {x:c.x-9+(i%2)*5.5,y:c.y+(i<2?-4:4)};
 }
 if(q.z===1){
  // The wall walk runs north and south and takes a few abreast.
  const files=Math.min(rows,W.files),ranks=Math.ceil(count(q)/files);
  return {x:clamp(q.x+(i%files-(files-1)/2)*6,...W.x),y:clamp(q.y+(Math.floor(i/files)-(ranks-1)/2)*6,...W.y)};
 }
 if(G.nodes.includes(q.node)&&q.x>G.queueX){
  // In the gate passage: files across the opening, the rest queue behind.
  const files=Math.min(rows,G.files),ahead=Math.cos(q.face)<0?-1:1;
  return outOfWalls(s,q,{x:q.x+ahead*(1-Math.floor(i/files))*deep,y:clamp(q.y+(i%files-(files-1)/2)*wide,...G.y)});
 }
 const {forward,side}=F.local(q,i,count(q)),cos=Math.cos(q.face),sin=Math.sin(q.face);
 return outOfWalls(s,q,{x:q.x+forward*cos-side*sin,y:q.y+forward*sin+side*cos});
}
function slotFace(s,q,i){
 if(q.formation!=='square'||q.z!==0||M.gatePassage.nodes.includes(q.node)&&q.x>M.gatePassage.queueX)return q.face;
 return q.face+(F.local(q,i,count(q)).face||0);
}
/** A soldier on the far side of a wall from where they are going makes for the opening first. */
function through_(u,to){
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
function march(s,q,u,i,enemies,dt,friends){
 let x=q.x,y=q.y,z=q.z;
 let advance=false;
 const disordered=s.time<u.disorder;
 const mode=pickedAttack(q);
 const settled=F.settled(s,q)&&!q.brokenFormation;
 const locked=settled&&!q.moving&&['guard','pike','square','testudo'].includes(q.formation);
 const ownFace=slotFace(s,q,i);
 if(q.travel){const t=q.travel,a=p(t.from),b=p(t.to),{gap,climb}=CFG.climb[t.kind]||CFG.climb.stair;
   const ratio=clamp((t.elapsed-i*gap)/climb,0,1);x=a.x+(b.x-a.x)*ratio;y=a.y+(b.y-a.y)*ratio;z=ratio>.63?b.z:a.z;
   if(ratio===0){x-=u.i%3*5;y+=(Math.floor(i/3)%5-2)*5;}else if(ratio===1){x+=(i%3-1)*6;y+=(Math.floor(i/3)%7-3)*6;}
 }else{
   // A disordered soldier has lost their place and stays where they are.
   ({x,y}=disordered?u:slot(s,q,i));
   let close=null,m=CFG.melee.notice;
   if(q.role!=='archers'&&!q.garrison&&!q.rout&&current(q)?.type!=='CREW'&&current(q)?.type!=='HOLD'&&!locked&&!(s.time<(q.peelUntil||0))){
    for(const e of enemies){const d=dist(u,e.u);if(d<m&&e.u.z===z&&Cloak.troopVisible(s,q.team,e.q,e.u)&&canReach(s,u,e.u,false)){m=d;close=e.u;}}
    if(close&&m>CFG.melee.stop){
     const d=Math.hypot(u.x-close.x,u.y-close.y),tx=close.x+(u.x-close.x)/d*CFG.melee.hold,ty=close.y+(u.y-close.y)/d*CFG.melee.hold;
     const drift=Math.hypot(tx-x,ty-y);
     // Individual soldiers approach a foe, but an intact front doesn't dissolve into pursuit.
     const limit=q.brokenFormation?43:q.formation==='loose'?31:q.formation==='wedge'?27:22;
     const part=drift>limit?limit/drift:1;
     x+=(tx-x)*part;y+=(ty-y)*part;advance=true;
    }
   }
 }
 const goal=q.travel||z!==0?{x,y}:through_(u,{x,y});
 const aim=q.travel||z!==0?goal:Town.next(u,goal);
 const dx=aim.x-u.x,dy=aim.y-u.y,d=Math.hypot(dx,dy),step=Math.min(d,dt*(advance&&!q.travel?CFG.move.closing:CFG.move.soldier));
 if(d>.08){u.x+=dx/d*step;u.y+=dy/d*step;}u.z=z;
 if(z===0&&!q.travel)outOfWalls(s,q,u);
 if(q.lastStand?.step)LastStand.move(s,q,u,dt,(s,q,u,pt)=>{
  const W=M.wallWalk;
  if(u.z===1)return pt.x>=W.x[0]&&pt.x<=W.x[1]&&pt.y>=W.y[0]&&pt.y<=W.y[1];
  if(pt.x<M.fieldMove.x[0]||pt.x>X(1008)||pt.y<45||pt.y>609||room(u.x,u.y,u.z)!==room(pt.x,pt.y,u.z))return false;
  const safe=outOfWalls(s,q,{...pt});return safe.x===pt.x&&safe.y===pt.y;
 });
 // Face the nearest foe within reach, else the way being walked, else the squad's front.
 let threat=null,reach=CFG.melee.reach+3;
 for(const e of enemies){if(e.u.hp<=0||e.u.z!==u.z||!Cloak.troopVisible(s,q.team,e.q,e.u))continue;const r=dist(u,e.u);if(r<reach&&canReach(s,u,e.u,false)){reach=r;threat=e.u;}}
 if(!q.travel&&!advance&&d-step>CFG.report.looseDistance)q.loose++;
 const face=angle=>{u.angle=turnTo(u.angle,angle,CFG.facing.soldierTurn*dt);};
 const toward=v=>Math.atan2(v.y-u.y,v.x-u.x);
 const rest=()=>face(locked?ownFace:threat?toward(threat):d>3?Math.atan2(dy,dx):ownFace);
 u.cd-=dt;if(u.cd>0||q.rout||q.travel&&u.z!==p(q.travel.to).z||current(q)?.type==='CREW'){rest();return;}
 const bow=q.role==='archers'&&q.ammo>0;
 if(bow&&s.time<(q.volleyUntil||0))u.cd=CFG.ranged.volleyDelay;
 const factor=q.role==='archers'&&!bow?null:mode;
 let range=factor?.reach??(bow?(u.z===1?CFG.ranged.wallRange:CFG.ranged.range):CFG.melee.reach+(locked&&q.formation==='pike'?4.5:0));
 if(bow&&current(q)?.type==='ATTACK'&&!factor)range+=CFG.ranged.ordered;
 // The nearest foe in front, or failing that the nearest at all, to turn toward.
 let target=null,best=range,behind=null,nearer=range,priority=-1;
 const picked=factor?current(q)?.params.target:bow&&q.will?.acting?q.will.target:null;
 for(const e of enemies){if(e.u.hp<=0||!Cloak.troopVisible(s,q.team,e.q,e.u)||!canReach(s,u,e.u,bow))continue;const r=dist(u,e.u);if(r>range)continue;
 if(!bow&&e.u.z!==u.z)continue;
 if(inArc(u.angle,u,e.u)){
  const wanted=!bow&&q.lastStand&&LastStand.counterReady(s,q,e.q,e.u)?2:picked===e.q.id?1:0;
  if(wanted>priority||wanted===priority&&r<=best){target=e;best=r;priority=wanted;}
 }else if(r<=nearer){behind=e;nearer=r;}}
 if(!target){if(behind&&!locked)face(toward(behind.u));else rest();return;}
 const v=target.u,opp=target.q;
 face(locked?ownFace:toward(v));
 if(bow&&Terrain.screened(u,v,friends,q.team)){
  // No arrow or ammo spent. Check again after the friendly lane has had time to move.
  q.screenAt=s.time;u.cd=.23;return;
 }
 // A blow from outside the victim's front finds no shield and breaks their place in the ranks.
 Cloak.reveal(s,u);
 const covered=inArc(v.angle,v,u)&&!(s.time<v.disorder);
 if(!bow){if(inArc(q.face,u,v))q.pinnedAt=s.time;if(inArc(opp.face,v,u))opp.pinnedAt=s.time;}
 const defended=pickedAttack(opp)?.protection??1;
 const protection=covered||defended>1?defended:1;
 const shield=factor=>opp.brokenFormation?1:F.shield(s,opp,covered,bow,factor);
 q.contactAt=s.time;if(!bow){opp.contactAt=s.time;if(current(opp)?.type==='ATTACK'&&current(opp).params.target===q.id)opp.touched=q.id;}
 if(current(q)?.type==='ATTACK'&&current(q).params.target===opp.id)q.touched=opp.id;
 if(bow){
  q.ammo--;const [least,more]=s.time<(q.volleyUntil||0)?CFG.ranged.volley:CFG.ranged.cooldown;u.cd=(least+random(s)*more)*(factor?.cooldown??1);
  s.projectiles.push({x:u.x,y:u.y,z:u.z,tx:v.x,ty:v.y,tz:v.z,time:0,life:Math.min(.56,.18+best*.0015),v,opp,flank:!inArc(v.angle,v,u),amount:(CFG.ranged.damage[0]+random(s)*CFG.ranged.damage[1])*shield(CFG.ranged.guard)*(factor?.damage??1)*protection*(v.z===1&&u.z===0?CFG.ranged.uphill:1)*ArrowBalance.scale(s,q,u,opp,v)*Terrain.openSwordDamage(opp,v,covered)});
 } else {
  u.cd=(CFG.melee.cooldown[0]+random(s)*CFG.melee.cooldown[1])*(factor?.cooldown??1);
  const front=inArc(opp.face,v,u);
  const braced=q.role==='cavalry'&&!opp.brokenFormation&&F.brace(s,opp,front);
  const rushing=q.role==='cavalry'&&(factor?.charge||s.time<(q.chargeUntil||0));
  const impact=rushing&&(q.chargeRun||0)>24&&(factor?.charge||q.formation==='wedge')&&q.z===0&&q.x<M.openFieldX;
  if(factor?.id==='harass'&&s.time>=(q.peelReady||0)){q.peelUntil=s.time+1.7;q.peelReady=s.time+4.7;}
  if(!inArc(v.angle,v,u)||impact&&!braced)v.disorder=s.time+CFG.facing.disorder;
  const formationAttack=q.formation==='loose'?.81:q.formation==='testudo'?.69:1;
  const flank=front||s.time<opp.coveredUntil||opp.formation==='square'&&!opp.brokenFormation&&F.brace(s,opp,front)?1:CFG.melee.sideBonus;
  // Fronts last long enough to reinforce. A well-timed wedge retains a sharper impact.
  const damage=flank*(CFG.melee.damage[0]+random(s)*CFG.melee.damage[1])*(impact?1:.78)*shield(CFG.melee.guard)*formationAttack*
    (braced?.73:impact?(q.formation==='wedge'?1.72:1.44):rushing&&!factor?.charge&&q.formation!=='wedge'?1.18:1)*(q.brokenFormation?.79:1)*(factor?.damage??1)*protection;
  // Intact fronts at fortified positions exert pressure before inflicting a flood of casualties.
  const contested=contestedPost(s,q,opp)&&!opp.brokenFormation;
  const protectedWithdrawal=(opp.defenseAssignment?.timely||!!Wd.participating(s,opp.id))&&current(opp)?.type==='RETREAT'&&s.time<opp.coveredUntil+1.7;
  const cadence=Clash.impactScale(s,q,opp,front);
  const dealt=damage*cadence*Terrain.sideDamage(opp,front)*(contested?(front?.47:.64):1)*(protectedWithdrawal?.60:1);
  const answer=q.lastStand?LastStand.outgoing(s,q,u,opp,v,dealt):dealt;
  const resolved=LastStand.veteran(opp,v)?LastStand.incoming(s,opp,v,u,q,answer,canReach,CFG.melee.reach):answer;
  hit(s,opp,v,resolved);
  Clash.record(s,q,opp,damage*cadence*(factor?.shock??1),front);
 }
}
function hit(s,q,u,a){
 if(u.hp<=0)return;u.hp=Math.max(0,u.hp-a);if(u.hp<=0){q.morale=Math.max(0,q.morale-(u.i===0?CFG.morale.officerLost:CFG.morale.soldierLost));if(u.i===0){say(s,q.name+' loses its officer.');commanderFell(s,q,u);}}
}
function effects(s,dt){
 for(const a of s.projectiles){a.time+=dt;if(a.time>=a.life&&a.v){if(a.flank)a.v.disorder=s.time+CFG.facing.disorder;hit(s,a.opp,a.v,a.amount);}}
 s.projectiles=s.projectiles.filter(a=>a.time<a.life);
}
/** Wheels a squad toward where it is marching, whom it is attacking, or the facing it was given.
 * A squad engaged to its front cannot wheel. */
function wheel(s,q,dx,dy,dt){
 const o=current(q);let wanted=null;
 if(q.will?.acting&&q.will.face!=null)wanted=q.will.face;
 else if(Math.hypot(dx,dy)>.05)wanted=Math.atan2(dy,dx);
 else if(o?.type==='ATTACK'){const e=s.squads.find(v=>v.id===o.params.target);if(e&&count(e)&&knows(s,q.team,e)&&dist(q,e)>1)wanted=Math.atan2(e.y-q.y,e.x-q.x);}
 else if(o?.type==='HOLD'){
  // Toward a threat at or just past the front, else back to the facing it was told to keep.
  const e=nearbyFoe(s,q,q,CFG.orders.holdNotice),to=e&&dist(q,e)>1?Math.atan2(e.y-q.y,e.x-q.x):null;
  wanted=to!=null&&Math.abs(turnBy(o.base,to))<=CFG.facing.arc+CFG.orders.holdSlack?to:o.base??q.wanted;
 }
 else if(o?.params.facing!=null)wanted=o.params.facing;
 else if(!o||o.type==='WAIT')wanted=q.wanted;
 q.wanted=wanted;
 if(wanted!=null&&s.time-q.pinnedAt>CFG.facing.pinned)q.face=turnTo(q.face,wanted,CFG.facing.wheelRate*F.get(q.formation).turn*Terrain.turnScale(q)*dt);
}
/** Soldiers on the same level push each other apart, so crowds queue instead of stacking. */
function spread(s){
 const all=[];
 for(const q of s.squads)if(!q.travel)for(const u of q.units)if(u.hp>0)all.push({q,u});
 // A few passes, because parting one pair can close another.
 for(let pass=0;pass<CFG.spacing.passes;pass++){
 all.sort((a,b)=>a.u.x-b.u.x);
 for(let i=0;i<all.length;i++){
  const a=all[i].u;
  for(let j=i+1;j<all.length&&all[j].u.x-a.x<CFG.spacing.apart;j++){
   const b=all[j].u;if(a.z!==b.z)continue;
   const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d>=CFG.spacing.apart)continue;
   // Soldiers on the very same spot part along a direction taken from their places in the list.
   const nx=d>.001?dx/d:Math.cos(i+j),ny=d>.001?dy/d:Math.sin(i+j),push=(CFG.spacing.apart-d)/2;
   a.x-=nx*push;a.y-=ny*push;b.x+=nx*push;b.y+=ny*push;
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
function step(s,dt){
 if(s.mode!=='battle')return;
 dt=Math.min(.06,Math.max(0,dt));s.time+=dt;
 Cloak.scan(s,canReach);
 if(s.scenario==='defense')AttackAI.update(s,attackAPI);else decide(s);
 const before=s.gates.outer;
 global.StoneCraft.tick(s,dt,{count,say:m=>say(s,m),underFire:c=>{
  const close=s.squads.filter(q=>q.team==='red'&&q.morale>=12&&count(q)>0&&q.z===1&&Math.hypot(q.x-c.x,q.y-c.y)<100);
  const support=s.squads.some(q=>q.team==='blue'&&q.role==='archers'&&q.volleyUntil>s.time&&Math.hypot(q.x-c.x,q.y-c.y)<245);
  const concentrated=c.kind==='ladder'&&close.length>1?1.48:1;
  return close.reduce((pressure,q)=>pressure+(q.role==='archers'?.50:.32)*count(q)/12,0)*concentrated*(support?.25:1);
 }});
 if(before>0&&s.gates.outer<=0)say(s,s.scenario==='defense'?'Outer gate breached. The gatehouse can still be defended.':'Outer gate breached. Send infantry to the gatehouse.');
 for(const q of s.squads.filter(q=>count(q))){
  const {x,y}=q, o=current(q), enemy=o?.type==='ATTACK'&&s.squads.find(e=>e.id===o.params.target&&count(e));
  const held=!q.rout&&!q.brokenFormation&&!q.travel&&q.role!=='archers'&&enemy&&enemy.z===q.z&&distanceToFront(q,enemy)<43&&s.time-q.pinnedAt<.67&&!(s.time<(q.peelUntil||0));
  q.givingGround=false;
  const push=q.brokenFormation&&!q.rout&&!q.travel&&q.z===0&&Clash.meter(s,q);
  const opposed=push&&s.squads.find(e=>e.id===push.opponent);
  if(opposed&&push.advantage<.45&&push.pressure>.36&&opposed.z===q.z&&dist(q,opposed)<42&&
     ['ATTACK','ATTACK_MOVE','HOLD','GUARD','SECURE'].includes(o?.type)){
   const d=dist(q,opposed);
   const slide=dt*(5+8*push.pressure);
   const tryAt={x:x+(x-opposed.x)/Math.max(1,d)*slide,y:y+(y-opposed.y)/Math.max(1,d)*slide};
   if(room(x,y,q.z)===room(tryAt.x,tryAt.y,q.z)&&tryAt.x>M.fieldMove.x[0]&&tryAt.x<X(1008)&&tryAt.y>45&&tryAt.y<603){
    outOfWalls(s,q,tryAt);q.x=tryAt.x;q.y=tryAt.y;
   }
   q.givingGround=true;
  }else if(!held)locomote(s,q,dt);
  if(q.will&&!q.givingGround&&!q.garrison){
   Will.run(s,q,dt,{
    visible:(a,b,bow)=>knows(s,a.team,b)&&canReach(s,a,b,bow),
    safe:(a,b)=>room(a.x,a.y,a.z)===room(b.x,b.y,b.z)&&b.x>M.fieldMove.x[0]&&b.y>46&&b.x<X(1007)&&b.y<609&&
     [.25,.5,.75,1].every(k=>{
      const pt={x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k},clear=outOfWalls(s,q,{...pt});
      return pt.x===clear.x&&pt.y===clear.y;
     }),
    move:(a,b,seconds,factor)=>move(a,b.x,b.y,seconds,pace(a)*factor)
   });
  }
  q.moving=q.x!==x||q.y!==y;
  const charge=q.role==='cavalry'&&(pickedAttack(q)?.charge||s.time<(q.chargeUntil||0));
  q.chargeRun=Terrain.chargeTravel(q,q.x-x,q.y-y,dt,charge);
  if(!q.givingGround)wheel(s,q,q.x-x,q.y-y,dt);
 }
 const by={blue:[],red:[]};for(const q of s.squads)for(const u of q.units)if(u.hp>0)by[q.team].push({q,u});
 for(const q of s.squads){let i=0;q.loose=0;for(const u of q.units)if(u.hp>0)march(s,q,u,i++,by[q.team==='blue'?'red':'blue'],dt,by[q.team]);
  if(q.loose>i*CFG.report.looseShare)q.looseAt=s.time;
  q.lastCohesion=!i||q.loose<i*.55;
 }
 spread(s);
 effects(s,dt);
 Cloak.scan(s,canReach,true);
 Clash.update(s,dt,msg=>say(s,msg));
 Wd.update(s,dt,withdrawalAPI);
 Defense.update(s,dt,defensiveAPI);
 const inCircle=(team,x,y,r)=>s.squads.filter(q=>q.team===team&&q.morale>=12).reduce((n,q)=>n+q.units.filter(u=>u.hp>0&&u.z===0&&Math.hypot(u.x-x,u.y-y)<r).length,0);
 const holds=o=>{const b=inCircle('blue',o.x,o.y,o.radius);return b>=o.minimum&&b>inCircle('red',o.x,o.y,o.radius);};
 const {gatehouse,keep}=M.objectives;
 if(s.gatehouse<1){
  if(holds(gatehouse))s.gatehouse=Math.min(1,s.gatehouse+dt*gatehouse.gain*.73);
  else if(inCircle('red',gatehouse.x,gatehouse.y,gatehouse.radius)>=3)
   s.gatehouse=Math.max(0,s.gatehouse-dt*.07);
  if(s.gatehouse>=1){s.gates.inner=0;say(s,'Gatehouse seized. The inner gate is open. Take the keep!');}
 }
 if(holds(keep))s.keep=Math.min(1,s.keep+dt*keep.gain*.78);else s.keep=Math.max(0,s.keep-dt*keep.loss);
 const blue=s.squads.some(q=>q.team==='blue'&&count(q)&&q.morale>=12);
 const red=s.squads.some(q=>q.team==='red'&&count(q)&&q.morale>=12);
 if(s.scenario==='defense'){
  if(s.keep>=1||!red){s.failed=true;s.mode='ended';s.outcome=s.keep>=1?'keep lost':'garrison broken';say(s,s.keep>=1?'The keep is lost.':'The garrison can no longer hold.');}
  else if(!blue||s.time>=HOLD_TIME){s.won=true;s.mode='ended';s.outcome=blue?'relief arrives':'assault repelled';say(s,blue?'Relief arrives. Stonegate holds.':'The assault breaks. Stonegate holds.');}
 }else{
  if(s.keep>=1){s.won=true;s.mode='ended';say(s,'Stonegate is yours.');}
  if(!blue&&!s.won){s.failed=true;s.mode='ended';say(s,'Your army has broken.');}
 }
}
const foe=(s,o)=>s.squads.find(v=>v.id===o.params.target);
/** An order in words. */
function intent(s,o){
 const g=o.params;
 if(o.type==='ATTACK')return 'Attack '+(foe(s,o)?.name||'target');
 if(o.type==='SECURE')return g.target==='gatehouse'?'Secure gatehouse':g.target==='keep'?'Take the keep':'Advance · '+g.target;
 if(o.type==='ASSAULT_GATE')return 'Attack inner gate';
 if(o.type==='CROSS')return 'Cross to the wall';
 if(o.type==='GARRISON')return 'Garrison '+(M.cover[g.site]?.name||'building');
 if(o.type==='ATTACK_MOVE')return 'Attack-move';
 if(o.type==='GUARD')return g.friend?(g.support?'Reinforce ':'Guarding ')+(s.squads.find(v=>v.id===g.friend)?.name||'a squad'):'Guarding this ground';
 if(o.type==='RETREAT')return 'Retreating';
 if(o.type==='WAIT')return 'Waiting '+Math.ceil(g.seconds-(o.elapsed||0)-1e-9)+'s';
 return o.type==='MOVE'?'Redeploy':'';
}
/** What the squad is doing now: routing, climbing, crewing, unreachable, fighting, losing (contact),
 * reforming, moving or holding. */
function condition(s,q){
 if(q.rout)return 'routing';
 if(q.travel)return 'climbing';
 if(q.garrison)return 'garrisoned';
 if(current(q)?.type==='CREW')return 'crewing';
 if(q.blocked&&current(q))return 'unreachable';
 if(q.brokenFormation)return q.givingGround?'giving ground':'formation broken';
 const broken=q.units.filter(u=>u.hp>0&&s.time<u.disorder).length;
 if(broken>=Math.max(CFG.facing.flankedMin,count(q)*CFG.facing.flankedShare))return 'flanked';
 const bow=q.role==='archers'&&q.ammo>0;
 if(s.time-q.contactAt<(bow?CFG.report.contact.shooting:CFG.report.contact.melee))return 'fighting';
 if(bow&&s.time-(q.screenAt??-99)<.38)return 'screened';
 if(current(q)?.type==='ATTACK'&&q.touched===current(q).params.target)return 'losing';
 if(q.wanted!=null&&Math.abs(turnBy(q.face,q.wanted))>.35)return 'turning';
 if(s.time<(q.reformUntil||0)||s.time-q.looseAt<CFG.report.reformLinger)return 'reforming';
 return q.moving?'moving':'holding';
}
/** The condition and the order in words, for cards and the command bar. */
function label(s,q){
 const state=condition(s,q),o=current(q),behind=q.orders.length-1,waiting=behind>0?' (+'+behind+' queued)':'';
 if(state==='routing')return 'Routing';
 if(state==='climbing')return (q.travel.kind==='ladder'?'Climbing ':q.travel.kind==='tower'?'Crossing ':'On the stairs ')+q.crossed+'/'+count(q)+waiting;
 if(state==='crewing'){const c=status(s,o.params.target);return c?.crew===q.id?(global.StoneCraft.statusLabel(c)||'Crewing')+' · '+c.name:'Crew released';}
 if(state==='unreachable'){
  const goal=o.type==='ATTACK'?foe(s,o)?.name||'the target':o.type==='CROSS'?'the wall':o.type==='ASSAULT_GATE'?'the inner gate':'the destination';
  return 'Cannot reach '+goal+' · '+(q.why||'no way through')+waiting;
 }
 const bow=q.role==='archers'&&q.ammo>0;
 const words={garrisoned:'Inside '+(M.cover[q.garrison]?.name||'building'),'giving ground':'Giving ground','formation broken':'Formation broken',fighting:bow?'Shooting':'Fighting',screened:'Shot blocked by friendly troops',losing:'Losing contact',flanked:'Flanked',turning:'Turning',reforming:'Reforming',moving:'Moving',holding:'Holding'}[state];
 const profile=pickedAttack(q);
 const aim=o?(profile?profile.name+' · ': '')+intent(s,o):q.ai||'';
 return (aim?words+' · '+aim:words)+waiting;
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
 if(o.type==='ATTACK'){
  const e=foe(s,o);
  if(!e||!count(e))return null;
  if(knows(s,player(s),e))return [e.x,e.y];
  const m=Cloak.known(s,player(s),e.id);return m?[m.x,m.y]:null;
 }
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
 const enemy=o.type==='ATTACK'?foe(s,o):null,hidden=enemy&&!knows(s,q.team,enemy);
 const target=hidden?null:enemy,key=hidden?moveParams(goal[0],goal[1]).key:target?target.node:o.params.key;
 let path=hidden?[]:q.path,blocked=hidden?false:!!q.blocked;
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
 if(!blocked&&q.z===0){
  const end={x:goal[0],y:goal[1]},prev=points.at(-1),start={x:prev[0],y:prev[1]};
  if(!Town.clear(start,end))for(const bend of Town.walk(start,end).slice(0,-1))points.push([bend.x,bend.y]);
 }
 points.push(goal);
 const narrow=blocked&&Terrain.narrowGoal(q,key);
 return {type:o.type,points,target,blocked,queued,marks,reason:blocked&&key?why(s,q,key):null,
  alternate:narrow?(q.x<M.courtyard.x[0]?[...N.lg.slice(0,2),s.gates.outer>0?'WIDE GATE · CLOSED':'WIDE GATE · MOUNTED ROUTE']:[...N.yard.slice(0,2),'COURTYARD · MOUNTED LIMIT']):null};
}
global.StoneBattle={fresh,garrison,scanCover:s=>Cloak.scan(s,canReach,true),step,execute,issueOrder,attackMove,guard,retreat,removeOrder,editOrder,landing,pace,footprint,describe,groundOrder,command,hold,halt,wait,turn,queue,formation,active,count,label,condition,course,route,N,say,layerPreview,applyLayer,commitReserve,atWill:Will.set,attackProfile,defenseView,defenseOrder,withdrawalOptions,withdrawalView:Wd.view,coverWithdrawal:startCoveredWithdrawal,armyStrength,commandTitle,cancelWithdrawal:(s,id)=>Wd.cancelFor(s,id,withdrawalAPI),initiativePost:Will.footprint,clash:Clash.meter,rally:(s,q)=>{if(s.mode!=='battle')return false;const ok=Clash.rally(s,q);if(ok)say(s,q.name+' rallies.');return ok;}};
})(typeof window==='undefined'?globalThis:window);
