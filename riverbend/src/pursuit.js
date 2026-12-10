/* Optional open-field pursuit policy. Native combat owns routing, movement,
   individual cavalry interception, reach and damage. */
(function(root){
'use strict';
const B=root.StoneBattle,F=root.StoneForm,G=root.RiverGeometry,C=root.StoneConfig;
const runs=new WeakMap();
const living=q=>B.count(q)>0;
const actionable=q=>q&&!q.rout&&q.morale>=(C?.morale?.breaks??12)&&living(q);
const active=q=>q.orders?.[0];
const tactical=q=>q.z===0&&!q.travel&&!q.inBuilding&&q.node==='field'&&q.x<390;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const traits=q=>(q.units.find(u=>u.i===0&&u.hp>0)??q.units.find(u=>u.hp>0))?.trait;
const bold=q=>['Ambitious','Keen'].includes(traits(q));
const orderCopy=o=>o?{type:o.type,params:{...o.params}}:null;
function kind(q){
 if(!q||!living(q))return null;
 if(q.rout)return q.routExit&&distance(q,q.routExit)<7?null:'rout';
 return active(q)?.type==='RETREAT'&&active(q).status!=='done'?'withdrawal':null;
}
function segmentGap(a,b,p){
 const x=b.x-a.x,y=b.y-a.y,len=x*x+y*y,t=len?Math.max(0,Math.min(1,((p.x-a.x)*x+(p.y-a.y)*y)/len)):0;
 return distance(p,{x:a.x+x*t,y:a.y+y*t});
}
function lane(s,q,target){
 if(!tactical(q)||!tactical(target)||!G.reach(s,q,target,false))return false;
 return [.2,.4,.6,.8,1].every(k=>!G.obstructed(s,q,q.x+(target.x-q.x)*k,q.y+(target.y-q.y)*k));
}
function risk(s,q,target){
 const riders=q.role==='cavalry',n=B.count(q);
 const goal=target.rout?escape(s,target):active(target)?.params;
 const d=goal&&distance(target,goal),lookAhead=Math.min(riders?28:17,d||0);
 const pathEnd=lookAhead?{x:target.x+(goal.x-target.x)/d*lookAhead,y:target.y+(goal.y-target.y)/d*lookAhead}:target;
 for(const e of s.squads){
  if(e===target||e.team===q.team||!actionable(e)||e.z!==q.z||!G.reach(s,q,e,false))continue;
  const gap=segmentGap(q,pathEnd,e);
  // Test against the squad along the lane, not just the retreating target.
  if(riders&&e.role==='spears'&&gap<27&&!e.brokenFormation&&F.brace(s,e,true))return 'braced pikes cover the escape';
  if(gap<19&&B.count(e)>=Math.max(3,n*(riders?1.25:1)))return 'an intact enemy squad covers the escape';
 }
 return null;
}
function canStart(s,q,target){
 const o=active(q),reason=kind(target),riders=q.role==='cavalry';
 if(!reason||q.explicitHold||target.team===q.team||!actionable(q)||q.fieldLocked||q.regroup||q.brokenFormation||q.role==='archers'||q.role==='spears'||q.playerUntil>s.time||q.commandWithdrawUntil>s.time)return false;
 if(q.pursuitAfter>s.time||q.pursuitIgnore?.id===target.id&&q.pursuitIgnore.until>s.time||q.morale<(riders?35:51)||B.count(q)<2)return false;
 if(o&&o.status!=='done'&&!['ATTACK','ATTACK_MOVE','MOVE'].includes(o.type))return false;
 if(o?.type==='HOLD'||o?.type==='GUARD'||o?.type==='RETREAT')return false;
 if(!riders&&(!bold(q)||reason==='withdrawal'&&B.count(target)>=B.count(q)))return false;
 return distance(q,target)<(riders?70:36)&&lane(s,q,target)&&!risk(s,q,target);
}
function finish(m,q,api,why){
 const s=m.s,plan=q.pursuit;
 if(!plan)return;
 delete q.pursuit;
 q.pursuitAfter=s.time+5;
 q.pursuitIgnore={id:plan.target,until:s.time+7};
 if(!actionable(q)||q.regroup||q.playerUntil>s.time)return;
 // Nobody else should be able to replace a live chase; if they have already
 // done so, preserve their newer order.
 const o=active(q);
 if(o?.type==='ATTACK'&&o.params.target===plan.target||!o){
  const original=plan.original, oldTarget=original?.type==='ATTACK'&&s.squads.find(e=>e.id===original.params.target);
  const resume=original&&(original.type!=='ATTACK'||oldTarget&&actionable(oldTarget)&&oldTarget.id!==plan.target);
  if(resume){
   if(B.issueOrder(s,q,original))for(const order of plan.queue)B.issueOrder(s,q,order,true);
  }else{
   B.issueOrder(s,q,{type:'MOVE',params:api.point(plan.origin.x,plan.origin.y,q.face)});
  }
 }
 api.story(m,q,null,q.name+' breaks off pursuit: '+why+'.','pursuit-stop',.8);
}
function cancel(m,q){
 // A direct player order already owns the command queue. Do not restore
 // the old objective on top of it.
 if(q?.pursuit){const time=m.s.time;delete q.pursuit;q.pursuitAfter=time+5;}
}
function tick(m,api){
 const s=m.s;
 if(m.policy!=='reactive'||m.spaced||!['field','siege'].includes(m.scenario))return;
 let run=runs.get(s);
 if(!run){run={m};runs.set(s,run);}
 if(s.time<(run.next??0))return;
 run.next=s.time+.15;
 const squads=s.squads;
 for(const q of squads){
  const p=q.pursuit;
  if(!p)continue;
  if(!actionable(q)||q.regroup||q.playerUntil>s.time){cancel(m,q);continue;}
  const target=squads.find(e=>e.id===p.target), currentKind=kind(target);
  if(currentKind==='rout')p.kind='rout';
  const speed=q.role==='cavalry';
  const why=!target||!living(target)?'the target is gone':!currentKind?(target.rout?'the enemy escaped the field':target.brokenFormation?'the enemy has stopped withdrawing':'the enemy has reformed'):q.brokenFormation||q.morale<33||B.count(q)<2?'the squad needs to regroup':s.time>=p.until||distance(q,p.origin)>=(speed?82:43)||distance(target,p.origin)>(speed?102:58)?'the squad reached its chase limit':!lane(s,q,target)?'the route is no longer clear':risk(s,q,target);
  if(why)finish(m,q,api,why);
 }
 const claimed=new Set(squads.flatMap(q=>q.pursuit?[q.pursuit.target]:[]));
 // Give cavalry first refusal, then deterministic nearest target for each.
 for(const q of squads.slice().sort((a,b)=>(b.role==='cavalry')-(a.role==='cavalry'))){
  if(q.pursuit)continue;
  const target=squads.filter(e=>!claimed.has(e.id)&&canStart(s,q,e)).sort((a,b)=>distance(q,a)-distance(q,b)||a.id.localeCompare(b.id))[0];
  if(!target)continue;
  const here=active(q), mode=kind(target);
  const plan={target:target.id,kind:mode,origin:{x:q.x,y:q.y},until:s.time+(q.role==='cavalry'?3.2:2.15),original:here?.status==='done'?null:orderCopy(here),queue:(q.orders??[]).slice(1).map(orderCopy)};
  if(here?.type==='ATTACK'&&here.params.target===target.id||api.issue(m,q,'ATTACK',{target:target.id})){
   q.pursuit=plan;claimed.add(target.id);
   api.story(m,q,null,q.name+(mode==='rout'?' chases the routed ':' pursues the withdrawing ')+target.name+'.','pursuit-start',.8);
  }
 }
}
// Full battles use the castle's escape nodes. This lab only uses the west
// field: a routed Crimson squad cannot flee through a closed outer gate.
function escape(s,q){
 if(s.shortKingsSiege||!runs.has(s)||q.z!==0||q.travel||q.inBuilding||q.node!=='field')return null;
 if(q.routExit)return q.routExit;
 const x=q.team==='blue'?54:380,y=Math.max(135,Math.min(475,q.y));
 const points=[y,y-24,y+24,y-50,y+50,348].filter(t=>t>=119&&t<=491)
  .map(y=>({key:'field',x,y}));
 q.routExit=points.find(p=>[.2,.4,.6,.8,1].every(k=>!G.obstructed(s,q,q.x+(p.x-q.x)*k,q.y+(p.y-q.y)*k)))
  ??points.find(p=>!G.obstructed(s,q,p.x,p.y));
 return q.routExit??null;
}
// If the outcome is already certain, allow only a short chase before the
// normal victory screen. This is called by the native battle and the lab.
function pending(s){
 const run=runs.get(s);
 if(s.shortKingsSiege||!run)return false;
 const squads=s.squads;
 if(new Set(squads.filter(actionable).map(q=>q.team)).size===2){delete run.finishAt;return false;}
 run.finishAt??=s.time+3.4;
 if(s.time>=run.finishAt)return false;
 const fleeing=squads.filter(q=>kind(q)==='rout');
 return !!fleeing.length&&(squads.some(q=>q.pursuit&&actionable(q)&&fleeing.some(e=>e.id===q.pursuit.target))||squads.some(q=>fleeing.some(e=>canStart(s,q,e))));
}
root.FieldPursuit={tick,cancel,pending,kind,escape};
})(typeof window==='undefined'?globalThis:window);
