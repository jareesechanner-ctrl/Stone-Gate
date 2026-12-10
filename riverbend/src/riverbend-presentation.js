/* Paint only. Nothing in this module changes orders, hits, or combat state. */
(function(root){
'use strict';
const mix=(a,b,t)=>a+(b-a)*t,clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const tau=2*Math.PI;
function sample(u,r,t){
 if(!r||r.z!==u.z||r.fall||u.fall||u.hp<=0||Math.hypot(u.x-r.x,u.y-r.y)>1e-6)return {x:u.x,y:u.y,angle:u.angle,speed:r?.speed??0,gait:r?.gait??u.i*.48};
 return {x:mix(r.px,r.x,t),y:mix(r.py,r.y,t),angle:r.pa+delta(r.pa,u.angle)*t,speed:r.speed,gait:mix(r.pg,r.gait,t)};
}
function direction(angle,view,previous){
 // The atlas is left profile, near-left, front, near-right, right profile,
 // far-right, rear, far-left. The camera changes which side we see, not the facing.
 const p=view.projectVector(Math.cos(angle),Math.sin(angle)),y=p.y/view.slope,x=p.x-view.skew*y;
 const a=Math.atan2(y,x),turn=Math.PI/4;
 if(previous!==undefined&&Math.abs(delta((4-previous)*turn,a))<turn*.63)return previous;
 return (12-Math.round(a/turn))%8;
}
function flight(ar,t,launch=11,landing=7,apex,launchLead=0){
 t=clamp(t);
 const d=Math.hypot(ar.tx-ar.x,ar.ty-ar.y),lift=apex??clamp(d*.245,9,52);
 // Only the painted arrow starts at the bow rather than the soldier's centre.
  const lead=d?Math.min(d*.22,launchLead)*(1-t)**3/d:0;
  return {x:mix(ar.x,ar.tx,t+lead),y:mix(ar.y,ar.ty,t+lead),z:mix(ar.z||0,ar.tz||0,t),h:mix(launch,landing,t)+4*lift*t*(1-t)};
}
function drawArrow(c,head,tangent,k,fire=false){
 const a=Math.atan2(head.y-tangent.y,head.x-tangent.x);
 const l=clamp(9.3*k,7,14),shaft=clamp(.83*k,.7,1.6);
 c.save();c.translate(head.x,head.y);c.rotate(a);
 const line=(x,y,xx,yy,color,w)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();};
 line(-l,0,0,0,'#302b22',shaft+1);
 line(-l,0,-1,0,'#c8a278',shaft);
 c.fillStyle='#deddd1';c.beginPath();c.moveTo(0,0);c.lineTo(-2.8,1.16);c.lineTo(-2.8,-1.16);c.closePath();c.fill();
 c.fillStyle='#ddd3b5';c.beginPath();c.moveTo(-l+2.5,0);c.lineTo(-l-.5,-1.5);c.lineTo(-l-.5,1.5);c.closePath();c.fill();
 if(fire){c.fillStyle='#ef904c';c.beginPath();c.ellipse(-2,0,2.6,1.55,0,0,tau);c.fill();}
 c.restore();
}
root.RiverPresentation={sample,direction,flight,drawArrow};
if(typeof module!=='undefined')module.exports=root.RiverPresentation;
})(typeof window==='undefined'?globalThis:window);
