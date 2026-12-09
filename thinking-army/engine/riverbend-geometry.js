(function(g){
'use strict';
const m=g.StoneMap||require('./riverbend-data.js');
const inBox=(x,y,b)=>x>b.x0&&x<b.x1&&y>b.y0&&y<b.y1;
const houses=m.houses.map(([x,y,w,h])=>({id:m.townBuildings?.find(b=>b.x===x&&b.y===y)?.id,x0:x,y0:y,x1:x+w,y1:y+h}));
const roofAlive=(s,r)=>!r.id||s.buildings?.find(b=>b.id===r.id)?.hp!==0;
const active=(s,q,w)=>!w.gate||w.foot&&q.role==='cavalry'||s.gates[w.gate]>0&&!(w.gate==='inner'&&q.team==='red');
const pointSeg=(x,y,a,b)=>{
 const dx=b[0]-a[0],dy=b[1]-a[1],u=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));
 return (x-a[0]-u*dx)**2+(y-a[1]-u*dy)**2;
};
const inPoly=(x,y,p)=>{let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){
 const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }return inside;};
const wallProx=(x,y,r)=>m.groundWalls.some(([a,b])=>pointSeg(x,y,a,b)<r*r);
function obstructed(s,q,x,y){
 const b=m.worldBounds||{minX:16,maxX:1084,minY:22,maxY:638};
 if(x<b.minX||x>b.maxX||y<b.minY||y>b.maxY)return true;
 if(x>450&&!inPoly(x,y,m.curtain))return true;
 if(inPoly(x,y,m.water)||wallProx(x,y,7))return true;
 if(x>740&&y>475&&!(x>846&&x<888&&y>480&&y<523)&&m.millrace.slice(1).some((b,i)=>pointSeg(x,y,m.millrace[i],b)<36))return true;
 if(houses.some(a=>roofAlive(s,a)&&inBox(x,y,a)))return true;
 return m.walls.some(w=>active(s,q,w)&&inBox(x,y,w));
}
// Sight is clipped by wall and roof footprints. The few largest blockers are rejected
// using a bounding box before checking the segment.
function intersects(a,b,r){
 let lo=0,hi=1;
 for(const [p,d,min,max] of [[a.x,b.x-a.x,r.x0,r.x1],[a.y,b.y-a.y,r.y0,r.y1]]){
  if(Math.abs(d)<.001){if(p<=min||p>=max)return false;continue;}
  const t1=(min-p)/d,t2=(max-p)/d;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));if(lo>=hi)return false;
 }return true;
}
function reach(s,a,b,arrow,fromHouse,toHouse){
 if(a.z||b.z){if(a.z&&b.z)return true;if(!arrow)return false;}
 if(!a.z&&!b.z&&houses.some(r=>!(r.id&&(r.id===fromHouse||r.id===toHouse))&&roofAlive(s,r)&&intersects(a,b,r)))return false;
 const ar=m.roomAt(a.x,a.y,a.z),br=m.roomAt(b.x,b.y,b.z);
 if(ar==='wall'||br==='wall')return arrow&&(ar==='field'||br==='field'||ar==='court'||br==='court');
 if(ar!==br&&((ar==='keep'||br==='keep')?s.gates.inner>0:s.gates.outer>0&&!(s.foundation&&s.gates.breach<=0)))return false;
 return !m.walls.some(r=>(!r.gate||s.gates[r.gate]>0)&&intersects(a,b,r));
}
function step(s,q,actor,x,y){
 if(!obstructed(s,q,x,y)){actor.x=x;actor.y=y;return;}
 const ax=actor.x,ay=actor.y;
 if(!obstructed(s,q,x,ay))actor.x=x;
 if(!obstructed(s,q,actor.x,y))actor.y=y;
}
// Visibility is applied to world sprites, flags, minimap blocks, and clicks.
function visible(s,q,u=q){
 if(q.team===s.playerTeam||s.playerTeam==='red')return true;
 const room=m.roomAt(u.x,u.y,u.z);
 return !(room==='keep'&&s.gates.inner>0||room==='court'&&s.gates.outer>0&&!(s.foundation&&s.gates.breach<=0)&&!s.squads.some(a=>a.team==='blue'&&a.z===0&&m.roomAt(a.x,a.y,0)==='court'&&a.units.some(t=>t.hp>0)));
}
const api={inPoly,obstructed,reach,step,visible};
g.RiverGeometry=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
