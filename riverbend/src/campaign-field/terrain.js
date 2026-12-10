/* Geometry adapter for fixed-angle campaign boards; uses image coordinates. */
(function(g){
'use strict';
const names=g.CampaignBattleMaps, raw=new URLSearchParams(g.location?.search||'').get('map');
const id=Object.hasOwn(names,raw)?raw:'millbrook', scene=names[id];
const M=g.StoneMap,S=.75,W=1032,H=576;
const p=([x,y])=>({x:x*S,y:y*S,z:0});
const roles=[['line','Ward Infantry','swords'],['pikes','Pike Guard','spears'],['bows','Longbows','archers'],['horse','Light Horse','cavalry']];
const rNames=['Crimson Foot','Crimson Pikes','Crimson Bowmen','Crimson Horse'];
const home=(team)=>p(scene[team][0]);
Object.assign(M,{name:scene.name,size:{width:W,height:H},worldBounds:{minX:16,maxX:W-16,minY:16,maxY:H-16},walls:[],houses:[],
 openFieldX:W+10,marketStaging:null,townBuildings:[],openings:[],edges:[],
 goals:[],gatePassage:{nodes:[],queueX:0,files:1,y:[0,H]},wallWalk:{nodes:[],files:1,x:[0,W],y:[0,H]},
 roomAt:()=> 'field',roomKey:()=> 'west',clickNodes:{west:['field']},fieldMove:{x:[16,W-16],y:[16,H-16]},
 flee:Object.fromEntries(['blue','red'].map(t=>[t,{key:'field',...home(t)}])),
 squads:['blue','red'].flatMap(team=>roles.map(([rid,name,role],i)=>{
   const {x,y}=p(scene[team][i]);return [team+'-'+rid,team==='blue'?name:rNames[i],team,role,x,y,i===0?8:i===3?5:6,'field'];
 })),
 objectives:{keep:{x:-1000,y:-1000,radius:30,minimum:8,gain:0,loss:0},gatehouse:{x:-1000,y:-1000,radius:30,minimum:8,gain:0}},
 courtyard:{x:[W+20,W+25],deepX:W+22}
});
const inPoly=(x,y,poly)=>{let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
 const [ax,ay]=poly[i],[bx,by]=poly[j];if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)hit=!hit;
}return hit;};
const inOne=(group,x,y)=>group?.some(a=>inPoly(x,y,a))||false;
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const seg=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1], t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);};
function media(q,x,y){
 if(x<14||x>W-14||y<14||y>H-14)return false;
 const u=x/S,v=y/S;
 if(scene.playable&&!inOne(scene.playable,u,v))return false;
 if(inOne(scene.blocks,u,v)&&!inOne(scene.openings,u,v))return false;
 if(q?.role==='cavalry'&&(inOne(scene.horseBlocks,u,v)||(id==='frostcrag'&&scene.road.slice(1).every((b,i)=>seg(u,v,scene.road[i],b)>67))))return false;
 return true;
}
// Tiny caching tiles are only used for navigation; footprint collision remains exact.
function obstructed(_s,q,x,y){return !media(q,x,y);}
const cover=(x,y)=>inOne(scene.cover,x/S,y/S);
const coveredFraction=(a,b)=>Math.min(1,d(a,b)/120);
function reach(_s,a,b,arrow,ignoreBrush=false){
 const len=d(a,b);if(arrow&&!ignoreBrush&&len>72&&(cover(a.x,a.y)||cover(b.x,b.y)))return false;
 // All units must physically approach across walkable ground before a melee hit.
 const sample=Math.max(1,Math.ceil(len/(arrow?6:3)));
 for(let i=1;i<sample;i++){
  const x=a.x+(b.x-a.x)*i/sample,y=a.y+(b.y-a.y)*i/sample;
  if(!arrow&&!media(null,x,y))return false;
  if(arrow&&scene.hard?.some(([ax,ay,bx,by])=>x>ax*S&&x<bx*S&&y>ay*S&&y<by*S))return false;
 }
 return true;
}
function step(s,q,actor,x,y){
 if(!obstructed(s,q,x,y)){actor.x=x;actor.y=y;return;}
 if(!obstructed(s,q,x,actor.y))actor.x=x;
 if(!obstructed(s,q,actor.x,y))actor.y=y;
}
function visible(s,q,u=q,team=s.playerTeam){
 if(q.team===team)return true;
 const guided=team===s.playerTeam&&s.campaignPrep==='guides';
 const brush=cover(u.x,u.y), range=brush?(guided?92:57):(guided?270:247);
 return s.squads.some(a=>a.team===team&&!a.rout&&a.units.some(b=>b.hp>0&&d(b,u)<range&&reach(s,b,u,true,guided)));
}
const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const GRID=9,NX=Math.floor(W/GRID)+1,NY=Math.floor(H/GRID)+1,N=NX*NY;
const cache=new Map(), pointer=(x,y)=>x+y*NX, coord=k=>({x:(k%NX)*GRID,y:Math.floor(k/NX)*GRID,z:0});
const horse=q=>q?.role==='cavalry';
function pass(q,nx,ny){
 if(nx<1||nx>=NX-1||ny<1||ny>=NY-1)return false;
 const k=pointer(nx,ny)+(horse(q)?N:0);
 if(!cache.has(k))cache.set(k,media(q,nx*GRID,ny*GRID));
 return cache.get(k);
}
function nearest(q,pt,limit=55){
 const xx=Math.round(pt.x/GRID),yy=Math.round(pt.y/GRID);let best=null,bd=limit;
 for(let x=xx-6;x<=xx+6;x++)for(let y=yy-6;y<=yy+6;y++){
  const c=coord(pointer(x,y)), dd=d(c,pt);
  if(dd<bd&&pass(q,x,y)){bd=dd;best=pointer(x,y);}
 }
 return best;
}
function direct(q,a,b,margin=0){
 const len=d(a,b),N=Math.max(1,Math.ceil(len/4)),ux=(b.x-a.x)/(len||1),uy=(b.y-a.y)/(len||1);
 for(let i=0;i<=N;i++){
 const x=a.x+(b.x-a.x)*i/N,y=a.y+(b.y-a.y)*i/N;
 if(!media(q,x,y)||margin&&(!media(q,x+uy*margin,y-ux*margin)||!media(q,x-uy*margin,y+ux*margin)))return false;
 }
 return true;
}
class Heap{
 constructor(){this.a=[];}
 push(x){const a=this.a;let i=a.length;a.push(x);while(i>0){const j=(i-1)>>1;if(a[j][0]<=x[0])break;a[i]=a[j];i=j;}a[i]=x;}
 pop(){const a=this.a,x=a[0],v=a.pop();if(!a.length)return x;let i=0;while(2*i+1<a.length){let j=2*i+1;if(j+1<a.length&&a[j+1][0]<a[j][0])j++;if(v[0]<=a[j][0])break;a[i]=a[j];i=j;}a[i]=v;return x;}
}
function path(q,a,b){
 if(!media(q,b.x,b.y))return null;
 if(direct(q,a,b,3))return [b];
 const start=nearest(q,a),goal=nearest(q,b);
 if(start===null||goal===null)return null;
 const heap=new Heap(), ds=new Float32Array(N), prev=new Int32Array(N), done=new Uint8Array(N);ds.fill(Infinity);prev.fill(-1);ds[start]=0;heap.push([0,start]);
 while(heap.a.length){
  const [,key]=heap.pop();if(done[key])continue;done[key]=1;
  if(key===goal)break;
  const x=key%NX,y=Math.floor(key/NX),from=coord(key);
  for(const [i,j] of dirs){
   const a=x+i,b=y+j,k=pointer(a,b),to=coord(k);
   if(!pass(q,a,b)||done[k]||i&&j&&(!pass(q,a,y)||!pass(q,x,b))||!direct(q,from,to))continue;
   const wall=dirs.reduce((n,[i2,j2])=>n+Number(!pass(q,a+i2,b+j2)),0),v=ds[key]+Math.hypot(i,j)*(1+wall*.07);
   if(v>=ds[k])continue;ds[k]=v;prev[k]=key;heap.push([v+d(to,coord(goal))/GRID,k]);
  }
 }
 if(!done[goal])return null;
 const trace=[b], delta=d(coord(goal),b);
 if(delta>1)trace.push(coord(goal));let k=goal;
 while(k!==start){k=prev[k];if(k<0)return null;trace.push(coord(k));}
 trace.reverse();
 const result=[];let n=0, from=a;
 while(n<trace.length){
  let hit=n;for(let i=trace.length-1;i>n;i--)if(direct(q,from,trace[i],3)){hit=i;break;}
  from=trace[hit];result.push(from);n=hit+1;
 }
 return result.filter(t=>d(a,t)>3);
}
function pace(q){
 const u=q.x/S,v=q.y/S;
 if(id==='frostcrag'&&scene.road.slice(1).every((b,i)=>seg(u,v,scene.road[i],b)>28))return .75;
 if(id==='ashenford'&&inOne(scene.horseBlocks,u,v))return .70;
 if(id==='oakenshield'&&cover(q.x,q.y))return .83;
 return 1;
}
g.CampaignTerrain={id,scene,S,W,H,p,media,cover,direct,path,closest:(q,pt)=>{const k=nearest(q,pt);return k===null?pt:coord(k);},pace};
g.RiverGeometry={inPoly,obstructed,reach,step,visible};
})(typeof window==='undefined'?globalThis:window);
