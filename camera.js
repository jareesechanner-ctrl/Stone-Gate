/* The map view: zoom and pan over the fixed field. No DOM, and nothing here touches the battle.
 * "Screen" points are on the canvas, which may be any size; "world" points are on the map.
 * Zoom 1 shows the whole field in the part of the screen the controls leave clear. */
(function(global){
'use strict';
const MAX=3.25,FOCUS=2.25;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
/** A camera over a field of the given size, starting at the overview on a screen of the same size. */
function create(width,height,options={}){
 const left=options.x??0,top=options.y??0,max=options.max??MAX,focus=options.focus??FOCUS;
 let screen={w:width,h:height},inset={top:0,right:0,bottom:0,left:0},fitted=1;
 // The clear part of the screen
 const clear=()=>({x:inset.left,y:inset.top,w:Math.max(1,screen.w-inset.left-inset.right),h:Math.max(1,screen.h-inset.top-inset.bottom)});
 const middle=()=>{const c=clear();return {x:c.x+c.w/2,y:c.y+c.h/2};};
 const view={
  MAX:max,z:1,x:left,y:top,
  /** Screen pixels to one unit of the map. */
  get scale(){return view.z*fitted;},
  toWorld(sx,sy){return {x:view.x+sx/view.scale,y:view.y+sy/view.scale};},
  toScreen(wx,wy){return {x:(wx-view.x)*view.scale,y:(wy-view.y)*view.scale};},
  /** Sets the screen size and how much of each edge the controls cover. */
  fit(w,h,edges){
   const c=middle(),at=view.toWorld(c.x,c.y);
   screen={w,h};inset={top:0,right:0,bottom:0,left:0,...edges};
   const box=clear();fitted=Math.min(box.w/width,box.h/height);
   if(view.z===1)view.overview();else view.centre(at.x,at.y);
  },
  /** Zooms to z, keeping the world point under (sx, sy) where it is. */
  zoomAt(z,sx=middle().x,sy=middle().y){
   const at=view.toWorld(sx,sy);
   view.z=clamp(z,1,max);view.x=at.x-sx/view.scale;view.y=at.y-sy/view.scale;hold();
  },
  /** Moves the view by a distance in world units. */
  pan(dx,dy){view.x+=dx;view.y+=dy;hold();},
  /** Puts a world point in the middle of the clear part of the screen. */
  centre(wx,wy){const c=middle();view.x=wx-c.x/view.scale;view.y=wy-c.y/view.scale;hold();},
  focus(wx,wy){view.z=Math.max(view.z,focus);view.centre(wx,wy);},
  overview(){view.z=1;view.x=left;view.y=top;hold();}
 };
 // Any edge of the field can be brought out from under the controls, and no further.
 // A field smaller than the clear part sits in its middle.
 function along(at,field,origin,start,size){
  const s=view.scale,low=origin-start/s,high=origin+field-(start+size)/s;
  return (high<low?(low+high)/2:clamp(at,low,high))||0;   // never -0
 }
 function hold(){const c=clear();view.x=along(view.x,width,left,c.x,c.w);view.y=along(view.y,height,top,c.y,c.h);}
 return view;
}
global.StoneCamera={create};
if(typeof module!=='undefined')module.exports={create};
})(typeof window==='undefined'?globalThis:window);
