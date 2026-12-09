(function(global){
'use strict';

// A squad reasons from its own post and one locally observed opponent. The
// battle adapter owns visibility, routing, and issuing the actual order.
const issuedAt=new WeakMap();
const switchDelay=4;
const is=(form,...names)=>names.includes(form);

function select(s,q,{key,ai='',seen,distance=Infinity,postDistance=0}={}){
 const time=s.time;
 if(q.team!=='red'||!Number.isFinite(time)||q.travel) return null;
 const last=issuedAt.get(q);
 if(last!=null&&time>=last&&time-last<switchDelay) return null;

 const current=q.formation||'line';
 const foe=seen&&seen.z===q.z?seen:null;
 const d=foe&&Number.isFinite(distance)?distance:Infinity;
 const bows=foe?.role==='archers';
 const horses=foe?.role==='cavalry';
 const angle=foe&&Number.isFinite(q.face)?Math.atan2(foe.y-q.y,foe.x-q.x)-q.face:0;
 const onFlank=Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))>1.05;
 const atOtherPost=key&&key!==q.node;
 const relocating=(atOtherPost||/fall back|reinforce/i.test(ai))&&postDistance>(current==='column'?43:78);
 let choice='line';

 if(q.role==='archers'){
  // Take space against arrows or approaching melee, but tighten up to shoot
  // again once pressure leaves a wider band than it took to enter.
  const pressed=d<(bows?(current==='loose'?164:143):(current==='loose'?95:76));
  choice=pressed?'loose':relocating?'column':'line';
 }else if(q.role==='spears'||q.role==='swords'){
  const close=d<(is(current,'guard','pike','square')?98:76);
  const arrows=bows&&d<(current==='testudo'?160:132);
  if(close&&!bows){
   if(q.role==='spears'&&horses) choice=q.z===0&&onFlank?'square':'pike';
   else choice='guard';
  }else if(arrows) choice='testudo';
  else if(relocating) choice='column';
  else if(q.role==='spears'&&horses&&d<125) choice='pike';
 }else if(q.role==='cavalry'){
  if(relocating&&d>74) choice='column';
  else if(foe&&!onFlank&&foe.role!=='spears'&&d<(current==='wedge'?144:115)) choice='wedge';
 }

 if(choice===current) return null;
 issuedAt.set(q,time);
 return choice;
}
const rival={select};
global.StoneRival=rival;
if(typeof module!=='undefined') module.exports=rival;
})(typeof window==='undefined'?globalThis:window);
