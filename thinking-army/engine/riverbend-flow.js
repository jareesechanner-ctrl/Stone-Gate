/* Demand-built, shared reverse shortest paths. Coordinates are arena units. */
(function(global){
'use strict';
const GRID=8, NX=Math.ceil((global.StoneMap?.size?.width||1100)/GRID)+1, NY=Math.ceil((global.StoneMap?.size?.height||790)/GRID)+1, SIZE=NX*NY, SPAN=35, LIMIT=24, STEP_BUDGET=320;
const diagonal=Math.SQRT2;
const directions=[[0,-1,1],[-1,0,1],[1,0,1],[0,1,1],[-1,-1,diagonal],[1,-1,diagonal],[-1,1,diagonal],[1,1,diagonal]];
const id=(i,j)=>i+j*NX;
const xy=k=>[k%NX,Math.floor(k/NX)];
const scope=(i,j)=>i>=0&&i<NX&&j>=0&&j<NY;
const unit=(x,y)=>{const len=Math.hypot(x,y);return len>.0001?{x:x/len,y:y/len}:null;};
class Heap{
 constructor(){this.a=[];}
 push(k,c){
  const a=this.a,elem=[k,c];let i=a.length;a.push(elem);
  while(i){const h=(i-1)>>1;if(a[h][1]<=c)break;a[i]=a[h];i=h;}
  a[i]=elem;
 }
 pop(){
  const a=this.a,out=a[0],last=a.pop();
  if(!a.length)return out;
  let i=0;
  while(true){
   const l=i*2+1,r=l+1;
   if(l>=a.length)break;
   const c=r<a.length&&a[r][1]<a[l][1]?r:l;
   if(a[c][1]>=last[1])break;
   a[i]=a[c];i=c;
  }
  a[i]=last;return out;
 }
 get size(){return this.a.length;}
}
function create(geometry){
 const states=new WeakMap();
 function signature(s){
  // Scope by topology, not damage: partial HP changes don't rebuild fields.
  let mask=0;
  for(let i=0;i<(s.buildings?.length||0);i++)if(s.buildings[i].hp<=0)mask+=2**i;
  return [s.terrainVersion||0,Number(s.gates?.outer>0),Number(s.gates?.inner>0),mask].join(':');
 }
 function state(s){
  const stamp=signature(s);let b=states.get(s);
  if(!b||b.stamp!==stamp){b={stamp,profiles:new Map(),fields:new Map(),builds:0,settled:0};states.set(s,b);}
  return b;
 }
 const profile=q=>(q.team||'')+':'+(q.role==='cavalry'?'horse':'foot');
 function terrain(s,q,x,y){return geometry.obstructed(s,q,x,y);}
 function direct(s,q,x,y,gx,gy){
  if(![x,y,gx,gy].every(Number.isFinite))return false;
  const distance=Math.hypot(gx-x,gy-y);
  const n=Math.max(1,Math.ceil(distance/(distance<=GRID*3?.45:2)));
  for(let j=1;j<=n;j++){const t=j/n;if(terrain(s,q,x+(gx-x)*t,y+(gy-y)*t))return false;}
  return true;
 }
 function cells(s,q,b){
  const key=profile(q);let value=b.profiles.get(key);
  if(!value){value={open:new Uint8Array(SIZE),cost:new Uint8Array(SIZE),edges:new Uint8Array(SIZE),checked:new Uint8Array(SIZE)};b.profiles.set(key,value);}
  return value;
 }
 function pass(s,q,p,i,j){
  if(!scope(i,j))return false;
  const k=id(i,j);const seen=p.open[k];
  if(seen)return seen===1;
  const good=!terrain(s,q,i*GRID,j*GRID);p.open[k]=good?1:2;
  return good;
 }
 function cost(s,q,p,i,j){
  const k=id(i,j);if(p.cost[k])return p.cost[k]/50;
  let wall=0;
  for(const [di,dj] of directions)if(!pass(s,q,p,i+di,j+dj))wall++;
  const value=50+wall*3;p.cost[k]=value;
  return value/50;
 }
 function link(s,q,p,i,j,dir){
  const [di,dj]=directions[dir],k=id(i,j),bit=1<<dir;
  if(p.checked[k]&bit)return !!(p.edges[k]&bit);
  p.checked[k]|=bit;
  if(!pass(s,q,p,i+di,j+dj)||di&&dj&&(!pass(s,q,p,i+di,j)||!pass(s,q,p,i,j+dj))||
    terrain(s,q,(i+di/3)*GRID,(j+dj/3)*GRID)||
    terrain(s,q,(i+di*2/3)*GRID,(j+dj*2/3)*GRID))return false;
  p.edges[k]|=bit;return true;
 }
 function field(s,q,b,gx,gy){
  const i=Math.round(gx/GRID),j=Math.round(gy/GRID);
  if(!scope(i,j))return null;
  const cache=profile(q)+':'+id(i,j);
  if(b.fields.has(cache)){
   const found=b.fields.get(cache);b.fields.delete(cache);b.fields.set(cache,found);return found;
  }
  const p=cells(s,q,b);
  let aim=null,best=Infinity;
  for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++){
   const score=dx*dx+dy*dy;
   if(score<best&&pass(s,q,p,i+dx,j+dy)){best=score;aim=[i+dx,j+dy];}
  }
  if(!aim)return null;
  const root=id(...aim);
  const f={p,root,minI:i-SPAN,maxI:i+SPAN,minJ:j-SPAN,maxJ:j+SPAN,cost:new Float32Array(SIZE),parent:new Int32Array(SIZE),done:new Uint8Array(SIZE),heap:new Heap()};
  f.parent.fill(-1);f.cost.fill(Infinity);f.cost[root]=0;f.heap.push(root,0);b.builds++;
  b.fields.set(cache,f);if(b.fields.size>LIMIT)b.fields.delete(b.fields.keys().next().value);
  return f;
 }
 function grow(s,q,f,b,want){
  const frame=s.time??Symbol();
  if(frame!==b.frame){b.frame=frame;b.left=STEP_BUDGET;}
  let left=b.left;
  while(f.heap.size&&left>0&&want.some(k=>!f.done[k])){
   const [k,weighted]=f.heap.pop();
   if(f.done[k])continue;
   left--;b.left--;b.settled++;
   f.done[k]=1;
   const [i,j]=xy(k),here=cost(s,q,f.p,i,j);
   for(let at=0;at<directions.length;at++){
    const [di,dj,dist]=directions[at],ni=i+di,nj=j+dj;
    if(ni<f.minI||ni>f.maxI||nj<f.minJ||nj>f.maxJ||!scope(ni,nj))continue;
    const n=id(ni,nj);
    if(f.done[n]||!link(s,q,f.p,i,j,at))continue;
    const next=weighted+dist*(here+cost(s,q,f.p,ni,nj))*.5;
    if(next>=f.cost[n]-.0001)continue;
    f.cost[n]=next;f.parent[n]=k;f.heap.push(n,next);
   }
  }
 }
 const within=(f,i,j)=>scope(i,j)&&i>=f.minI&&i<=f.maxI&&j>=f.minJ&&j<=f.maxJ;
 const safeHeading=(s,q,x,y,v)=>v&&direct(s,q,x,y,x+v.x*GRID,y+v.y*GRID);
 function sampleFor(s,q,x,y,gx,gy){
  if(![x,y,gx,gy].every(Number.isFinite))return null;
  if(x===gx&&y===gy)return null;
  const delta=unit(gx-x,gy-y);
  if(Math.hypot(gx-x,gy-y)<=GRID*2&&direct(s,q,x,y,gx,gy))return delta;
  const b=state(s), f=field(s,q,b,gx,gy);
  if(!f)return null;
  const gx0=x/GRID,gy0=y/GRID,i=Math.floor(gx0),j=Math.floor(gy0),fx=gx0-i,fy=gy0-j;
  if(!within(f,i,j))return null;
  const around=[[i,j,(1-fx)*(1-fy)],[i+1,j,fx*(1-fy)],[i,j+1,(1-fx)*fy],[i+1,j+1,fx*fy]]
   .filter(([a,b])=>within(f,a,b)&&pass(s,q,f.p,a,b)&&direct(s,q,x,y,a*GRID,b*GRID));
  grow(s,q,f,b,around.map(([a,b])=>id(a,b)));
  let vx=0,vy=0,weight=0,lead=null,leadScore=Infinity;
  for(const [a,b,w] of around){
   if(!w)continue;
   const k=id(a,b),parent=f.parent[k];
   if(!f.done[k]||parent<0)continue;
   const [pi,pj]=xy(parent);
   const u=unit(pi-a,pj-b);
   vx+=u.x*w;vy+=u.y*w;weight+=w;
   // Aim through the next bend only from the best visible downhill neighbor.
   // A wall between us and this look-ahead forbids pulling the blend toward it.
   const next=f.parent[parent];
   if(next>=0){
    const [ni,nj]=xy(next),dx=ni*GRID-x,dy=nj*GRID-y,d=Math.hypot(dx,dy);
    const score=f.cost[k]+Math.hypot(a*GRID-x,b*GRID-y)/GRID;
    if(d>=GRID&&score<leadScore&&direct(s,q,x,y,ni*GRID,nj*GRID)){
     lead=unit(dx,dy);leadScore=score;
    }
   }
  }
  const blended=weight?unit(vx/weight,vy/weight):null;
  if(blended&&lead&&blended.x*lead.x+blended.y*lead.y>.30){
   const arc=unit(blended.x*.72+lead.x*.28,blended.y*.72+lead.y*.28);
   if(safeHeading(s,q,x,y,arc))return arc;
  }
  if(safeHeading(s,q,x,y,blended))return blended;
  // A blend adjacent to solid terrain can be unsafe. Follow a visible neighbor
  // of the current cell in strict cost order instead, never adding wall normals.
  const alternatives=[];
  for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
   const a=i+di,b=j+dj;
   if(!within(f,a,b))continue;
   const k=id(a,b);
   if(!f.done[k]||!direct(s,q,x,y,a*GRID,b*GRID))continue;
   const dx=a*GRID-x,dy=b*GRID-y,len=Math.hypot(dx,dy);
   if(len<1)continue;
   const v=unit(dx,dy),check=Math.max(2,Math.min(len,GRID));
   if(direct(s,q,x,y,x+v.x*check,y+v.y*check))alternatives.push({v,score:f.cost[k]+len/GRID});
  }
  alternatives.sort((a,b)=>a.score-b.score);
  return alternatives[0]?.v??null;
 }
 function steer(s,q,x,y,gx,gy){
  const dx=gx-x,dy=gy-y,len=Math.hypot(dx,dy);
  if(len>0&&len<=GRID*10&&direct(s,q,x,y,gx,gy))return unit(dx,dy);
  return sampleFor(s,q,x,y,gx,gy);
 }
 function stats(s){
  const b=states.get(s);
  return b?{fields:b.fields.size,builds:b.builds,settled:b.settled,stamp:b.stamp}:{fields:0,builds:0,settled:0,stamp:null};
 }
 return {direct,steer,sampleFor,stats};
}
const geometry=global.RiverGeometry||(typeof require==='function'?require('./riverbend-geometry.js'):null);
const RiverFlow={...create(geometry),create,GRID};
global.RiverFlow=RiverFlow;
if(typeof module!=='undefined')module.exports=RiverFlow;
})(typeof window==='undefined'?globalThis:window);
