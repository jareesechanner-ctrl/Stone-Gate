/* Shared field/assault hero identities and native impact modifiers.
   This module only resolves a signature once the host confirms a valid strike,
   cover or projectile launch. It never chooses targets, moves troops, or spawns
   weapons and does not change base health, orders, formations or the RNG. */
(function(root){
'use strict';
const houses=Object.freeze({
 greenwatch:Object.freeze({
  family:'Greenwatch',emblem:'✚',color:'#abeb99',trait:'Guardian',
  signature:'Hold the Gap',
  description:'Once per battle, softens a frontal hit by 35% while holding an order or a nearby comrade needs cover. Does not stop the hit.'
 }),
 emberheart:Object.freeze({
  family:'Emberheart',emblem:'♥',color:'#ff8f8d',trait:'Ambitious',
  signature:'Last Stand',
  description:'Once per battle, an actual melee strike lands 25% harder while outnumbered nearby. Does not restore health or prevent a rout.'
 }),
 reedmark:Object.freeze({
  family:'Reedmark',emblem:'◆',color:'#8de4ea',trait:'Pragmatist',
  signature:'Thread the Gap',
  description:'Once per battle, a clear long shot hits 20% harder. The arrow still needs a legitimate target and can be blocked or miss.'
 })
});
const roster=Object.freeze([
 ['blue','greenwatch','Garrick','blue-line','ward',8,'swords'],
 ['blue','emberheart','Edwin','blue-reserve','vane',5,'swords'],
 ['blue','reedmark','Oswin','blue-bows','bow',7,'archers'],
 ['red','greenwatch','Mara','red-line','chief',4,'swords'],
 ['red','emberheart','Rafe','red-reserve','chief',6,'swords'],
 ['red','reedmark','Lysa','red-bows','redbow',3,'archers']
]);
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const active=u=>!!u&&u.hp>0&&!u.fall;
const level=(q,u)=>u.z??q.z??0;
const read=u=>u?.hero??null;
const signatureId={greenwatch:'hold-gap',emberheart:'last-stand',reedmark:'thread-gap'};
const nativeOrder=q=>q.orders?.[0];

function assign(s,mode){
 if(!s?.squads||!['field','siege'].includes(mode))return 0;
 let count=0;
 for(const [team,house,name,field,siege,preferred,role] of roster){
  const targetId=mode==='field'?field:siege;
  const candidates=s.squads.filter(q=>q.team===team&&q.role===role);
  const listed=candidates.find(q=>q.id===targetId);
  const ordered=listed?[listed,...candidates.filter(q=>q!==listed)]:candidates;
  const already=ordered.flatMap(q=>q.units).find(u=>u.hero?.name===name&&u.hero.house===house);
  if(already){count++;continue;}
  for(const q of ordered){
   const usable=u=>active(u)&&u.i!==0&&u!==q.king&&!u.isKing&&!u.isOfficer&&u.rank!=='King'&&!u.hero;
   const i=mode==='field'&&house==='greenwatch'&&team==='blue'?Math.min(q.units.length-1,preferred):preferred;
   const u=(mode==='field'?q.units.find(u=>u.name===name&&usable(u)):null)||
     q.units.find(u=>u.i===i&&usable(u))||q.units.find(usable);
   if(!u)continue;
   u.hero=Object.freeze({name,house,...houses[house]});
   u.name=name;u.trait=houses[house].trait;
   if(mode==='siege'&&house==='emberheart')u.longSword=true;
   count++;break;
  }
 }
 return count;
}

function allowed(s,q,u,house){
 return Number.isFinite(s?.time)&&q&&!q.rout&&!q.travel&&active(u)&&
   !(u.downUntil>s.time)&&u.hero?.house===house&&!u.heroEvent;
}
function sameFight(q,u,targetQ,v){
 return targetQ&&targetQ.team!==q.team&&active(v)&&level(q,u)===level(targetQ,v);
}
function inReach(s,a,b,bow){
 const G=root.RiverGeometry;
 return !G?.reach||G.reach(s,a,b,bow);
}
function record(s,q,u,detail){
 // Keep plain JSON records to permit a read-only battle recap or replay export.
 const h=u.hero;
 const event={t:+s.time.toFixed(2),team:q.team,squad:q.id,soldier:u.id??q.id+':'+u.i,
  text:h.name+' · '+h.signature+' ('+detail+').',key:'hero:'+signatureId[h.house],
  signature:h.signature,house:h.house,name:h.name,x:u.x,y:u.y};
 u.heroEvent=event;
 (s.heroEvents??=[]).push(event);
}

function defend(s,q,u,attackerQ,attacker,covered){
 const house='greenwatch';
 if(!covered||!allowed(s,q,u,house)||!sameFight(q,u,attackerQ,attacker)||d(u,attacker)>18)return null;
 const holding=['HOLD','GUARD'].includes(nativeOrder(q)?.type)||
  (q.formation==='guard'&&!q.brokenFormation&&!q.moving);
 const wounded=q.units.some(v=>v!==u&&active(v)&&level(q,u)===level(q,v)&&
   v.hp<(root.StoneConfig?.health?.soldier??18)*.5&&d(u,v)<=13);
 if(!holding&&!wounded)return null;
 record(s,q,u,holding?'holds against a frontal hit':'covers a wounded comrade');
 return .65;
}

function strike(s,q,u,targetQ,v,distance){
 const house='emberheart';
 if(!allowed(s,q,u,house)||q.role==='archers'||!sameFight(q,u,targetQ,v)||
   !Number.isFinite(distance)||distance>18)return null;
 let allies=0,rivals=0;
 for(const other of s.squads??[]){
  if(other.rout||other.travel||other.inBuilding)continue;
  for(const w of other.units){
   if(!active(w)||w.downUntil>s.time||level(q,u)!==level(other,w)||d(u,w)>22)continue;
   if(other.team===q.team){if(w!==u)allies++;}
   else if(w===v||inReach(s,u,w,false))rivals++;
  }
 }
 if(rivals<2||rivals<=allies+1)return null;
 record(s,q,u,'counters with '+rivals+' foes in reach');
 return 1.25;
}

function shot(s,q,u,targetQ,v,distance){
 const house='reedmark';
 if(!allowed(s,q,u,house)||q.role!=='archers'||!targetQ||targetQ.team===q.team||
   !active(v)||!Number.isFinite(distance)||distance<65||
   !inReach(s,u,v,true))return null;
 // An eligible native shot must already exist. Do not spend the signature
 // on a very closely covered target even if the normal engine allows fire.
 const angle=v.angle??targetQ.face;
 const frontal=Number.isFinite(angle)&&
   (u.x-v.x)*Math.cos(angle)+(u.y-v.y)*Math.sin(angle)>distance*.58;
 if(frontal&&['guard','testudo'].includes(targetQ.formation)&&!targetQ.brokenFormation&&
   (root.StoneForm?.settled?.(s,targetQ)??!targetQ.moving))return null;
 record(s,q,u,'takes a clear long shot');
 return 1.20;
}
root.FieldHeroes={houses,assign,read,defend,strike,shot};
if(typeof module!=='undefined')module.exports=root.FieldHeroes;
})(typeof window==='undefined'?globalThis:window);
