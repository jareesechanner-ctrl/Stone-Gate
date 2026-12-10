/* Draw pixels keyed from the supplied Stitch sheets. Animation state is read-only. */
(function(root){
'use strict';
const clipHeight={shield:14.7,spear:15.8,bow:14.4,horse:19.8,chiefRed:16.7,chiefBlue:16.7};
const stance={pike:'brace',guard:'brace',charge:'charge',march:'step',yield:'step',rout:'step',
 release:'release',recover:'recover',draw:'draw',block:'block',hit:'hit',strike:'strike',rally:'rally',checked:'checked',down:'down'};
const troop={swords:'shield',spears:'spear',archers:'bow',cavalry:'horse'};
function direction(x,y){
 if(y>.78)return 'front';if(y<-.72)return 'back';
 return Math.abs(y)<.31?'side':'quarter';
}
function roleFor(q,u){
 // The Castellan and Gatebreakers have officers in the live simulation, not additional actors.
 if(u.i===0&&q.id==='chief')return 'chiefRed';
 if(u.i===0&&q.id==='ward')return 'chiefBlue';
 return troop[q.role]||'shield';
}
function variants(set,name,team){
 if(!team)return [set+'.'+name];
 return [set+'.'+name+'.'+team,set+'.'+team+'.'+name,set+'.'+name];
}
function numbered(a,f){
 return Array.isArray(a)&&a.length>=6&&a.slice(0,6).every(Number.isFinite)&&a[2]>0&&a[3]>0&&(!f||a[4]>=0&&a[5]>=0);
}
function select(frames,q,u,p,facing,stride=0){
 const set=roleFor(q,u),base=troop[q.role]||'shield',angle=direction(facing.x,facing.y);
 const motion=stance[p.state],keys=[];
 if(!frames)return null;
 for(const kind of set===base?[set]:[set,base]){
  if(motion){
   if(motion==='step'&&Math.abs(stride)>.20)keys.push(...variants(kind,motion+'.'+(stride>0?'right':'left')+'.'+angle,q.team),...variants(kind,motion+'.'+(stride>0?'right':'left'),q.team));
   keys.push(...variants(kind,motion+'.'+angle,q.team));
   keys.push(...variants(kind,motion,q.team));
  }
  keys.push(...variants(kind,angle,q.team));
  for(const fallback of ['quarter','side','front','back'])if(fallback!==angle)keys.push(...variants(kind,fallback,q.team));
 }
 for(const key of keys)if(numbered(frames[key],true))return {key,frame:frames[key],set,angle,pose:motion||null};
 return null;
}
function fit(selected,atlas,facing){
 const [sx,sy,w,h,footX,footY,metadata]=selected.frame,extra=metadata&&typeof metadata==='object'?metadata:{};
 const artHeight=extra.bodyHeight??Math.max(footY,h*.64);
 const worldHeight=clipHeight[selected.set]||14.7;
 const k=Math.max(.015,Math.min(1,worldHeight/Math.max(1,artHeight)));
 const sheetSide=extra.facing??atlas.sideFacing??1;
 const flip=Math.abs(facing.x)>.14&&selected.angle!=='front'&&selected.angle!=='back'&&Math.sign(facing.x)!==Math.sign(sheetSide);
 return {sx,sy,w,h,x:-footX*k,y:-footY*k,width:w*k,height:h*k,flip};
}
function create(getAtlas,ImageImpl){
 let source,image;
 function draw(c,q,u,p,facing,stride=0){
  const atlas=getAtlas();
  if(!atlas?.url||!ImageImpl||typeof c.drawImage!=='function')return false;
  if(source!==atlas.url){
   image=new ImageImpl();image.decoding='async';source=atlas.url;image.src=source;
  }
  if(!image.complete||!image.naturalWidth)return false;
  const selected=select(atlas.frames,q,u,p,facing,stride);
  if(!selected)return false;
  const r=fit(selected,atlas,facing);
  if(r.sx<0||r.sy<0||r.sx+r.w>image.naturalWidth||r.sy+r.h>image.naturalHeight)return false;
  c.save();
  if(r.flip)c.scale(-1,1);
  // Keep feet attached to the projected game position. Settle/collapse is done by the caller.
  const success=(()=>{try{
   c.drawImage(image,r.sx,r.sy,r.w,r.h,r.x,r.y,r.width,r.height);return true;
  }catch{return false;}})();
  c.restore();
  return success;
 }
 return {draw};
}
const api={...create(()=>root.RiverStitchAtlas,root.Image),create,select,direction,fit,roleFor};
root.RiverStitchUnits=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
