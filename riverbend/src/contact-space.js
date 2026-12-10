/* Open-field contact spacing for the mixed-roster experiment only.
   No fixed lanes or scripted winners. Geometry and the battle own the result. */
(function(root){
'use strict';
const horse=q=>q?.role==='cavalry';
const space=(qa,qb)=>horse(qa)&&horse(qb)?15.4:horse(qa)||horse(qb)?11.6:0;
const reach=(qa,qb,base)=>space(qa,qb)?Math.max(base,space(qa,qb)+3.35):base;
const d=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y);
const open=(s,q,u)=>u?.hp>0&&u.z===0&&(s.shortKingsSiege?root.SiegeShortKings?.open(s,q,u):u.x<405)&&!u.fall&&!q.travel&&!q.inBuilding&&!q.rout&&!q.stairActive&&s.time>= (q.playerUntil??0)&&!(s.time<u.downUntil);
function allowed(s,m){return !!(m?.dynamic&&m.openSpacing&&['field','siege'].includes(m.scenario)&&m.policy==='reactive');}
function begin(s,m){
 if(!allowed(s,m))return;
 if(m.pairing&&s.time<m.pairing.next)return;
 const units=s.squads.flatMap(q=>q.units.filter(u=>open(s,q,u)).map(u=>({q,u})));
 const previous=m.pairing?.pairs??new Map(),pairs=new Map(),stage=new Map(),edges=[];
 const G=root.RiverGeometry;
 for(const a of units){
  for(const b of units){
   if(a.q.team!=='blue'||b.q.team!=='red'||!(horse(a.q)||horse(b.q)))continue;
   const length=d(a.u,b.u);
   if(length>34||!G.reach(s,a.u,b.u,false))continue;
   edges.push({a,b,length,score:length-(previous.get(a.u)?.u===b.u?10:0)});
  }
 }
 edges.sort((x,y)=>x.score-y.score||x.a.u.id.localeCompare(y.a.u.id)||x.b.u.id.localeCompare(y.b.u.id));
 for(const e of edges)if(!pairs.has(e.a.u)&&!pairs.has(e.b.u)){
  pairs.set(e.a.u,e.b);pairs.set(e.b.u,e.a);
 }
 for(const e of edges){
  if(e.length>26)continue;
  if(!pairs.has(e.a.u)&&!stage.has(e.a.u)&&horse(e.a.q))stage.set(e.a.u,e.b);
  if(!pairs.has(e.b.u)&&!stage.has(e.b.u)&&horse(e.b.q))stage.set(e.b.u,e.a);
 }
 m.pairing={pairs,stage,next:s.time+.14};
}
function contact(s,m,q,u,enemies){
 if(!allowed(s,m)||!open(s,q,u)||q.role==='archers')return null;
 const info=m.pairing;if(!info)return null;
 const aim=info.pairs.get(u);
 const safe=(x,y)=>!root.RiverGeometry?.obstructed(s,q,x,y);
 if(aim&&open(s,aim.q,aim.u)){
  const v=aim.u,t=d(u,v);
  if(t<.02||t>38||!root.RiverGeometry?.reach(s,u,v,false))return null;
  // Don't pull a foot soldier out of a current infantry fight just because a horse rides by.
  if(!horse(q)&&enemies.some(e=>!horse(e.q)&&e.u.hp>0&&d(u,e.u)<8.7))return null;
  const fx=(v.x-u.x)/t,fy=(v.y-u.y)/t,wanted=space(q,aim.q)+1.0;
  const at=Math.abs(t-wanted)<.68?{x:u.x,y:u.y}:{x:v.x-fx*wanted,y:v.y-fy*wanted};
  if(!safe(at.x,at.y))return null;
  return {at,face:Math.atan2(fy,fx),target:v,local:true};
 }
 const blocked=info.stage.get(u);if(!blocked||!open(s,blocked.q,blocked.u))return null;
 const v=blocked.u,t=d(u,v);if(t<.02||t>31)return null;
 const fx=(v.x-u.x)/t,fy=(v.y-u.y)/t,sign=u.i%2===0?1:-1,lateral=9+((u.i>>1)%3)*3;
 const x=v.x-21*fx-sign*lateral*fy,y=v.y-21*fy+sign*lateral*fx;
 if(!safe(x,y))return {at:{x:u.x,y:u.y},face:Math.atan2(fy,fx),noAttack:true,local:true};
 return {at:{x,y},face:Math.atan2(fy,fx),noAttack:true,local:true};
}
root.ContactSpace={allowed,begin,contact,space,reach};
})(typeof window==='undefined'?globalThis:window);
