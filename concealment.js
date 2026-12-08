/* Perspective-specific cover. A hidden soldier is absent from targeting, not deleted from battle. */
(function(global){
'use strict';
const M=global.StoneMap||require('./map-data.js');
const views=new WeakMap(), teams=['blue','red'], other=t=>t==='blue'?'red':'blue';
const markers=Object.values(M.cover),X=M.castleX;
function chamber(p){
 if(p.z!==0||p.x<453||p.x>X(1001)||p.y<122||p.y>567)return null;
 return p.x>=X(842)&&p.x<=X(992)&&p.y>=224&&p.y<=448?'keep':'court';
}
function sealed(s,t,point){
 if(t!=='blue')return false;
 const k=chamber(point),d=state(s);
 return k==='keep'?s.gates.inner>0:k==='court'?s.gates.outer>0&&!d.courtOpened:false;
}
const houseAt=(x,y)=>markers.find(h=>h.kind==='house'&&Math.abs(x-h.x)<=h.rx&&Math.abs(y-h.y)<=h.ry);
const inWood=(u,h)=>((u.x-h.x)/h.rx)**2+((u.y-h.y)/h.ry)**2<=1;
function objectFor(s,q,u){
 if(u.hp<=0||u.z!==0)return null;
 for(const c of s.craft){
  if(!c.enabled||c.hp<=0||!['ram','tower'].includes(c.id)||['spent','destroyed','repelled'].includes(c.status))continue;
  if(c.id==='ram'&&q.orders[0]?.type==='CREW'&&c.crew===q.id&&Math.abs(u.x-(c.x-3))<=13&&Math.abs(u.y-c.y)<=10)return {id:c.id,kind:'roof'};
  if(c.id==='tower'&&(q.travel?.kind==='tower'||q.orders[0]?.type==='CREW'&&c.crew===q.id)&&Math.abs(u.x-c.x)<=12&&Math.abs(u.y-c.y)<=11)return {id:c.id,kind:'roof'};
 }
 if(q.garrison&&M.cover[q.garrison])return M.cover[q.garrison];
 return markers.find(h=>h.kind==='wood'&&inWood(u,h))||null;
}
function state(s){
 let d=views.get(s);
 if(!d){d={hidden:new Set(),byUnit:new Map(),active:{blue:new Set(),red:new Set()},memory:{blue:new Map(),red:new Map()}};views.set(s,d);}
 return d;
}
function scan(s,clear,remember=false){
 const d=state(s),living={blue:[],red:[]};
 d.hidden.clear();d.byUnit.clear();for(const t of teams)d.active[t].clear();
 for(const q of s.squads)for(const u of q.units)if(u.hp>0)living[q.team].push({q,u});
 if(s.gates.outer<=0||living.blue.some(({u})=>chamber(u)==='court'))d.courtOpened=true;
 for(const t of teams)for(const {q,u} of living[t]){
  const h=objectFor(s,q,u);
  if(h){d.byUnit.set(u,h.id);d.active[t].add(h.id);}
  if(sealed(s,other(t),u)){d.hidden.add(u);continue;}
  if(!h)continue;
  const range=h.kind==='wood'?39:h.kind==='house'?24:0;
  if((u.revealedUntil??-1)>s.time)continue;
  if(range&&living[other(t)].some(e=>e.u.z===u.z&&Math.abs(e.u.x-u.x)<=range&&
     Math.hypot(e.u.x-u.x,e.u.y-u.y)<=range&&clear(s,e.u,u,false)))continue;
  d.hidden.add(u);
 }
 if(!remember)return;
 for(const q of s.squads){
  const m=d.memory[other(q.team)],vs=q.units.filter(u=>u.hp>0&&!d.hidden.has(u));
  if(vs.length){
   const x=vs.reduce((n,u)=>n+u.x,0)/vs.length,y=vs.reduce((n,u)=>n+u.y,0)/vs.length;
   m.set(q.id,{x,y,at:s.time,seen:true});
  }else if(m.has(q.id)){
   const prev=m.get(q.id);prev.seen=false;
   if(s.time-prev.at>13)m.delete(q.id);
  }
 }
}
const covered=(s,u)=>state(s).byUnit.has(u);
const troopVisible=(s,t,q,u)=>q.team===t||!sealed(s,t,u)&&!state(s).hidden.has(u);
const squadVisible=(s,t,q)=>!q.units||q.team===t||q.units.some(u=>u.hp>0&&troopVisible(s,t,q,u));
function known(s,t,id){return state(s).memory[t]?.get(id)||null;}
function ghosts(s,t){return [...state(s).memory[t]].filter(([,m])=>!m.seen).map(([id,m])=>({id,x:m.x,y:m.y,at:m.at}));}
const has=(s,t,id)=>state(s).active[t]?.has(id);
function reveal(s,u){if(covered(s,u)){u.revealedUntil=s.time+2.25;state(s).hidden.delete(u);}}
function project(s,t,q){
 if(q.team===t)return q;
 const units=q.units.filter(u=>troopVisible(s,t,q,u));
 return units.length===q.units.length?q:{...q,units};
}
const api={houseAt,chamber,sealed,objectFor,covered,scan,troopVisible,squadVisible,known,ghosts,has,reveal,project};
global.StoneConcealment=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
