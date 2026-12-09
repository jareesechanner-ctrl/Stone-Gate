/* Authored positions with common town-fight rules. No hardcoded routes or factions. */
(function(root){
'use strict';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const validPoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const A='blue', D='red';
const get=s=>s.groundTactics;
const list=(arr,defaults)=>Array.isArray(arr)?arr.filter(p=>p&&typeof p.id==='string'&&validPoint(p)).map(p=>({...defaults,...p})): [];
const alive=u=>u.hp>0;
const available=q=>q&&(q.units||[]).some(alive)&&!q.rout&&!q.travel&&!q.inBuilding;
const grounding=q=>q.z==null||q.z===0;
const inside=(value,center,r)=>d(value,center)<r;
const now=s=>Number.isFinite(s.time)?s.time:0;
const isPlaying=s=>!s.mode||s.mode==='battle';
const roleClear=q=>['swords','spears','infantry','scout','scouts'].includes(q.role);

function init(s,spec){
 if(!spec){s.groundTactics=null;return null;}
 const defender=spec.defender||D,attacker=spec.attacker||(defender===D?A:D);
 const routes=list(spec.routes,{radius:36,label:'Lane'});
 const know=()=>({routes:Object.create(null),barricades:Object.create(null),clouds:Object.create(null)});
 const g=s.groundTactics={defender,attacker,
  smokeSites:list(spec.smoke,{label:'Smoke position',radius:28,duration:10,warning:1.1,z:0}),
  barricadeSites:list(spec.barricades,{label:'Barricade position',radius:13,clearSeconds:3,mode:'slow',z:0}),
  fallbackSites:list(spec.fallback,{label:'Fallback position',radius:14,z:0}),
  routes,smokeCharges:clamp(spec.smokeCharges??2,0,6),barricadeCharges:clamp(spec.barricadeCharges??1,0,4),
  clouds:[],barricades:[],usedSmoke:Object.create(null),clearing:Object.create(null),fallbackOrders:Object.create(null),
  knowledge:{[defender]:know(),[attacker]:know()},notice:Object.create(null),clock:-Infinity,
  bot:spec.bot!==false,botLast:-Infinity,botFallback:Object.create(null)};
 // AI prepares a single authored site only if the map explicitly opts in.
 if(g.bot&&s.mode==='deploy'&&s.playerTeam&&s.playerTeam!==defender&&spec.aiBarricade){
  issue(s,defender,{type:'barricade',siteId:spec.aiBarricade});
 }
 return g;
}
function squad(s,id,team){return (s.squads||[]).find(q=>q.id===id&&q.team===team);}
const fail=reason=>({ok:false,reason});
const pass=(phase,info={})=>({ok:true,phase,...info});
function tell(s,g,team,msg,hooks){g.notice[team]=msg;if(team===s.playerTeam)hooks.say?.(msg);}
function siteOf(g,type,id){return g[type].find(p=>p.id===id);}
function sourceOf(g,id){return g.barricades.find(b=>b.id===id);}
function contactsSee(s,team,p,hooks,{cloud=false}={}){
 if(!hooks.visible)return false; // fail closed; the engine supplies terrain LOS
 // Visibility for the cloud's *surface* must not ask whether a target in its
 // opaque center is visible. The renderer can use the option to show its edge.
 return !!hooks.visible(team,p.x,p.y,{...p,cloudSurface:cloud});
}
function issue(s,team,order,hooks={}){
 const g=get(s),q=order?.squadId?squad(s,order.squadId,team):null;
 if(!g||!order||(team!==g.defender&&team!==g.attacker))return fail('Tactics are unavailable on this map.');
 if(s.mode==='ended')return fail('The battle is over.');
 if(order.type==='smoke'){
  const spec=siteOf(g,'smokeSites',order.siteId);
  if(team!==g.defender||!spec||!isPlaying(s))return fail('Choose a defender smoke position during battle.');
  if(!g.smokeCharges)return fail('No smoke screens remaining.');
  if(g.usedSmoke[spec.id])return fail('This smoke marker has already been used.');
  if(order.squadId!=null&&(!available(q)||!grounding(q)||d(q,spec)>75))return fail('That squad is too far from the smoke position.');
  g.smokeCharges--;g.usedSmoke[spec.id]=true;
  const start=now(s)+Math.max(.3,spec.warning),end=start+Math.max(2,spec.duration);
  g.clouds.push({...spec,x:spec.x,y:spec.y,start,end,baseRadius:spec.radius});
  tell(s,g,team,`Smoke marked at ${spec.label}.`,hooks);
  return pass('warning',{start,end});
 }
 if(order.type==='barricade'){
  const spec=siteOf(g,'barricadeSites',order.siteId);
  if(team!==g.defender||!spec||s.mode!=='deploy')return fail('Barricades can only be prepared during defender deployment.');
  if(!g.barricadeCharges)return fail('No barricades remaining.');
  if(sourceOf(g,spec.id))return fail('That position is already prepared.');
  g.barricadeCharges--;
  g.barricades.push({...spec,active:true,progress:0});
  if(spec.mode==='block')s.terrainVersion=(s.terrainVersion||0)+1;
  tell(s,g,team,`Barricade prepared at ${spec.label}.`,hooks);
  return pass('prepared');
 }
 if(order.type==='clear'){
  const b=sourceOf(g,order.siteId), knowledge=g.knowledge[team];
  // Don't distinguish a missing site from an unseen site for the opposing side.
  if(!b?.active||(team!==g.defender&&!knowledge.barricades[b.id]))return fail('No known active barricade here.');
  if(!isPlaying(s)||!available(q)||!grounding(q)||!roleClear(q))return fail('Select an available infantry or scout squad to clear this barricade.');
  if(b.team&&b.team===team)return fail('That barricade belongs to your side.');
  if(g.clearing[b.id]&&g.clearing[b.id].squadId!==q.id)return fail('Another squad is already clearing it.');
  if(g.clearing[b.id])return pass(g.clearing[b.id].phase);
  const reach=(b.radius||13)+10,at=d(q,b)<=reach;
  // Give the map provider an authored stand-off point and an optional nav key.
  if(!at){
   const source=b.approach||{x:b.x,y:b.y};let target=source;
   if(!b.approach){
    const len=Math.max(1,d(q,b));target={x:b.x+(q.x-b.x)*(reach-3)/len,y:b.y+(q.y-b.y)*(reach-3)/len};
   }
   if(hooks.move?.(q,target.x,target.y,{...b,...target})!==true)return fail('No clear approach for the selected squad.');
  }else if(hooks.hold&&hooks.hold(q)!==true)return fail('The selected squad cannot hold here.');
  const token=Array.isArray(q.orders)?q.orders[0]||null:null;
  g.clearing[b.id]={squadId:q.id,team,phase:at?'clearing':'approaching',since:now(s),token};
  tell(s,g,team,at?`Clearing ${b.label}.`:`Moving to clear ${b.label}.`,hooks);
  return pass(at?'clearing':'approaching');
 }
 if(order.type==='fallback'){
  const p=siteOf(g,'fallbackSites',order.siteId);
  if(team!==g.defender||!p||!isPlaying(s)||!available(q)||!grounding(q))return fail('Choose an available defender and a fallback post.');
  if(hooks.move?.(q,p.x,p.y,p)!==true)return fail('The squad cannot reach that fallback post.');
  g.fallbackOrders[q.id]={id:p.id,team,token:Array.isArray(q.orders)?q.orders[0]||null:null,since:now(s)};
  tell(s,g,team,`${q.name||'Squad'} falling back to ${p.label}.`,hooks);
  return pass('withdrawing');
 }
 return fail('Unknown ground tactic.');
}

function segmentDistance(a,b,c){
 const x=b.x-a.x,y=b.y-a.y,mag=x*x+y*y;
 const k=mag?clamp(((c.x-a.x)*x+(c.y-a.y)*y)/mag,0,1):0;
 return Math.hypot(a.x+x*k-c.x,a.y+y*k-c.y);
}
function radius(c,t){
 const age=t-c.start;
 return age<0||t>=c.end?0:c.baseRadius*clamp(Math.min(age/.85,(c.end-t)/1.6),.12,1);
}
function blocksSight(s,a,b){
 const g=get(s),t=now(s);
 if(!g||!validPoint(a)||!validPoint(b)||d(a,b)<8)return false;
 if((a.z??0)>0&&(b.z??0)>0)return false;
 return g.clouds.some(c=>{
  const r=radius(c,t);
  return r>5&&segmentDistance(a,b,c)<r;
 });
}
function effects(s,q){
 const g=get(s),t=now(s);
 if(!g||!validPoint(q)||!grounding(q))return {smoke:false,known:true,barricade:null,pace:1,reason:null};
 const smoke=g.clouds.some(c=>radius(c,t)>5&&inside(q,c,radius(c,t)));
 const known=q.team===g.defender||g.routes.some(p=>g.knowledge[q.team]?.routes[p.id]&&inside(q,p,p.radius));
 const b=q.team===g.defender?null:g.barricades.find(b=>b.active&&inside(q,b,b.radius+5));
 const pace=Math.min(smoke&&!known&&!q.forceThroughSmoke ? .68 : 1,b?.mode==='slow' ? .62 : 1);
 return {smoke,known,barricade:b?.id??null,pace,reason:b?'Barricade ahead':smoke&&!known?'Unscouted smoke':null};
}
const pace=(s,q)=>effects(s,q).pace;
function blocksMove(s,q,from,to){
 const g=get(s);
 if(!g||!q||!grounding(q)||q.team===g.defender||!validPoint(from)||!validPoint(to))return false;
 return g.barricades.some(b=>b.active&&b.mode==='block'&&d(to,b)<d(from,b)-.005&&segmentDistance(from,to,b)<b.radius);
}

function clock(s,g,dt,hooks){
 const t=now(s);if(t===g.clock)return;
 const dir=typeof hooks.wind==='function'?hooks.wind(s):hooks.wind;
 const x=clamp(Number(dir?.x)||0,-18,18),y=clamp(Number(dir?.y)||0,-18,18);
 for(const c of g.clouds)if(t>=c.start&&t<c.end){c.x+=x*dt;c.y+=y*dt;}
 g.clouds=g.clouds.filter(c=>t<c.end);
 g.clock=t;
}
function observe(s,g,hooks){
 const t=now(s);
 const team=g.attacker,k=g.knowledge[team];
 for(const route of g.routes){
  // Visually clear routes stay learned; entry into a cloud is not a scouting success.
  const seen=contactsSee(s,team,route,hooks);
  const live=(s.squads||[]).some(q=>q.team===team&&available(q)&&grounding(q)&&inside(q,route,route.radius)&&!blocksSight(s,q,route)&&(inside(q,route,9)||seen));
  if(live||(route.revealFromSight&&seen))k.routes[route.id]={seenAt:t};
 }
 for(const b of g.barricades){
  if(contactsSee(s,team,b,hooks))k.barricades[b.id]={seenAt:t,active:!!b.active};
 }
 for(const c of g.clouds){
  if(contactsSee(s,team,c,hooks,{cloud:true}))k.clouds[c.id]=t;
 }
}
function tickTasks(s,g,dt,hooks){
 for(const [id,job] of Object.entries(g.clearing)){
  const b=sourceOf(g,id),q=squad(s,job.squadId,job.team);
  const command=Array.isArray(q?.orders)?q.orders[0]||null:null;
  if(!available(q)||!b?.active||!grounding(q)||(job.token&&command!==job.token)||now(s)-job.since>26){
   delete g.clearing[id];continue;
  }
  if(d(q,b)>b.radius+10){if(job.phase==='clearing')delete g.clearing[id];continue;}
  if(job.phase==='approaching'){
   if(hooks.hold&&hooks.hold(q)!==true)continue;
   job.phase='clearing';job.token=Array.isArray(q.orders)?q.orders[0]||null:null;
   tell(s,g,job.team,`Clearing ${b.label}.`,hooks);
  }
  if(q.contactRead?.engaged||q.engaged)continue;
  b.progress=clamp(b.progress+dt/Math.max(.5,b.clearSeconds),0,1);
  if(b.progress>=1){
   b.active=false;
   if(g.knowledge[job.team]?.barricades[id])g.knowledge[job.team].barricades[id]={seenAt:now(s),active:false};
   if(b.mode==='block')s.terrainVersion=(s.terrainVersion||0)+1;
   delete g.clearing[id];
   tell(s,g,job.team,`${b.label} cleared. The lane is open.`,hooks);
  }
 }
 for(const [id,job] of Object.entries(g.fallbackOrders)){
  const q=squad(s,id,job.team),p=siteOf(g,'fallbackSites',job.id);
  const command=Array.isArray(q?.orders)?q.orders[0]||null:null;
  if(!available(q)||!p||(job.token&&command!==job.token)||now(s)-job.since>36){
   delete g.fallbackOrders[id];continue;
  }
  if(inside(q,p,p.radius)){
   hooks.hold?.(q);delete g.fallbackOrders[id];
   tell(s,g,job.team,`${q.name||'Squad'} holds the fallback post at ${p.label}.`,hooks);
  }
 }
}
function rival(s,g,hooks){
 const t=now(s);
 if(!g.bot||!s.playerTeam||t-g.botLast<1.25)return;
 g.botLast=t;
 const team=s.playerTeam===g.defender?g.attacker:g.defender;
 const live=(s.squads||[]).filter(available);
 if(team===g.defender){
  for(const p of g.smokeSites){
   if(!g.smokeCharges)break;
   const threat=live.find(q=>q.team===g.attacker&&grounding(q)&&inside(q,p,p.radius+14)&&contactsSee(s,team,q,hooks));
   const friend=live.find(q=>q.team===team&&grounding(q)&&inside(q,p,p.radius+25));
   if(threat&&friend&&issue(s,team,{type:'smoke',siteId:p.id,squadId:friend.id},hooks).ok)break;
  }
  for(const p of g.fallbackSites){
   const q=live.find(q=>q.team===team&&grounding(q)&&!g.botFallback[q.id]&&!q.townBlock&&q.contactRead?.engaged&&q.morale<38&&q.morale>15&&d(q,p)>p.radius+10&&d(q,p)<100
    &&live.some(e=>e.team!==team&&d(e,q)<35&&contactsSee(s,team,e,hooks)));
   if(q&&issue(s,team,{type:'fallback',siteId:p.id,squadId:q.id},hooks).ok){g.botFallback[q.id]=true;break;}
  }
 }else{
  for(const b of g.barricades){
   if(!b.active||!g.knowledge[team].barricades[b.id]||g.clearing[b.id])continue;
   const q=live.find(q=>q.team===team&&grounding(q)&&roleClear(q)&&!q.contactRead?.engaged&&inside(q,b,b.radius+22));
   if(q&&issue(s,team,{type:'clear',siteId:b.id,squadId:q.id},hooks).ok)break;
  }
 }
}
function tick(s,dt,hooks={}){
 const g=get(s);if(!g||!isPlaying(s)||g.clock===now(s))return;
 const step=clamp(Number(dt)||0,0,.1);
 clock(s,g,step,hooks);observe(s,g,hooks);tickTasks(s,g,step,hooks);rival(s,g,hooks);
}
function view(s,team,hooks={}){
 const g=get(s);if(!g||(team!==g.defender&&team!==g.attacker))return {enabled:false,clouds:[],barricades:[],routes:[],clearing:[]};
 const def=team===g.defender,k=g.knowledge[team],t=now(s);
 const clouds=g.clouds.filter(c=>def||t-c.start>=0&&((t-(k.clouds[c.id]??-Infinity))<2||contactsSee(s,team,c,hooks,{cloud:true})))
  .map(c=>({id:c.id,label:c.label,x:c.x,y:c.y,radius:radius(c,t)||c.baseRadius,phase:t<c.start?'warning':'smoke',remaining:Math.max(0,(t<c.start?c.start:c.end)-t)}));
 const barricades=g.barricades.filter(b=>def||k.barricades[b.id]).map(b=>{
  const seen=k.barricades[b.id];const ownJob=g.clearing[b.id]?.team===team;
  return {id:b.id,label:b.label,x:b.x,y:b.y,radius:b.radius,mode:b.mode,active:def||ownJob?b.active:seen.active,
   progress:def||ownJob?b.progress:null,lastSeen:def?t:seen.seenAt};
 });
 return {enabled:true,smokeCharges:def?g.smokeCharges:null,barricadeCharges:def?g.barricadeCharges:null,
  smokeSites:def?g.smokeSites:[],barricadeSites:def?g.barricadeSites:[],fallbackSites:def?g.fallbackSites:[],
  clouds,barricades,routes:g.routes.filter(p=>def||k.routes[p.id]).map(p=>({...p,lastSeen:def?t:k.routes[p.id].seenAt})),
  clearing:Object.entries(g.clearing).filter(([,j])=>j.team===team).map(([siteId,j])=>({siteId,squadId:j.squadId,phase:j.phase})),
  notice:g.notice[team]||null};
}
const api={init,issue,tick,view,blocksSight,blocksMove,pace,effects};
root.RiverGround=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
