/* Fictional battle movement: capped deterministic steering, never bypasses map collision. */
(function(root){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mag=(x,y)=>Math.hypot(x,y);
const unit=(x,y)=>{const d=mag(x,y)||1;return {x:x/d,y:y/d};};
const heading=(a,b)=>Math.cos(a)*b.x+Math.sin(a)*b.y;
function groundHeight(p){if(p.z===1)return 1;if(p.x>=587&&p.x<=794&&p.y>=90&&p.y<249)return .55;if(p.x>603&&p.x<633&&p.y>249&&p.y<354)return .55*(354-p.y)/105;return 0;}
function hill(a,b){return clamp(1+(groundHeight(a)-groundHeight(b))*.22,.78,1.22);}
// One lightweight snapshot per simulation tick, shared by both sides. Read positions
// before individual updates so soldier order does not change what counts as traffic.
const trafficFrames=new WeakMap(), CELL=28;
function trafficFrame(s){
 const found=trafficFrames.get(s);if(found?.time===s.time)return found.buckets;
 const buckets=new Map();
 for(const q of s.squads)if(!q.inBuilding&&!q.travel&&!q.rout)
  for(const u of q.units)if(u.hp>0){
   const key=Math.floor(u.x/CELL)+':'+Math.floor(u.y/CELL);
   if(!buckets.has(key))buckets.set(key,[]);
   buckets.get(key).push({q,x:u.x,y:u.y,z:u.z,vx:u.vx||0,vy:u.vy||0});
  }
 trafficFrames.set(s,{time:s.time,buckets});return buckets;
}
function traffic(s,q,u,dir,blocked){
 const clear={dir,pace:1};
 if(!q.moving||q.stairActive||q.narrowHop||q.rout||q.contactRead?.engaged)return clear;
 const nearby=[], buckets=trafficFrame(s),ix=Math.floor(u.x/CELL),iy=Math.floor(u.y/CELL);
 for(let i=ix-1;i<=ix+1;i++)for(let j=iy-1;j<=iy+1;j++)
  for(const a of buckets.get(i+':'+j)||[]){
   if(a.q===q||a.q.team!==q.team||a.z!==u.z)continue;
   const dx=a.x-u.x,dy=a.y-u.y,along=dir.x*dx+dir.y*dy;
   if(along>-2&&along<27&&Math.abs(dir.x*dy-dir.y*dx)<15)nearby.push(a);
  }
 if(!nearby.length)return clear;
 const lanes=[0,.40,.72,-.40,-.72], clearance=q.role==='cavalry'?7:5.5;
 let best=null;
 for(const turn of lanes){
  const h=unit(dir.x-dir.y*turn,dir.y+dir.x*turn);
  let score=Math.abs(turn)*.23, nearest=Infinity;
  for(const look of [4,8,13]){
   const x=u.x+h.x*look,y=u.y+h.y*look;
   if(blocked(x,y)){score=Infinity;break;}
   for(const a of nearby){
    const lead=a.q.moving?look*.018:0;
    const gap=mag(x-a.x-a.vx*lead,y-a.y-a.vy*lead);
    nearest=Math.min(nearest,gap);
    score+=Math.max(0,clearance+2-gap)*.18;
   }
  }
  if(!best||score<best.score)best={dir:h,score,nearest};
 }
 if(!Number.isFinite(best.score))return {dir,pace:.45};
 // Slow down instead of repeatedly trying to squeeze past a packed friendly line.
 return {dir:best.dir,pace:clamp((best.nearest+1)/(clearance+1),.28,1)};
}
function walk(s,q,u,aim,dt,speed,opts){
 const dx=aim.x-u.x,dy=aim.y-u.y,d=mag(dx,dy),stop=d<.09;
 if(stop&&!(u.skidUntil>s.time)){u.vx=0;u.vy=0;return {x:u.x,y:u.y,step:0};}
 if(u.downUntil>s.time&&!(u.skidUntil>s.time)){u.vx=0;u.vy=0;return {x:u.x,y:u.y,step:0};}
 let dir=unit(dx,dy);
 const blocked=opts.blocked,look=Math.min(17,d);
 const clear=(x,y,len)=>{for(let a=2;a<len;a+=2)if(blocked(u.x+x*a,u.y+y*a))return false;return !blocked(u.x+x*len,u.y+y*len);};
 if(opts.flow&&look>1&&!clear(dir.x,dir.y,look)){
  const alt=opts.flow(u.x,u.y,aim.x,aim.y);if(alt)dir=unit(alt.x,alt.y);
 }
 const lane=opts.free&&!opts.pursuit&&d>8?traffic(s,q,u,dir,blocked):{dir,pace:1};
 dir=lane.dir;
 const close=opts.engaged&&!opts.pursuit;
 let cap=speed*(close?(opts.withdraw?.58:.43):lane.pace);
 const gait=opts.field;
 if(gait){
  cap*=gait.pace;
  // Arrival is gradual and varies by soldier so the whole rank doesn't stop on one tick.
  if(!q.moving||d<gait.arrival)cap=Math.min(cap,d*(3.4+gait.pace));
 }
 const alpha=1-Math.exp(-dt*(close?19:opts.pursuit?10:gait?8+gait.pace*3:13));
 let vx=(u.vx||0)+(dir.x*cap-(u.vx||0))*alpha,vy=(u.vy||0)+(dir.y*cap-(u.vy||0))*alpha;
 if(!gait&&(!opts.free&&!opts.pursuit||d<3)){vx=dir.x*cap;vy=dir.y*cap;}
 // A safe sampled direction can still be spoiled by last tick's velocity.
 // Bleed that carry at a wall instead of spending multiple ticks sliding into it.
 const carry=unit(vx,vy);
 if(opts.free&&d>3&&!clear(carry.x,carry.y,Math.min(5,d))&&clear(dir.x,dir.y,Math.min(5,d))){
  vx=dir.x*Math.min(cap,mag(vx,vy));vy=dir.y*Math.min(cap,mag(vx,vy));
 }
 u.vx=vx;u.vy=vy;
 const skid=u.skidUntil>s.time;
 const linger=skid?clamp((u.skidUntil-s.time)/.48,0,1):0;
 let x=u.x+vx*dt,y=u.y+vy*dt;
 if(d<=mag(vx,vy)*dt&&heading(Math.atan2(dy,dx),unit(vx,vy))>.94){x=aim.x;y=aim.y;}
 if(linger){x+=(u.skidX||0)*linger*dt;y+=(u.skidY||0)*linger*dt;}
 return {x,y,step:mag(x-u.x,y-u.y)};
}
// Game-space clearance for a short animation or direct shot. Area siege and
// long arcing projectiles have their own rules; dead bodies don't block a shot.
function allyInLane(u,angle,reach,friends,width=2.8){
 const x=Math.cos(angle),y=Math.sin(angle);
 for(const {u:v} of friends){
  if(v===u||v.hp<=0||v.z!==u.z)continue;
  const dx=v.x-u.x,dy=v.y-u.y,front=x*dx+y*dy;
  if(front>.55&&front<reach&&Math.abs(x*dy-y*dx)<width)return true;
 }
 return false;
}
function pursuit(q,u,opponents,now,can){
 let prey=null,score=39;
 const f=u.angle??q.face;
 for(const e of opponents){
  if(!e.q.rout||e.u.hp<=0||e.u.z!==u.z)continue;
  const dx=e.u.x-u.x,dy=e.u.y-u.y,d=mag(dx,dy);
  if(d>=score||heading(f,unit(dx,dy))<-.12||!can(u,e.u))continue;
  score=d;prey=e;
 }
 if(!prey)return null;
 const dx=prey.u.x-u.x,dy=prey.u.y-u.y;
 const dir=unit(dx,dy);
 return {prey,aim:{x:prey.u.x+dir.x*9+(prey.u.vx||0)*.12,y:prey.u.y+dir.y*9+(prey.u.vy||0)*.12}};
}
function retreatRisk(q,c,goal){
 if(!c?.engaged||!goal)return 0;
 const direction=unit(goal.x-q.x,goal.y-q.y);
 let risk=0;
 for(const foe of c.threats||[]){
  const t=unit(foe.x-q.x,foe.y-q.y),dot=direction.x*t.x+direction.y*t.y;
  if(dot>.34)risk=Math.max(risk,clamp((dot-.34)/.66,0,1));
 }
 return risk;
}
function edgeResponse(q,u,slot,threat){
 const dx=threat.x-u.x,dy=threat.y-u.y,d=mag(dx,dy);
 if(d>22||d<.1)return null;
 const outward=heading(q.face,unit(u.x-q.x,u.y-q.y));
 const side=heading(q.face,unit(threat.x-q.x,threat.y-q.y));
 if(outward>.28||side>.32||mag(u.x-q.x,u.y-q.y)<6)return null;
 const drift=Math.min(7,Math.max(0,d-8)),x=u.x+dx/d*drift,y=u.y+dy/d*drift;
 return {x:clamp(x,slot.x-7,slot.x+7),y:clamp(y,slot.y-7,slot.y+7),angle:Math.atan2(dy,dx)};
}
// Normalized heights for scripted game crossings, not world measurements.
function fallImpact(height){
 const h=clamp(height,0,1);
 if(h<.07)return null; // still on the ground
 return {damage:Math.round(2+28*h*h),recovery:.25+.80*h,duration:.21+.33*Math.sqrt(h),lift:6+25*h};
}
function stairStride(ratio,rank){
 const p=clamp(ratio,0,1)*6, tread=Math.floor(p),part=p-tread;
 return {travel:(tread+part*part*(3-2*part))/6,
  step:(tread+rank)%4, lift:Math.sin(Math.PI*part)*1.1};
}
const api={fallImpact,stairStride,groundHeight,hill,trafficFrame,traffic,walk,allyInLane,pursuit,retreatRisk,edgeResponse};
root.RiverMotion=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
