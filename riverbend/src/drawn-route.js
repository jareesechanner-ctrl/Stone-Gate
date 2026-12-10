/* Downsample a real stroke without discarding bends in the same map node. */
(function(root){
'use strict';
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function sample(points,limit=9){
 const clean=[];
 for(const p of points){
  if(!Number.isFinite(p?.x)||!Number.isFinite(p.y))continue;
  const q={x:Math.round(p.x),y:Math.round(p.y)};
  if(!clean.length||gap(clean.at(-1),q)>=4)clean.push(q);
  else if(clean.length>1)clean[clean.length-1]=q;
 }
 if(clean.length<=limit)return clean;
 // Preserve the strongest changes in direction, and always keep the endpoint.
 const chosen=new Set([0,clean.length-1]);
 const deviation=(p,a,b)=>{
  const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
  const f=len?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/len)):0;
  return gap(p,{x:a.x+f*dx,y:a.y+f*dy});
 };
 while(chosen.size<limit){
  const ranked=[...chosen].sort((a,b)=>a-b);let best=-1,value=0;
  for(let j=1;j<ranked.length;j++){
   const a=ranked[j-1],b=ranked[j];
   for(let k=a+1;k<b;k++){const v=deviation(clean[k],clean[a],clean[b]);if(v>value){value=v;best=k;}}
  }
  if(best<0)break;
  chosen.add(best);
 }
 return [...chosen].sort((a,b)=>a-b).map(i=>clean[i]);
}
root.RiverDrawnRoute={sample};
if(typeof module!=='undefined')module.exports=root.RiverDrawnRoute;
})(typeof window==='undefined'?globalThis:window);
