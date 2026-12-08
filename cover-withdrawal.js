/* Coordinate two existing squad orders without simulating a teleport or a buff. */
(function(global){
'use strict';
const legLimit=28, close=18;
const orderFor=q=>q.orders?.[0]??q.order;
const keyFor=q=>orderFor(q)?.type;
const busy=q=>q.travel||q.crossing||['CROSS','CREW','cross','crew'].includes(keyFor(q));
const name=q=>q.name||q.id;
const viable=(s,q,api)=>q&&!q.rout&&!q.routed&&(q.morale??100)>=12&&api.count(q)>0;
const livePhase=p=>p.phase==='lead-withdrawing'||p.phase==='cover-withdrawing';
const plans=s=>s.withdrawals||[];
const find=(s,id)=>s.squads.find(q=>q.id===id);
const clock=s=>s.time??0;
const say=(s,api,msg)=>api.say?.(s,msg);
const participating=(s,id)=>plans(s).find(p=>livePhase(p)&&(p.lead===id||p.cover===id))??null;
const retreat=(q,to)=>({type:'RETREAT',params:{key:to.key,x:to.x,y:to.y,facing:q.face}});
const arrives=(q,to)=>!q.travel&&q.z===0&&q.node===to.key&&Math.hypot(q.x-to.x,q.y-to.y)<=close;
const path=(s,q,to,api)=>q.node===to.key||api.route(s,q,to.key)===true;
const validPoint=p=>p&&typeof p.key==='string'&&p.key&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.z===undefined||p.z===0);
const updatePhase=(s,p,phase,reason='')=>{p.phase=phase;p.phaseAt=clock(s);p.reason=reason;};
function cancelFor(s,id,api){
 const p=participating(s,id);
 if(!p)return false;
 updatePhase(s,p,'canceled','New manual order');
 say(s,api,'Cover Withdrawal canceled by a new squad order.');
 return true;
}
function rollback(q,old){
 for(const k of Object.keys(q))if(!Object.hasOwn(old,k))delete q[k];
 Object.assign(q,old);
}
function start(s,request,api){
 if(!s||!request||s.mode!=='battle')return false;
 const {lead,cover,rally,team,site}=request;
 if(!lead||!cover||lead===cover||!rally||!Number.isFinite(rally.x)||!Number.isFinite(rally.y))return false;
 const a=find(s,lead),b=find(s,cover);
 if(!viable(s,a,api)||!viable(s,b,api)||a.team!==b.team||team&&a.team!==team||busy(a)||busy(b))return false;
 if(participating(s,lead)||participating(s,cover)||s.craft?.some(c=>c.crew===lead||c.crew===cover))return false;
 const first=api.point(s,a,rally),second=api.point(s,b,rally);
 if(!validPoint(first)||!validPoint(second)||first.key!==second.key||Math.hypot(first.x-second.x,first.y-second.y)>.5)return false;
 const to={key:first.key,x:first.x,y:first.y};
 if(!path(s,a,to,api)||!path(s,b,to,api)||arrives(a,to)&&arrives(b,to))return false;
 const saveA={...a},saveB={...b};
 const bearing=Number.isFinite(b.face)?b.face:Math.atan2(b.y-to.y,b.x-to.x);
 if(api.send(s,a,retreat(a,to))!==true||api.send(s,b,{type:'HOLD',params:{facing:bearing}})!==true){
  rollback(a,saveA);rollback(b,saveB);return false;
 }
 const id=(s.withdrawalSerial||0)+1;s.withdrawalSerial=id;
 const p={id,lead,cover,team:a.team,rally:to,startedAt:clock(s),phaseAt:clock(s),phase:'lead-withdrawing',reason:'',...(typeof site==='string'?{site}:{})};
 s.withdrawals=[...plans(s).filter(v=>livePhase(v)||v.id>id-12),p];
 say(s,api,name(a)+' withdraws. '+name(b)+' holds the line until the rally point is reached.');
 return true;
}
function fail(s,p,api,reason){
 updatePhase(s,p,'failed',reason);
 say(s,api,'Cover Withdrawal failed: '+reason+'.');
}
function expectedRetreat(q,to){
 const o=orderFor(q);
 if(!o)return arrives(q,to);
 const g=o.params??o;
 return o.type==='RETREAT'&&g.key===to.key&&Math.hypot(g.x-to.x,g.y-to.y)<=.5;
}
function update(s,dt,api){
 if(!s||s.mode!=='battle'||s.paused||!Number.isFinite(dt)||dt<=0)return;
 for(const p of plans(s)){
  if(!livePhase(p))continue;
  const a=find(s,p.lead),b=find(s,p.cover),first=p.phase==='lead-withdrawing';
  if(!viable(s,a,api)||!viable(s,b,api)){
   fail(s,p,api,!viable(s,a,api)?'lead squad routed or lost':'cover squad routed or lost');
   continue;
  }
  const runner=first?a:b;
  if(!expectedRetreat(runner,p.rally)||first&&keyFor(b)!=='HOLD'){
   updatePhase(s,p,'canceled','A squad order changed');
   say(s,api,'Cover Withdrawal canceled after a squad received another order.');
   continue;
  }
  if(arrives(runner,p.rally)){
   if(!first){
    updatePhase(s,p,'complete');
    say(s,api,'Both squads have reached the rally point.');
   }else if(!path(s,b,p.rally,api)){
    fail(s,p,api,'cover squad no longer has an open route');
   }else if(api.send(s,b,retreat(b,p.rally))!==true){
    fail(s,p,api,'cover squad could not withdraw');
   }else{
    updatePhase(s,p,'cover-withdrawing');
    say(s,api,name(a)+' reached the rally point. '+name(b)+' is withdrawing.');
   }
   continue;
  }
  if(clock(s)-p.phaseAt>legLimit)fail(s,p,api,'rally point not reached');
  else if(!runner.travel&&!path(s,runner,p.rally,api))fail(s,p,api,'route to the rally point closed');
 }
}
function view(s){
 return plans(s).map(p=>({...p,rally:{...p.rally}}));
}
const api={start,update,view,cancelFor,participating};
global.StoneWithdrawal=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
