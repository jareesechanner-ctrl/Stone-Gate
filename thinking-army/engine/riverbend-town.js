(function(root){
'use strict';
const map=root.StoneMap||require('./riverbend-data.js');
const geo=root.RiverGeometry||require('./riverbend-geometry.js');
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const init=s=>{
 s.buildings=map.townBuildings.map(spec=>({...spec,hp:spec.maxHp,garrison:null,revealedUntil:0,burnUntil:0,pos:{x:spec.x+spec.w/2,y:spec.y+spec.h/2}}));
};
const at=(s,id)=>s.buildings?.find(b=>b.id===id);
const live=b=>!!b&&b.hp>0;
const count=q=>q.units.filter(u=>u.hp>0).length;
function relocate(q,p,z=0){q.x=p.x;q.y=p.y;q.z=z;for(const [i,u] of q.units.entries()){
 u.x=p.x+(i%4-1.5)*2.5;u.y=p.y+Math.floor(i/4)*2;u.z=z;
}}
function enter(s,q,id,say){
 const b=at(s,id);
 if(!live(b)||b.burnUntil>s.time||b.garrison||q.inBuilding||q.role!=='archers'||q.rout||!count(q)||dist(q,b.door)>10||q.z!==0)return false;
 b.garrison=q.id;q.inBuilding=id;q.nextWindowShot=s.time+.45;q.townPlan=null;
 relocate(q,b.pos);q.orders=[];q.path=[];q.sig=null;q.moving=false;
 if(q.team===s.playerTeam)say(q.name+' takes cover in '+b.name+'.');
 return true;
}
function leave(s,q,say,announce=true){
 const b=at(s,q?.inBuilding);if(!b)return false;
 q.inBuilding=null;b.garrison=null;q.node=b.node;q.sig=null;q.stairTrace=null;q.stairWidth=0;q.stairActive=false;
 relocate(q,b.door);
 if(announce&&q.team===s.playerTeam)say(q.name+' leaves '+b.name+'.');
 return true;
}
function target(s,id){const b=at(s,id);return b&&{...b,x:b.pos.x,y:b.pos.y,marked:true};}
function line(s,q,b){
 const src=at(s,q.inBuilding);return geo.reach(s,src?{...src.door,z:0}:q,{x:b.x,y:b.y,z:0},true,src?.id,b.id);
}
function canSee(s,q,e){
 const src=at(s,q.inBuilding);
 const hidden=at(s,e.inBuilding);
 if(hidden&&hidden.revealedUntil<=s.time)return false;
 return geo.reach(s,src?{...src.door,z:0}:q,e,true,src?.id,hidden?.id);
}
function visible(s,q){
 if(q.team===s.playerTeam)return true;
 // Revealing a garrison lights its house marker, not the individual hidden figures.
 return !q.inBuilding;
}
function hurt(s,b,n,kind,team,api){
 if(!live(b)||!(n>0))return false;
 b.hp=Math.max(0,b.hp-n);
 if(kind==='fire'||kind==='fire-arrow'){
  const factor=api.weather?.fire(s,b.pos.x,b.pos.y,{sheltered:!!b.sheltered})?.ignite??1;
  b.burnUntil=Math.max(b.burnUntil,s.time+5*factor);b.ignitedBy=team;
 }
 if(b.hp===0){
  b.burnUntil=0;s.terrainVersion=(s.terrainVersion||0)+1;
  const q=s.squads.find(a=>a.id===b.garrison);
  if(q){for(const u of q.units)if(u.hp>0)api.hit(s,q,u,12);leave(s,q,api.say,false);q.townUntil=0;q.reformUntil=s.time+1.4;}
  api.say(b.name+' collapses.'+(q?' The garrison is forced out.':' Its cover is gone.'));
 }
 return true;
}
function tick(s,dt,api){
 for(const b of s.buildings||[]){
  if(!live(b))continue;
  if(b.burnUntil>s.time){
   const f=api.weather?.fire(s,b.pos.x,b.pos.y,{sheltered:!!b.sheltered})?.burn??1;
   hurt(s,b,dt*7*f,'burn',b.ignitedBy,api);
   // Spread only between authored destructible roofs with a clear, downwind path.
   // Accumulation on simulation time keeps rain and pause deterministic.
   if(api.weather&&live(b)){
    const wind=api.weather.status(s).wind,speed=Math.hypot(wind.x,wind.y);
    if(speed>.18)for(const other of s.buildings){
     if(other===b||!live(other)||other.burnUntil>s.time||other.fireSpreadAt>s.time)continue;
     const dx=other.pos.x-b.pos.x,dy=other.pos.y-b.pos.y,gap=Math.hypot(dx,dy);
     if(gap>109||gap<1||(dx*wind.x+dy*wind.y)/(gap*speed)<.57)continue;
     if(!geo.reach(s,{...b.pos,z:0},{...other.pos,z:0},true,b.id,other.id))continue;
     const factor=api.weather.fire(s,other.pos.x,other.pos.y,{sheltered:!!other.sheltered}).spread;
     other.embers=(other.embers||0)+dt*speed*factor;
     if(other.embers>=1.55){
      other.embers=0;other.fireSpreadAt=s.time+14;
      hurt(s,other,2,'fire',b.ignitedBy,api);api.say('Fire spreads to '+other.name+'.');
     }
    }
   }
  }else if(b.embers)b.embers=Math.max(0,b.embers-dt*.03);
  if(!live(b)||!b.garrison)continue;
  const q=s.squads.find(a=>a.id===b.garrison);
  if(!q||!count(q)){b.garrison=null;continue;}
  if(q.rout){leave(s,q,api.say,false);continue;}
  if(s.time<q.nextWindowShot||!q.ammo||s.townAmbush?.plan?.bow===q.id&&!s.townAmbush.plan.spring)continue;
  // Soldiers in cover observe actual units from the doorway, not queued orders.
  let victim=null;
  for(const e of s.squads)if(e.team!==q.team&&!e.inBuilding&&e.z===0&&count(e)&&dist(e,b.door)<111&&(!api.smoke||!api.smoke.blocksSight(s,{...b.door,z:0},e))&&canSee(s,q,e)){
   if(!victim||dist(e,b.door)<dist(victim,b.door))victim=e;
  }
  if(!victim)continue;
  const shooting=Math.min(3,Math.ceil(count(q)/4),q.ammo);
  if(!shooting)continue;
  q.ammo-=shooting;q.nextWindowShot=s.time+.94;q.contactAt=s.time;b.revealedUntil=s.time+3.5;
  if(!b.announced){b.announced=true;api.say('Arrows from '+b.name+' reveal a garrison.');}
  const ranks=victim.units.filter(u=>u.hp>0).sort((a,z)=>dist(a,b.door)-dist(z,b.door));
  for(let i=0;i<shooting&&i<ranks.length;i++){
   const u=ranks[i];s.projectiles.push({x:b.door.x,y:b.door.y,z:0,tx:u.x,ty:u.y,tz:0,v:u,opp:victim,time:0,life:.27+i*.05,amount:6.5,flank:false});
  }
 }
}
function blocking(s,q,to){
 if(!to||q.z!==0||q.rout)return false;
 for(const site of Object.values(map.townAmbush)){
  const [x,y]=map.nodes[site.block],p={x,y};
  if(dist(q,p)>35||dist(q,p)<1||dist(to,p)>dist(q,p)-.25)continue;
  if(s.squads.some(a=>a.team!==q.team&&a.node===site.block&&a.z===0&&!a.rout&&!a.inBuilding&&a.role!=='archers'&&a.role!=='cavalry'&&dist(a,p)<12&&count(a)>=4&&(a.formation==='guard'||a.formation==='pike')&&a.townBlock)){
   if(dist(q,p)<24&&dist(to,p)<dist(q,p))return true;
  }
 }
 return false;
}
const api={init,at,enter,leave,target,line,canSee,visible,hurt,tick,blocking};
root.RiverTown=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
