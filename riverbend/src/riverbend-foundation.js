/* Shared integration: authored map facts → ordinary orders. */
(function(root){
'use strict';
const opening=(map,id)=>map.foundation?.openings?.find(o=>o.id===id);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function check(s,map,q,condition,leg,env){
 const {type,id}=condition;
 if(type==='opening-usable'){
  const gate=opening(map,id);
  if(!gate)return {ok:false,blocked:true,reason:'That opening is not on this map.'};
  if(s.gates[gate.hpKey]>0)return {ok:false,reason:'Waiting for '+gate.label};
  return {ok:true};
 }
 if(type==='objective-secured')return (s[id]??0)>=1;
 if(type==='friendly-reaches')return s.squads.some(a=>a.id===id&&a.team===q.team&&env.count(a)>0&&distance(a,condition)<=(condition.radius||15));
 if(type==='route-usable'){
  const gate=id&&opening(map,id);
  if(gate&&q.role==='cavalry'&&gate.width<46)
   return {ok:false,blocked:true,reason:'This breach is too narrow for a mounted charge.'};
  const dest=env.resolve(leg,q,s);
  if(!dest)return {ok:false,blocked:true,reason:'No valid destination.'};
  if(dest.key!==q.node&&!env.route(s,q.node,dest.key,q).length)
   return {ok:false,blocked:true,reason:'No usable route for this squad.'};
  if(q.role==='cavalry'&&leg.kind==='charge'&&(distance(q,gate||dest)<17||env.momentum(s,q)<.72))
   return {ok:false,blocked:true,reason:'Not enough room or footing to build charge momentum.'};
  return {ok:true};
 }
 return {ok:false,blocked:true,reason:'Unknown condition.'};
}
function target(map,s,gate){
 const b=map.foundation?.breach;
 return s.foundation&&b&&gate===b.id?{...b,name:b.label,hp:s.gates[b.id],marked:false}:null;
}
const api={opening,check,target};
root.RiverFoundation=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
