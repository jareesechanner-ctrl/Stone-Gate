/* The pitched and overhead views share one invertible world projection. */
(function(global){
'use strict';
const MAX=3.25,FOCUS=2.25,ANGLES={overhead:{skew:0,slope:1},battle:{skew:.10,slope:.68}};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function create(width,height){
 let screen={w:width,h:height},inset={top:0,right:0,bottom:0,left:0},fitted=1,mode='overhead',turns=0,bounds;
 const clear=()=>({x:inset.left,y:inset.top,w:Math.max(1,screen.w-inset.left-inset.right),h:Math.max(1,screen.h-inset.top-inset.bottom)});
 const middle=()=>{const c=clear();return {x:c.x+c.w/2,y:c.y+c.h/2};};
 const shape=()=>ANGLES[mode];
 const bearings=[[1,0],[0,1],[-1,0],[0,-1]];
 const bearing=()=>bearings[mode==='battle'?turns:0];
 const project=(x,y)=>{
  const [a,b]=bearing(),{skew,slope}=shape(),ry=b*x+a*y;
  return {x:a*x-b*y+ry*skew,y:ry*slope};
 };
 // Undo pitch first, then yaw. Orders never store screen coordinates.
 const inverse=(x,y)=>{
  const [a,b]=bearing(),{skew,slope}=shape(),ry=y/slope,rx=x-ry*skew;
  return {x:a*rx+b*ry,y:-b*rx+a*ry};
 };
 function fitScale(){
  const b=clear(),p=[[0,0],[width,0],[width,height],[0,height]].map(c=>project(...c));
  bounds={left:Math.min(...p.map(t=>t.x)),right:Math.max(...p.map(t=>t.x)),top:Math.min(...p.map(t=>t.y)),bottom:Math.max(...p.map(t=>t.y))};
  fitted=Math.min(b.w/(bounds.right-bounds.left),b.h/(bounds.bottom-bounds.top));
 }
 const matrix=fn=>{const a=fn(1,0),b=fn(0,1);return [a.x,a.y,b.x,b.y];};
 const view={
  MAX,z:1,x:0,y:0,
  get mode(){return mode;},
  get scale(){return view.z*fitted;},
  get heading(){return mode==='battle'?['N','W','S','E'][turns]:'N';},
  get matrix(){return matrix(project);},
  get billboard(){return [...matrix(inverse),0,0];},
  rotate(step=1){
   if(mode!=='battle'||!Number.isFinite(step)||Math.trunc(step)%4===0)return false;
   const c=middle(),at=view.toWorld(c.x,c.y);turns=(turns+Math.trunc(step)%4+4)%4;
   fitScale();if(view.z===1)view.overview();else view.centre(at.x,at.y);
   return true;
  },
  get slope(){return shape().slope;},
  get skew(){return shape().skew;},
  projectVector:project,
  unprojectVector:inverse,
  toWorld(sx,sy){const d=inverse(sx/view.scale,sy/view.scale);return {x:view.x+d.x,y:view.y+d.y};},
  toScreen(wx,wy){const d=project(wx-view.x,wy-view.y);return {x:d.x*view.scale,y:d.y*view.scale};},
  fit(w,h,edges){
   const c=middle(),at=view.toWorld(c.x,c.y);
   screen={w,h};inset={top:0,right:0,bottom:0,left:0,...edges};
   fitScale();if(view.z===1)view.overview();else view.centre(at.x,at.y);
  },
  setMode(next){
   if(!Object.hasOwn(ANGLES,next)||next===mode)return;
   const c=middle(),at=view.toWorld(c.x,c.y);mode=next;
   fitScale();if(view.z===1)view.overview();else view.centre(at.x,at.y);
  },
  zoomAt(z,sx=middle().x,sy=middle().y){
   const at=view.toWorld(sx,sy);view.z=clamp(z,1,MAX);
   const d=inverse(sx/view.scale,sy/view.scale);view.x=at.x-d.x;view.y=at.y-d.y;hold();
  },
  pan(dx,dy){view.x+=dx;view.y+=dy;hold();},
  panScreen(dx,dy){const d=inverse(dx/view.scale,dy/view.scale);view.pan(d.x,d.y);},
  centre(wx,wy){const c=middle(),d=inverse(c.x/view.scale,c.y/view.scale);view.x=wx-d.x;view.y=wy-d.y;hold();},
  focus(wx,wy){view.z=Math.max(view.z,FOCUS);view.centre(wx,wy);},
  overview(){view.z=1;view.x=0;view.y=0;hold();}
 };
 function along(at,min,max,start,size){
  const s=view.scale,low=min-start/s,high=max-(start+size)/s;
  return (high<low?(low+high)/2:clamp(at,low,high))||0;
 }
 function hold(){
  if(!bounds)fitScale();
  const c=clear(),at=project(view.x,view.y);
  const offset=inverse(along(at.x,bounds.left,bounds.right,c.x,c.w),along(at.y,bounds.top,bounds.bottom,c.y,c.h));
  view.x=offset.x||0;view.y=offset.y||0;
 }
 return view;
}
global.StoneCamera={create};
if(typeof module!=='undefined')module.exports={create};
})(typeof window==='undefined'?globalThis:window);
