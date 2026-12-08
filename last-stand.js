/* Last Stand is a finite melee reaction, not a new order or an invulnerability phase. */
(function(global){
'use strict';
const veterans=Object.freeze({ward:'Mara Flint',chief:'Ser Osric'});
const allowed=new Set([null,'HOLD','GUARD','ATTACK','ATTACK_MOVE','SECURE']);
const name=q=>veterans[q.id];
const veteran=(q,u)=>u.i===1&&!!name(q);
const eligible=q=>!q.rout&&!q.travel&&q.morale>=12&&allowed.has(q.orders[0]?.type??null);
function note(s,q,u,kind,foes){
 const d=q.lastStand;d.pose=kind;d.poseUntil=s.time+.47;
 (s.lastStandBeats??=[]).push({id:++s.lastStandSerial,kind,name:name(q),team:q.team,x:u.x,y:u.y,z:u.z,at:s.time,foes});
 if(s.lastStandBeats.length>24)s.lastStandBeats.shift();
}
function targetable(s,q,u,reachable,range){
 return s.squads.filter(e=>e.team!==q.team&&!e.rout&&!e.travel&&e.morale>=12&&(e.role!=='archers'||!e.ammo)&&e.orders[0]?.type!=='CREW')
  .flatMap(e=>e.units.filter(v=>v.hp>0&&v.z===u.z&&Math.hypot(v.x-u.x,v.y-u.y)<=range&&reachable(s,u,v,false)));
}
function incoming(s,q,u,attacker,source,amount,reachable,range){
 if(!veteran(q,u)||!eligible(q)||q.units.some(v=>v!==u&&v.hp>0)||source.rout||source.travel)return amount;
 let d=q.lastStand;
 const foes=targetable(s,q,u,reachable,range+3);
 if(foes.length<2||!foes.includes(attacker)){
  if(d)d.closed=true;
  return amount;
 }
 if(!d){
  s.lastStandSerial??=0;
  d=q.lastStand={expires:s.time+3.6,blocks:0,next:0,pose:null,poseUntil:0};
  note(s,q,u,'start',foes.length);
 }
 if(d.closed||s.time>=d.expires||s.time<d.next)return amount;
 if(d.blocks===0){
  d.blocks=1;d.next=s.time+.38;
  note(s,q,u,'block',foes.length);
  return amount*.45;
 }
 if(d.blocks===1){
  d.blocks=2;d.next=s.time+.4;d.counter=attacker.i;d.counterSquad=source.id;d.counterUntil=s.time+1.2;
  // Delay this one opponent, not the rest of the rival squad.
  attacker.cd=Math.max(attacker.cd,1.1);
  note(s,q,u,'parry',foes.length);
  return amount*.62;
 }
 if(d.blocks===2){
  d.blocks=3;
  const dx=u.x-attacker.x,dy=u.y-attacker.y,length=Math.hypot(dx,dy)||1;
  d.step={x:dx/length,y:dy/length,left:4.6,announce:true};
 }
 return amount;
}
function counterReady(s,q,opp,v){
 const d=q.lastStand;
 return !!(d&&!d.closed&&eligible(q)&&s.time<Math.min(d.expires,d.counterUntil)&&d.counter===v.i&&d.counterSquad===opp.id);
}
function outgoing(s,q,u,opp,v,amount){
 if(!veteran(q,u)||!counterReady(s,q,opp,v))return amount;
 q.lastStand.counterUntil=0;
 note(s,q,u,'counter',null);
 return amount*1.35;
}
function endOnOrder(q,type){
 if(q.lastStand&&!allowed.has(type)){q.lastStand.closed=true;q.lastStand.step=null;}
}
function move(s,q,u,dt,safe){
 const d=q.lastStand;
 if(!d||!veteran(q,u)||d.closed||!eligible(q)||s.time>=d.expires||!d.step)return;
 const n=Math.min(d.step.left,dt*11);
 const pt={x:u.x+d.step.x*n,y:u.y+d.step.y*n};
 d.step.left-=n;
 if(safe(s,q,u,pt)){
  u.x=pt.x;u.y=pt.y;q.x+=d.step.x*n;q.y+=d.step.y*n;
  if(d.step.announce){d.step.announce=false;note(s,q,u,'give ground',null);}
 }
 else d.step.left=0;
 if(d.step.left<.01)d.step=null;
}
const api={name,veteran,incoming,outgoing,counterReady,endOnOrder,move};
global.StoneLastStand=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
