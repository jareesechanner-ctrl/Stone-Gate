/* Player orders as data, the fixed simulation tick, and replay. Runs without a DOM.
 * A session counts battle ticks. An order is stamped with the number of ticks already
 * run, applied at once, and kept; a replay applies it again after that same tick. */
(function(global){
'use strict';
const TICK=1/60;
const MAX_FRAME=.1;      // seconds of real time one frame may feed the simulation
const CFG=global.StoneConfig||require('./config.js');
const BUDGET=CFG.craft.budget;   // engineering points
const LOADOUT=['ram','tower'];

const cost=state=>state.craft.reduce((n,c)=>n+(c.enabled?c.cost:0),0);

/** Carries out one order on a battle state. Returns false when the order is refused. */
function carry(state,order){
 const B=global.StoneBattle;
 if(order.type==='foundation')return B.foundationAction(state,order);
 if(order.type==='start')return B.execute(state);
 if(order.type==='siegeShot')return B.siegeShot(state,order);
 if(order.type==='maneuver')return B.maneuver(state,order);
 if(order.type==='defense')return B.defenseOrder(state,order);
 if(order.type==='layer')return B.applyLayer(state,order.slots,order.anchor,state.playerTeam);
 if(order.type==='commitreserve')return B.commitReserve(state,order.id,order.target,state.playerTeam);
 if(order.type==='engine'){
  const c=state.craft.find(m=>m.id===order.id);
  if(!c||state.mode!=='deploy'||state.playerTeam!=='blue')return false;
  if(!c.enabled&&cost(state)+c.cost>BUDGET){B.say(state,'Not enough engineering points. Deselect another engine first.');return false;}
  c.enabled=!c.enabled;return true;
 }
 const squad=state.squads.find(q=>q.id===order.squad&&q.team===state.playerTeam);
 if(!squad)return false;
 if(order.type==='shortkings')return global.SiegeShortKings?.command(state,squad,order.action)??false;
 if(order.type==='townGarrison')return B.garrison(state,squad,order.building);
 if(order.type==='townLeave')return B.townLeave(state,squad);
 if(order.type==='move')return B.groundOrder(state,squad,order.x,order.y,order.face,order.pace);
 if(order.type==='face')return B.turn(state,squad,order.angle);
 if(order.type==='ramCrew')return B.ramCrew(state,squad);
 if(order.type==='command')return B.command(state,squad,order.target);
 if(order.type==='formation')return B.formation(state,squad,order.name,order.append);
 if(order.type==='combatStyle')return B.combatStyle(state,squad,order.style);
 if(order.type==='shieldPush')return B.shieldPush(state,squad);
 if(order.type==='ability')return B.active(state,squad);
 if(order.type==='rally')return B.rally(state,squad);
 if(order.type==='atwill')return B.atWill(state,squad,!!order.on,order.spec);
 if(order.type==='hold')return B.hold(state,squad);
 if(order.type==='halt')return B.halt(state,squad);
 if(order.type==='wait')return B.wait(state,squad,order.seconds);
 if(order.type==='queue')return B.queue(state,squad,order);
 if(order.type==='attackmove')return B.attackMove(state,squad,order);
 if(order.type==='guard')return B.guard(state,squad,order);
 if(order.type==='retreat')return B.retreat(state,squad,order);
 if(order.type==='remove')return B.removeOrder(state,squad,order.index);
 if(order.type==='edit')return B.editOrder(state,squad,order.index,order.x,order.y);
 return false;
}

// Orders a squad is told to carry out, as against changes to the plan or the loadout.
const SPOKEN=new Set(['move','command','queue','attackmove','guard','retreat','hold','halt','wait','face']);
/** Applies one order, and has the squad acknowledge it. */
const RELAY=new Set([...SPOKEN,'ability','ramCrew','combatStyle','maneuver','shieldPush','townGarrison','townLeave','siegeShot','rally','formation','atwill']);
function apply(state,order){
 if(state.mode==='battle'&&state.commandPost?.mode==='command'&&RELAY.has(order.type)){
  const actor=order.squad&&state.squads.find(q=>q.id===order.squad&&q.team===state.playerTeam&&q.units.some(u=>u.hp>0));
  if(order.squad&&!actor)return false;
  if(order.type==='combatStyle'&&!global.RiverCombatDock?.offered(state,actor,order.style))return false;
  if(order.type==='ramCrew'){
   const why=global.StoneBattle.ramCrewCheck(state,actor);
   if(why){global.StoneBattle.say(state,why);return false;}
   if(state.nativeDispatches?.some(d=>!d.delivered&&d.order.type==='ramCrew'))return false;
  }
  (state.nativeDispatches??=[]).push({at:state.time+state.commandPost.orderDelay,delivered:false,order:{...order}});
  global.StoneBattle.say(state,'Dispatch sent to the captain.');
  return true;
 }
 const done=carry(state,order);
 if(done&&SPOKEN.has(order.type))global.SiegeShortKings?.manual(state,state.squads.find(q=>q.id===order.squad),order.type);
 if(done&&SPOKEN.has(order.type)&&state.mode==='battle')global.StoneBattle.say(state,state.squads.find(q=>q.id===order.squad).name+': order received');
 return done;
}
function open(seed,loadout,scenario='assault'){
 const state=global.StoneBattle.fresh(seed,scenario);
 for(const c of state.craft)c.enabled=loadout.includes(c.id);
 return {state,tick:0,owed:0,playing:null,next:0,record:{version:1,seed:state.seed,loadout:[...loadout],...(state.scenario==='defense'?{scenario:'defense'}:{}),orders:[]}};
}
/** A new live battle. */
function create({seed,loadout=LOADOUT,scenario='assault'}={}){return open(seed,loadout,scenario);}
/** A battle that replays a record as ticks are run. */
function playback(record){
 if(record.version!==1)throw new Error('Unknown replay version: '+record.version);
 const session=open(record.seed,record.loadout,record.scenario);
 session.playing=record;due(session);return session;
}
function due(session){
 const orders=session.playing?.orders;
 while(orders&&session.next<orders.length&&orders[session.next].tick<=session.tick)apply(session.state,orders[session.next++]);
}
/** Records and applies a player order. Refused orders are recorded too. */
function issue(session,order){
 if(session.playing)return false;
 const entry={...order,tick:session.tick};
 session.record.orders.push(entry);
 return apply(session.state,entry);
}
/** Runs exactly one tick. Returns false when there is nothing left to run. */
function step(session){
 if(session.state.mode!=='battle'||session.playing&&session.tick>=session.playing.ticks)return false;
 global.StoneBattle.step(session.state,TICK);
 session.tick++;due(session);return true;
}
/** Feeds one frame of real time to the simulation in whole ticks. */
function advance(session,seconds,speed=1,onTick){
 session.owed+=Math.min(MAX_FRAME,Math.max(0,seconds))*speed;
 // Rounding to the nearest tick keeps timer jitter on a 60 Hz screen from skipping or doubling ticks.
 while(session.owed>TICK/2){if(!step(session)){session.owed=0;return;}session.owed-=TICK;if(onTick?.(session.state,TICK)===false){session.owed=0;break;}}
}
/** The battle so far as plain JSON. */
function record(session){return JSON.parse(JSON.stringify({...session.record,ticks:session.tick}));}
/** Runs a record to its last tick. */
function replay(source){const session=playback(source);while(step(session));return session;}
/** A fingerprint of everything the simulation decides. Dispatch text is left out. */
function hash(state){
 const text=JSON.stringify(state,(key,value)=>key==='log'?undefined:key==='v'&&value?value.i:key==='opp'&&value?value.id:value);
 let h=2166136261;
 for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619)>>>0;
 return h.toString(16).padStart(8,'0');
}
function forkAt(source,ticks){
 const r={...source,ticks:Math.max(0,Math.floor(ticks)),orders:source.orders.filter(o=>o.tick<=ticks)};
 const session=replay(r);
 session.playing=null;session.next=0;session.record={...r,orders:r.orders.map(o=>({...o}))};
 return session;
}
const orders={TICK,MAX_FRAME,carryDelivered:carry,forkAt,BUDGET,create,playback,issue,step,advance,record,replay,hash,cost};
global.StoneOrders=orders;
if(typeof module!=='undefined')module.exports=orders;
})(typeof window==='undefined'?globalThis:window);
