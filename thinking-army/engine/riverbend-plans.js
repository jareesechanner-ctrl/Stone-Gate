/* Shared delayed/conditional plans. No coordinates, names or gates are assumed by
 * this module; the current map/simulation adapter owns condition evaluation. */
(function(root){
'use strict';
const SOURCE=new Set(['direct','draw','dispatch','ai']);
const ACTION=new Set(['move','charge','attack','hold','retreat','attack-move','wait']);
const CONDITION=new Set(['opening-usable','route-usable','objective-secured','friendly-reaches']);
const FINAL=new Set(['done','blocked','cancelled']);
const MAX_LEGS=48,MAX_HISTORY=128;
const plain=o=>o!=null&&typeof o==='object'&&!Array.isArray(o)&&
 (Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
const key=x=>typeof x==='string'&&x.length>0&&x.length<=96;
const number=x=>Number.isFinite(x);
const state=s=>s.plans??={next:1,items:[]};
function jsonCopy(value,depth=0){
 if(value===null||typeof value==='boolean'||typeof value==='string'||number(value))return value;
 if(depth>=5)throw new TypeError('plan data exceeds maximum nesting');
 if(Array.isArray(value)){
  if(value.length>MAX_LEGS)throw new TypeError('too many plan values');
  return value.map(x=>jsonCopy(x,depth+1));
 }
 if(!plain(value))throw new TypeError('plan data must be plain');
 const entries=Object.entries(value);
 if(entries.length>MAX_LEGS||entries.some(([k])=>!key(k)||k==='__proto__'||k==='prototype'||k==='constructor'))throw new TypeError('invalid plan fields');
 return Object.fromEntries(entries.filter(([,v])=>v!==undefined).map(([k,v])=>[k,jsonCopy(v,depth+1)]));
}
function normalize(spec){
 if(!plain(spec)||!key(spec.squadId)||!key(spec.team))throw new TypeError('a squad and team are required');
 const source=spec.source??'direct',delay=spec.delay??0;
 if(!SOURCE.has(source)||!number(delay)||delay<0||delay>120||(source!=='dispatch'&&delay!==0))throw new TypeError('invalid order source or delivery delay');
 if(!Array.isArray(spec.legs)||!spec.legs.length||spec.legs.length>MAX_LEGS)throw new TypeError('a plan needs one to 48 orders');
 const legs=spec.legs.map(l=>{
  if(!plain(l)||!ACTION.has(l.kind)||!(l.params==null||plain(l.params)))throw new TypeError('invalid order');
  const conditions=l.conditions??[];
  if(!Array.isArray(conditions)||conditions.length>12)throw new TypeError('invalid order conditions');
  for(const c of conditions){
   if(!plain(c)||!CONDITION.has(c.type)||(c.type!=='route-usable'&&!key(c.id))||
      (c.id!=null&&!key(c.id)))throw new TypeError('unknown condition or missing map object');
   if(c.type==='friendly-reaches'&&(!number(c.x)||!number(c.y)||
      (c.radius!=null&&(!number(c.radius)||c.radius<=0||c.radius>250))))throw new TypeError('arrival condition needs a valid point');
  }
  const fallback=l.fallback??'hold-and-report';
  if(fallback!=='hold-and-report'&&(!plain(fallback)||!['move','hold'].includes(fallback.kind)||
    !(fallback.params==null||plain(fallback.params))))throw new TypeError('invalid fallback');
  return {kind:l.kind,params:jsonCopy(l.params??{}),conditions:jsonCopy(conditions),
   fallback:fallback==='hold-and-report'?fallback:{kind:fallback.kind,params:jsonCopy(fallback.params??{})}};
 });
 return {squadId:spec.squadId,team:spec.team,source,delay,legs,replace:spec.replace===true};
}
function notify(s,p,api){
 if(api.report)api.report(s,p);
}
function status(s,p,api,next,reason=null){
 if(p.status===next&&p.reason===reason)return;
 p.status=next;p.reason=reason;p.updatedAt=s.time;
 notify(s,p,api);
}
function submit(s,spec,api){
 let normalized;
 try{normalized=normalize(spec);}catch(e){return {ok:false,reason:e.message};}
 const q=api.squad(s,normalized.squadId);
 if(!q||q.team!==normalized.team||q.rout)return {ok:false,reason:'squad unavailable'};
 const st=state(s),previous=st.items.find(p=>p.squadId===normalized.squadId&&!FINAL.has(p.status));
 if(previous&&!normalized.replace)return {ok:false,reason:'squad already has a plan',id:previous.id};
 if(previous)cancel(s,previous.id,api,'replaced by a new plan');
 const {delay,replace, ...data}=normalized;
 const id='plan-'+st.next++;
 const plan={...data,id,index:0,token:null,issuedLeg:null,submittedAt:s.time,deliveryAt:s.time+delay,
  status:delay>0?'in-transit':'planned',updatedAt:s.time,reason:null,outcome:null};
 st.items.push(plan);
 if(st.items.length>MAX_HISTORY){
  const oldest=st.items.findIndex(v=>FINAL.has(v.status));
  if(oldest>=0)st.items.splice(oldest,1);
 }
 notify(s,plan,api);
 return {ok:true,id};
}
function cancel(s,id,api,reason='cancelled'){
 const p=s.plans?.items.find(v=>v.id===id);
 if(!p||FINAL.has(p.status))return false;
 const q=api.squad(s,p.squadId);
 if(q&&p.issuedLeg)api.stop?.(s,q,p,reason);
 p.token=null;p.issuedLeg=null;
 p.outcome='cancelled';
 status(s,p,api,'cancelled',reason);
 return true;
}
function cancelSquad(s,squadId,api,reason='replaced by a direct order'){
 const p=s.plans?.items.find(v=>v.squadId===squadId&&!FINAL.has(v.status));
 return !!p&&cancel(s,p.id,api,reason);
}
const list=(s,team)=>((s.plans?.items??[]).filter(p=>team==null||p.team===team)).map(p=>jsonCopy(p));
const actionResult=r=>r===false||r==null?{ok:false,reason:'order rejected'}:
 plain(r)&&Object.hasOwn(r,'ok')?r:{ok:true,token:r===true?null:r};
function fail(s,q,p,api,reason,allowFallback){
 const leg=p.legs[p.index];
 if(p.issuedLeg){api.stop?.(s,q,p,reason);p.token=null;p.issuedLeg=null;}
 if(allowFallback&&leg.fallback!=='hold-and-report'){
  const result=actionResult(api.issue(s,q,leg.fallback,p));
  if(result.ok){
   p.issuedLeg='fallback';p.token=result.token??null;
   status(s,p,api,'executing-fallback',reason);return;
  }
  reason+='; fallback unavailable: '+(result.reason??'order rejected');
 }
 p.outcome='held';
 status(s,p,api,'blocked',reason);
}
function tick(s,api){
 if(!s.plans)return;
 // Snapshot order makes advancing this tick independent of callbacks adding plans.
 for(const p of s.plans.items.slice()){
  if(FINAL.has(p.status))continue;
  const q=api.squad(s,p.squadId);
  if(!q||q.team!==p.team||q.rout){cancel(s,p.id,api,'squad unavailable');continue;}
  if(s.time+1e-9<p.deliveryAt)continue;
  if(p.deliveredAt==null){
   p.deliveredAt=s.time;
   if(p.status==='in-transit')status(s,p,api,'delivered');
  }
  const leg=p.legs[p.index];
  if(p.issuedLeg){
   const fallback=p.issuedLeg==='fallback';
   const raw=api.progress(s,q,fallback?leg.fallback:leg,p.token,p);
   const r=typeof raw==='string'?{status:raw}:raw;
   if(r?.status==='done'){
    p.token=null;p.issuedLeg=null;
    if(fallback){p.outcome='fallback';status(s,p,api,'done',p.reason);continue;}
    p.index++;
    if(p.index>=p.legs.length){p.outcome='completed';status(s,p,api,'done');}
    else status(s,p,api,'planned');
   }else if(r?.status==='blocked'){
    fail(s,q,p,api,r.reason??'route unavailable',!fallback);
   }else if(r?.status==='cancelled'){
    // The actor already replaced the old native order. Never cancel the new one.
    p.token=null;p.issuedLeg=null;cancel(s,p.id,api,r.reason??'order replaced');
   }
   continue;
  }
  let wait=null,blocked=null;
  for(const c of leg.conditions){
   const raw=api.check(s,q,c,leg,p);
   const r=typeof raw==='boolean'?{ok:raw}:raw;
   if(r?.ok)continue;
   if(!r?.blocked){wait??=r?.reason??c.type;break;}
   blocked??=r.reason??c.type;
  }
  if(wait){status(s,p,api,'waiting',wait);continue;}
  if(blocked){fail(s,q,p,api,blocked,true);continue;}
  const r=actionResult(api.issue(s,q,leg,p));
  if(r.ok){
   p.issuedLeg='main';p.token=r.token??null;
   status(s,p,api,'ready');
   if(!FINAL.has(p.status))status(s,p,api,'executing');
  }else if(r.waiting===true){status(s,p,api,'waiting',r.reason??'order not ready');}
  else fail(s,q,p,api,r.reason??'order rejected',true);
 }
}
const api={submit,tick,cancel,cancelSquad,list};
root.RiverPlans=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
