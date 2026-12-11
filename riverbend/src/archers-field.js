/* Gate Ward field orders for bows. Native Riverbend still owns line-of-sight,
   friendly lanes, facing, damage, projectile flight, ammunition and cooldowns. */
(function(root){
'use strict';
const B=root.StoneBattle,C=root.StoneConfig,G=root.RiverGeometry;
const names={'archer-aim':'aim','archer-volley':'volley','archer-skirmish':'skirmish','archer-hold':'hold'};
const labels={free:'Loose fire',aim:'Aimed fire',skirmish:'Skirmish',hold:'Hold fire'};
const aimByUnit=new WeakMap();
const usable=(m,q)=>['field','siege'].includes(m?.scenario)&&m.policy==='reactive'&&q?.role==='archers';
const live=(s,u)=>u.hp>0&&!(u.downUntil>s.time)&&!u.fall;
const active=q=>q.orders?.[0];
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const facing=(from,to,angle=from.angle)=>Math.abs(delta(Math.atan2(to.y-from.y,to.x-from.x),angle))<=C.facing.arc;
const groundTarget=(s,q,e)=>e.team!==q.team&&!e.rout&&!e.inBuilding&&e.z===q.z&&B.count(e)>0;
function friendBlocks(u,v,friends){
 const dx=v.x-u.x,dy=v.y-u.y, dd=dx*dx+dy*dy;
 if(dd<.01)return true;
 return friends.some(w=>{
  if(w===u||w.hp<=0||w.z!==u.z)return false;
  const ax=w.x-u.x,ay=w.y-u.y,t=(ax*dx+ay*dy)/dd;
  return t>.06&&t<.42&&Math.hypot(ax,ay)<35&&(ax-t*dx)**2+(ay-t*dy)**2<3.2**2;
 });
}
function candidates(m,q,v,api){
 const s=m.s,allies=s.squads.filter(a=>a.team===q.team&&!a.inBuilding).flatMap(a=>a.units);
 return q.units.flatMap(u=>{
  if(!live(s,u)||u.cd>.45||u.z!==q.z)return [];
  const range=(u.z===1?C.ranged.wallRange:C.ranged.range)+(active(q)?.type==='ATTACK'?C.ranged.ordered:0);
  const target=v.units.filter(k=>live(s,k)&&api.dist(u,k)<=range&&facing(u,k,u.angle??q.face)&&G.reach(s,u,k,true)&&!friendBlocks(u,k,allies))
    .sort((a,b)=>api.dist(u,a)-api.dist(u,b))[0];
  return target?[[u,target]]:[];
 });
}
function startVolley(m,q,api,requested){
 const s=m.s, min=Math.min(C.ability.volley.minAmmo,Math.max(2,B.count(q)));
 if(q.bowVolley||B.count(q)<2||s.time<(q.bowVolleyAgain??0)||q.ammo<min)return false;
 q.bowVolley={stage:'waiting',at:s.time,deadline:s.time+3.5,requested};
 if(requested)api.story(m,q,null,q.name+' queues a volley and waits for clear shots.','archer-volley-queued',0);
 return true;
}
function clearAim(q){for(const u of q.units)aimByUnit.delete(u);}
function command(m,q,action,api){
 if(!usable(m,q)||m.scenario!=='siege'&&q.team!=='blue'||!api.available(q)||m.done||!Object.hasOwn(names,action))return false;
 const type=names[action];
 if(type==='volley')return startVolley(m,q,api,true);
 q.archerStyle=type;q.archerManual=true;
 delete q.bowVolley;q.volleyUntil=0;clearAim(q);
 api.story(m,q,null,q.name+' takes up '+labels[type].toLowerCase()+'.','archer-style',0);
 return true;
}
function ownsOrder(m,q){
 return usable(m,q)&&q.archerFallbackUntil>m.s.time&&active(q)?.type==='RETREAT'&&active(q).status!=='done';
}
function fallback(m,q,enemy,api){
 const s=m.s;
 if((m.scenario==='field'&&!api.mayFallback?.(m,q))||q.archerStyle!=='skirmish'||q.bowVolley||q.playerUntil>s.time||q.regroup||q.pursuit||q.brokenFormation||q.travel||q.inBuilding||ownsOrder(m,q)||
    s.time<(q.archerFallAgain??0)||!enemy||api.dist(q,enemy)>52||enemy.role==='archers')return false;
 const D=(p)=>api.dist(p,enemy);
 const [dx,dy]=api.norm(q.x-enemy.x,q.y-enemy.y);
 const screen=s.squads.filter(a=>a!==q&&a.team===q.team&&a.z===q.z&&!a.inBuilding&&!a.travel&&!a.brokenFormation&&
    ['swords','spears'].includes(a.role)&&api.available(a)&&api.dist(q,a)<105);
 const protectedSpots=screen.map(a=>{
  const [sx,sy]=api.norm(a.x-enemy.x,a.y-enemy.y);
  return {p:api.point(a.x+sx*22,a.y+sy*22,api.look(q,enemy)),screen:true};
 });
 const spots=[...protectedSpots,...[0,.6,-.6].map(a=>{
  const fx=dx*Math.cos(a)-dy*Math.sin(a),fy=dx*Math.sin(a)+dy*Math.cos(a);
  return {p:api.point(q.x+fx*34,q.y+fy*34,api.look(q,enemy)),screen:false};
 })].filter(({p})=>D(p)>D(q)+9&&api.dist(q,p)>12&&
    [.25,.5,.75,1].every(k=>!G.obstructed(s,q,q.x+(p.x-q.x)*k,q.y+(p.y-q.y)*k))&&
    s.squads.every(e=>!groundTarget(s,q,e)||api.dist(p,e)>18));
 spots.sort((a,b)=>Number(b.screen)-Number(a.screen)||D(b.p)-D(a.p));
 const best=spots[0];if(!best)return false;
 if(!api.issue(m,q,'RETREAT',best.p,q.name+(best.screen?' slips behind friendly infantry.':' opens space from a close threat.'),'archer-skirmish'))return false;
 q.archerFallbackUntil=s.time+2.6;q.archerFallAgain=s.time+4.5;
 return true;
}
function tick(m,api){
 const s=m.s;
 for(const q of s.squads){
  if(!usable(m,q)||!api.available(q))continue;
  if(q.rout||q.regroup||q.brokenFormation||q.travel||q.inBuilding){
   if(q.bowVolley){delete q.bowVolley;q.volleyUntil=0;clearAim(q);}
   continue;
  }
  const close=s.squads.filter(e=>groundTarget(s,q,e)&&api.dist(q,e)<C.ranged.range+14&&G.reach(s,q,e,true)&&
    (m.scenario!=='field'||e.units.some(u=>live(s,u)&&G.visible(s,e,u,q.team))))
    .sort((a,b)=>api.dist(q,a)-api.dist(q,b));
  const threat=close.find(e=>e.role!=='archers');
  if(fallback(m,q,threat,api))continue;
  if(!q.bowVolley&&!q.archerManual&&!(q.playerUntil>s.time)&&!q.moving&&q.ammo>=14&&close[0]&&api.dist(q,close[0])>57&&api.dist(q,close[0])<130&&
     s.time>=(q.bowVolleyAgain??2)&&s.time>=(q.nextVolleyCheck??0)){
   q.nextVolleyCheck=s.time+.45;
   if(candidates(m,q,close[0],api).length>=Math.min(4,Math.ceil(B.count(q)/2)))startVolley(m,q,api,false);
  }
  const v=q.bowVolley;if(!v)continue;
  if(v.stage==='waiting'){
   const target=close.find(e=>api.dist(q,e)>23);
   const ready=target&&!q.moving?candidates(m,q,target,api):[];
   if(q.ammo>=2&&ready.length>=Math.min(3,Math.max(2,Math.ceil(B.count(q)/2)))){
    v.stage='draw';v.target=target;v.opens=s.time+.50;v.closes=v.opens+.23;
    v.ready=new Set(ready.map(([u])=>u));v.shots=new Set();
    for(const [u,k] of ready)aimByUnit.set(u,{start:s.time,until:v.opens,angle:api.look(u,k),q});
    api.story(m,q,null,q.name+' draws together on '+target.name+'.','archer-volley-draw',0);
   }else if(s.time>=v.deadline){
    delete q.bowVolley;clearAim(q);
    if(v.requested)api.story(m,q,null,q.name+' cancels the volley: no clear firing line.','archer-volley-cancel',0);
   }
  }else if(!groundTarget(s,q,v.target)||q.moving||s.time>=v.closes){
   if(v.shots.size){
    q.bowVolleyAgain=s.time+C.ability.volley.again;
    if(v.shots.size>1)api.story(m,q,null,q.name+' completes the volley: '+v.shots.size+' arrows released.','archer-volley-release',0);
    else api.story(m,q,null,q.name+' releases one arrow before the volley breaks up.','archer-volley-partial',0);
   }else if(v.requested)api.story(m,q,null,q.name+' lowers bows without spending arrows.','archer-volley-cancel',0);
   delete q.bowVolley;q.volleyUntil=0;clearAim(q);
  }else if(s.time>=v.opens){
   v.stage='release';q.volleyUntil=v.closes;
  }
 }
}
function allowShot(m,q,u,e){
 if(!usable(m,q))return true;
 const v=q.bowVolley;
 if(!v)return q.archerStyle!=='hold';
 return v.stage==='release'&&m.s.time<=v.closes&&v.ready.has(u)&&!v.shots.has(u)&&e.q===v.target;
}
function release(m,q,u){return usable(m,q)&&q.bowVolley?.stage==='release'&&q.bowVolley.ready.has(u);}
function prepare(m,q,u,opponent,target){
 if(!usable(m,q))return null;
 if(release(m,q,u))return {id:'volley',recovery:1};
 if(q.archerStyle!=='aim')return null;
 const s=m.s, previous=aimByUnit.get(u);
 if(previous?.target===target&&target.hp>0&&s.time<=previous.until+.36){
  if(s.time<previous.until)return {id:'aimed',wait:previous.until-s.time};
  return {id:'aimed',recovery:1.08};
 }
 const until=s.time+.23;
 aimByUnit.set(u,{target,start:s.time,until,angle:Math.atan2(target.y-u.y,target.x-u.x),q});
 return {id:'aimed',wait:until-s.time};
}
function fire(m,q,u,e){
 if(!usable(m,q))return;
 const v=q.bowVolley;
 if(v?.stage==='release'&&e.q===v.target&&v.ready.has(u))v.shots.add(u);
 aimByUnit.delete(u);
}
function aimPose(u,t){
 const a=aimByUnit.get(u);
 return a&&a.start<=t&&t<a.until&&u.hp>0?a:null;
}
function read(m,q){
 if(!usable(m,q))return null;
 const v=q.bowVolley,s=m.s;
 return {title:v?{waiting:'Volley queued · waiting for lanes',draw:'Volley · drawing together',release:'Volley · releasing'}[v.stage]:
   (labels[q.archerStyle]??labels.free),ammo:q.ammo,cooldown:Math.max(0,(q.bowVolleyAgain??0)-s.time),busy:!!v,skirmishing:ownsOrder(m,q)};
}
root.FieldArchers={command,tick,allowShot,release,prepare,fire,aimPose,ownsOrder,read};
})(typeof window==='undefined'?globalThis:window);
