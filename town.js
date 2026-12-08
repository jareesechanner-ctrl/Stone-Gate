/* Static, walkable town geometry shared by navigation and the map art. */
(function(global){
'use strict';
const M=global.StoneMap||require('./map-data.js');
const buildings=M.town.buildings,X=M.castleX;
const memo=new WeakMap();
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const pad=(r,n)=>({x0:r.x0-n,x1:r.x1+n,y0:r.y0-n,y1:r.y1+n});
const solid=buildings.map(b=>pad(b,2.6));
const strict=(p,r)=>p.x>r.x0&&p.x<r.x1&&p.y>r.y0&&p.y<r.y1;
const contains=p=>buildings.find(r=>strict(p,r));
function eject(p,boxes=buildings){
 if(p.x<X(538)||p.x>X(975)||p.y<131||p.y>553)return p;
 for(const r of boxes){
  if(!strict(p,r))continue;
  const d=[p.x-r.x0,r.x1-p.x,p.y-r.y0,r.y1-p.y];
  switch(d.indexOf(Math.min(...d))){
   case 0:p.x=r.x0;break;case 1:p.x=r.x1;break;case 2:p.y=r.y0;break;case 3:p.y=r.y1;break;
  }
 }
 return p;
}
// Segment against the open interior of a rectangle. Grazing a facade is allowed.
function crosses(a,b,r){
 const ax=a.x,ay=a.y,bx=b.x,by=b.y;
 if(Math.max(ax,bx)<=r.x0||Math.min(ax,bx)>=r.x1||Math.max(ay,by)<=r.y0||Math.min(ay,by)>=r.y1)return false;
 let lo=0,hi=1;
 const dx=bx-ax,dy=by-ay;
 if(Math.abs(dx)>1e-9){
  const t=(r.x0-ax)/dx,u=(r.x1-ax)/dx;
  lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));
 }
 if(Math.abs(dy)>1e-9){
  const t=(r.y0-ay)/dy,u=(r.y1-ay)/dy;
  lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));
 }
 return hi-lo>=1e-7;
}
function clear(a,b,boxes=buildings){
 if(Math.max(a.x,b.x)<X(538)||Math.min(a.x,b.x)>X(975)||Math.max(a.y,b.y)<131||Math.min(a.y,b.y)>553)return true;
 for(let i=0;i<boxes.length;i++)if(crosses(a,b,boxes[i]))return false;
 return true;
}
const nodes=solid.flatMap(r=>[{x:r.x0-.7,y:r.y0-.7},{x:r.x1+.7,y:r.y0-.7},{x:r.x1+.7,y:r.y1+.7},{x:r.x0-.7,y:r.y1+.7}]);
const neighbors=nodes.map((a,i)=>nodes.map((b,j)=>i===j||!clear(a,b,solid)?Infinity:dist(a,b)));
function walk(a,b){
 const start=eject({...a},solid),goal=eject({...b},solid);
 if(clear(start,goal,solid))return [goal];
 const n=nodes.length,prior=Array(n).fill(-1),done=new Set();
 const costs=nodes.map(p=>clear(start,p,solid)?dist(start,p):Infinity);
 let best=-1,bestCost=Infinity;
 while(done.size<n){
  let i=-1;for(let k=0;k<n;k++)if(!done.has(k)&&(i<0||costs[k]<costs[i]))i=k;
  if(i<0||costs[i]>=bestCost||!Number.isFinite(costs[i]))break;
  done.add(i);
  if(clear(nodes[i],goal,solid)&&costs[i]+dist(nodes[i],goal)<bestCost){best=i;bestCost=costs[i]+dist(nodes[i],goal);}
  for(let k=0;k<n;k++)if(!done.has(k)&&costs[i]+neighbors[i][k]<costs[k]){costs[k]=costs[i]+neighbors[i][k];prior[k]=i;}
 }
 if(best<0)return [];
 const path=[goal];while(best>=0){path.unshift(nodes[best]);best=prior[best];}
 return path;
}
function next(a,b){
 const goal=eject({...b});
 if(a.z===1||clear(a,goal))return goal;
 let c=memo.get(a);
 if(!c||dist(c.goal,goal)>4||!c.points.length||!clear(a,c.points[0])){
  c={goal,points:walk(a,goal)};memo.set(a,c);
 }
 while(c.points.length>1&&dist(a,c.points[0])<2.1)c.points.shift();
 return c.points[0]||a;
}
const api={contains,eject,clear,walk,next};
global.StoneTown=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
