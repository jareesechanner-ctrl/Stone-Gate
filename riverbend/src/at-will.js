/* Squad initiative anchored to an assigned post. Player orders always get first refusal. */
(function(global){
'use strict';
const settings={
 swords:{notice:73,leash:40,stand:22,pace:.74},
 spears:{notice:63,leash:28,stand:22,pace:.69},
 cavalry:{notice:104,leash:63,stand:27,pace:.8},
 archers:{notice:170,leash:0,stand:0,pace:0}
};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const live=q=>q&&q.units.some(u=>u.hp>0)&&!q.rout&&q.morale>=12;
const get=q=>q.orders[0];
const available=(q,o)=>!o||o.type==='HOLD'||o.status==='done'&&['MOVE','SECURE','CHANGE_FORMATION','CROSS','ATTACK_MOVE'].includes(o.type);
function set(s,q,on){
 if(!q||q.team!==(s.playerTeam||'blue')||s.mode==='ended'||!live(q))return false;
 if(!on){delete q.will;return true;}
 if(q.will&&!q.will.quiet)return true;
 q.will={post:null,target:null,suspect:null,after:0,activity:'Watching',quiet:false,acting:false,face:null};
 return true;
}
function interrupt(q,order,append=false){
 if(!q.will||q.will.issuing)return;
 if(!append&&['HOLD','HALT'].includes(order.type)){
  q.will.quiet=true;q.will.acting=false;q.will.target=null;q.will.activity='Held by your order';
 }
}
function run(s,q,dt,api){
 const w=q.will;if(!w)return false;w.acting=false;w.face=null;
 if(w.quiet){w.activity='Held by your order';return false;}
 const d=settings[q.role];
 if(!live(q)||!d||q.travel||q.brokenFormation||!available(q,get(q))){
  w.post=null;w.target=null;w.suspect=null;
  w.activity=q.brokenFormation?'Regrouping':q.rout?'Routing':'Following your order';return false;
 }
 if(q.layerTag==='reserve'){
  w.post=null;w.target=null;w.activity='Reserve held';return false;
 }
 if(!w.post||w.post.node!==q.node||w.post.z!==q.z){
  w.post={x:q.x,y:q.y,z:q.z,node:q.node,face:q.face};
  w.target=null;w.suspect=null;w.after=s.time+.7;
 }
 const post=w.post, bow=q.role==='archers'&&q.ammo>0;
 const steady=q.formation==='pike'||q.formation==='square'||q.formation==='testudo'||q.formation==='guard';
 const leash=q.z!==0||q.role==='archers'?0:d.leash*(steady?.46:1);
 const range=q.role==='archers'?(bow?d.notice+(q.z===1?36:0):0):d.notice;
 const visible=(e,retaining=false)=>live(e)&&e.team!==q.team&&(!bow?e.z===q.z:true)&&
  distance(post,e)<=range+(retaining?10:0)&&api.visible(q,e,bow);
 let foe=w.target&&s.squads.find(e=>e.id===w.target);
 if(foe&&!visible(foe,true)){w.target=null;w.suspect=null;foe=null;}
 if(s.time>=w.after&&!foe){
  w.after=s.time+.65;
  const seen=s.squads.filter(e=>visible(e)).sort((a,b)=>distance(post,a)-distance(post,b)||a.id.localeCompare(b.id))[0];
  // Require the lead soldier to see the same threat twice; passing units don't pull a line off its post.
  if(seen&&seen.id===w.suspect){w.target=seen.id;foe=seen;}
  w.suspect=seen?.id||null;
 }
 if(foe){
  const angle=Math.atan2(foe.y-q.y,foe.x-q.x);
  const pathAngle=Math.atan2(foe.y-post.y,foe.x-post.x);
  const amount=Math.max(0,Math.min(leash,distance(post,foe)-d.stand));
  const goal={x:post.x+Math.cos(pathAngle)*amount,y:post.y+Math.sin(pathAngle)*amount,z:post.z};
  w.face=angle;w.acting=true;
  if(leash>0&&distance(q,goal)>2&&api.safe(post,goal))api.move(q,goal,dt,d.pace);
  w.activity=bow?'Covering nearby enemies':leash?'Meeting nearby threat':'Holding against nearby threat';
  return true;
 }
 if(distance(q,post)>2){
  w.activity='Returning to post';w.acting=true;w.face=Math.atan2(post.y-q.y,post.x-q.x);
  api.move(q,post,dt,.64);return true;
 }
 w.activity='Watching assigned post';return false;
}
function footprint(q){return q.will?.post?{...q.will.post,radius:q.z||q.role==='archers'?0:settings[q.role].leash*(['pike','square','testudo','guard'].includes(q.formation)?.46:1)}:null;}
// A standing order delegates a mission, but uses exactly the same native
// move/attack/hold orders as player clicks. No hidden targets or custom path.
const postures={cautious:{scan:74,chase:48,pace:.78,morale:30},
 balanced:{scan:108,chase:83,pace:1,morale:19},
 aggressive:{scan:154,chase:128,pace:1.08,morale:13}};
const missions=new Set(['hunt','objectives','guard']);
const close=(a,b,n)=>a&&b&&distance(a,b)<=n;
function configure(s,q,spec,api){
 if(!q||q.team!==s.playerTeam||s.mode==='ended'||!live(q)||!missions.has(spec?.mission)||
    !Object.hasOwn(postures,spec.posture))return false;
 const point=spec.point;
 if(point&&(!Number.isFinite(point.x)||!Number.isFinite(point.y)||!api.point(point,q)))return false;
 if(spec.objective&&spec.objective!=='next'&&!api.known(spec.objective))return false;
 if(get(q)?.willOrder)api.clear(q);
 const friends=[...new Set(Array.isArray(spec.group)?spec.group:[])].filter(id=>id!==q.id&&s.squads.some(a=>a.id===id&&a.team===q.team)).slice(0,16);
 q.will={mission:spec.mission,posture:spec.posture,objective:spec.objective||'next',point:point?{x:point.x,y:point.y}:null,
  group:friends,origin:{x:q.x,y:q.y,z:q.z},activity:'Ready to act',quiet:false,acting:false,target:null,after:0,signature:null};
 return true;
}
function runMission(s,q,api){
 const w=q.will;
 if(!w?.mission)return;
 w.target=null;w.acting=false;
 if(w.quiet){w.activity='Held by your order';return;}
 if(!live(q)||q.rout){w.activity='Routing';return;}
 if(q.travel){w.activity='Crossing with your squad';return;}
 if(q.inBuilding){w.activity='Garrisoned · order Leave cover to go';return;}
 const o=get(q);
 if(api.hasPlan(s,q)||o&&!o.willOrder&&o.type!=='HOLD'&&o.status!=='done'){
  w.activity='Following your order';w.signature=null;return;
 }
 const posture=postures[w.posture];
 const goal=w.mission==='objectives'?api.objective(s,q,w.objective):w.point?api.point(w.point,q):
  w.mission==='hunt'?api.sweep(s,q):{...w.origin,key:q.node,label:'assigned post'};
 const signature=(kind,t)=>kind+':'+(t?.id??[t?.key,t?.x,t?.y].join(':'));
 function issue(kind,target,activity){
  w.activity=activity;const sig=signature(kind,target);
  if(w.signature===sig&&get(q)?.willOrder&&!q.blocked)return;
  if(s.time<w.after&&kind!=='hold')return;
  w.after=s.time+.30;
  if(api.issue(s,q,kind,target,posture.pace))w.signature=sig;
 }
 if(q.layerTag==='reserve'){w.activity='Reserve held · release it first';return;}
 if(q.morale<posture.morale||q.brokenFormation){issue('hold',null,'Regrouping · cohesion or morale low');return;}
 const bow=q.role==='archers'&&q.ammo>0;
 const anchor=w.mission==='guard'?(goal||w.origin):q;
 const standing=w.mission==='guard'&&goal&&close(q,goal,15);
 const range=bow?Math.max(posture.scan,132):posture.scan;
 const defendRadius=w.posture==='aggressive'?65:w.posture==='cautious'?29:45;
 const candidates=s.squads.filter(e=>e.team!==q.team&&api.targetable(s,q,e,bow)&&close(q,e,range)&&
  (w.mission!=='guard'||close(anchor,e,bow?100:defendRadius))&&
  (w.mission==='hunt'||!goal||close(goal,e,posture.chase)||close(q,e,24)))
  .sort((a,b)=>distance(q,a)-distance(q,b)||a.id.localeCompare(b.id));
 const foe=candidates[0];
 const together=w.posture==='cautious'&&goal&&w.group.length>0;
 const lag=together&&s.squads.find(a=>w.group.includes(a.id)&&live(a)&&distance(a,q)>43&&
   distance(a,goal)>distance(q,goal)+29);
 // A cautious squad stops for its assigned rearward support, but still
 // meets enemies already on it. It does not wait on unrelated units.
 if(lag&&(!foe||!close(q,foe,bow?52:23))){
  issue('hold',null,'Waiting for '+lag.name);return;
 }
 if(foe){
  w.target=foe.id;w.acting=true;
  if(bow&&close(q,foe,125)||standing&&w.posture==='cautious'){
   // Native Hold still lets each soldier defend/shoot; don't chase out of cover.
   issue('hold',null,bow?'Firing from position':'Defending assigned post');return;
  }
  issue('attack',foe,'Engaging '+foe.name);return;
 }
 if(!goal){issue('hold',null,'No reachable assignment');return;}
 if(goal.blocked){issue('hold',null,goal.blocked);return;}
 if(!close(q,goal,w.mission==='guard'?12:10)||q.z!==goal.z){
  if(!api.reachable(s,q,goal)){issue('hold',null,'Waiting for a route to '+goal.label);return;}
  issue('move',goal,(w.mission==='hunt'?'Sweeping toward ':w.mission==='guard'?'Moving to guard ':'Advancing to ')+goal.label);
 }else{
  issue('hold',null,goal.wait||((w.mission==='hunt'?'Watching ':'Holding ')+goal.label));
 }
}
const api={set,configure,interrupt,run,runMission,footprint};
global.StoneWill=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
