/* Movement posture is separate from the ordered formation. Both sides use the same rules. */
(function(root){
'use strict';
const MIN=0,MAX=1,clamp=(v,a=MIN,b=MAX)=>Math.max(a,Math.min(b,v));
const wrap=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const channeled=kind=>kind==='foot'||kind==='innerFoot';
const onSteps=q=>q.node==='stairFoot'||q.node==='stairTop';
const REFORM=3.4;
const reforming=(s,q)=>(q.stairWidth||0)>.025||s.time<(q.stairUntil||0);
function posture(s,q,narrow,h,dt){
 const old=q.stairWidth||0,was=!!q.stairActive;
 q.stairActive=narrow;
 if(narrow){
  q.stairWidth=clamp(old+dt/.68);
  if(Number.isFinite(h))q.stairFacing=h;
  q.stairUntil=0;
 }else if(old>0){
  if(was)q.stairUntil=s.time+REFORM;
  q.stairWidth=clamp(old-dt/REFORM);
 }
 if(narrow||q.stairWidth>0){
  const trace=q.stairTrace??=[];
  const last=trace[0];
  if(!last||Math.hypot(q.x-last[0],q.y-last[1])>=3){
   trace.unshift([q.x,q.y]);if(trace.length>21)trace.pop();
  }
 }else if(q.stairTrace)q.stairTrace=null;
}
function trailAt(q,len){
 let x=q.x,y=q.y,h=q.stairFacing??q.face;
 for(const [ax,ay] of q.stairTrace||[]){
  const d=Math.hypot(x-ax,y-ay);if(d<.001)continue;
  h=Math.atan2(y-ay,x-ax);
  if(len<=d)return [x+(ax-x)*len/d,y+(ay-y)*len/d,h];
  len-=d;x=ax;y=ay;
 }
 return [x-Math.cos(h)*len,y-Math.sin(h)*len,h];
}
function slot(q,i,wide){
 const blend=q.stairWidth||0;if(blend<=0)return wide;
 const t=blend*blend*(3-2*blend); // Ease compression and fanning; no instant hard snap.
 const side=(i%2-.5)*5.8,rank=Math.floor(i/2);
 const d=rank*4.7;
 const [x,y,h]=trailAt(q,d);
 const lead=trailAt(q,Math.max(0,d-3)),rear=trailAt(q,d+3);
 // Use the nearby wake, not the head squad angle, so successive ranks arc around a bend.
 const yaw=Math.hypot(lead[0]-rear[0],lead[1]-rear[1])>.05?Math.atan2(lead[1]-rear[1],lead[0]-rear[0]):h;
 const a=x-Math.sin(yaw)*side,b=y+Math.cos(yaw)*side;
 return {x:wide.x+(a-wide.x)*t,y:wide.y+(b-wide.y)*t};
}
// Signed turn angle is based on the actual ordered travel vector, not the displayed rotation.
function horsePace(q,h,dt){
 if(!Number.isFinite(h))return 1;
 if(!Number.isFinite(q.marchHeading)){q.marchHeading=h;return 1;}
 const diff=wrap(q.marchHeading,h);
 if(Math.abs(diff)>.50)q.chargeRun=Math.min(q.chargeRun||0,8);
 q.marchHeading+=clamp(diff,-dt*3.7,dt*3.7);
 return 1-.36*clamp(Math.abs(diff)/1.2);
}
function horseMomentum(s,q,dx,dy,dt,open){
 const d=Math.hypot(dx,dy);
 const canCharge=q.z===0&&!q.travel&&open&&s.time<(q.chargeUntil||0);
 if(!canCharge){q.chargeRun=0;return;}
 const aim=d>.01?Math.atan2(dy,dx):q.marchHeading;
 const straight=!Number.isFinite(q.marchHeading)||!Number.isFinite(aim)||Math.abs(wrap(q.marchHeading,aim))<.31;
 q.chargeRun=clamp((q.chargeRun||0)+(straight&&d>dt*22?d:-dt*46),0,82);
}
// Stable right-of-way: a posted group gives ground to a moving friendly, except
// when braced/in contact. Opponents never yield. Equal status still shares the gap.
function yieldWeights(a,b,time){
 if(a===b||a.team!==b.team||a.rout||b.rout||a.moving===b.moving)return [.5,.5];
 const still=a.moving?b:a;
 if(still.townBlock||still.pinnedAt>time-.55)return [.5,.5];
 return a.moving?[.22,.78]:[.78,.22];
}
// Store the route the squad actually walked, not the leader's instantaneous
// facing. Rear ranks and different files arrive at a bend at different times.
const fieldStates=new WeakMap();
const seed=(i,salt)=>{const n=Math.imul((i+1)^salt,0x45d9f3b);return ((n^(n>>>16))>>>0)/4294967296;};
function fieldTick(s,q,dx,dy,dt,eligible){
 if(!eligible){fieldStates.delete(q);return;}
 const speed=Math.hypot(dx,dy)/Math.max(dt,.001);
 let st=fieldStates.get(q);
 if(!st&&speed<2)return;
 if(!st){st={yaw:q.face,weight:0,trace:[],people:new WeakMap(),phase:s.time};fieldStates.set(q,st);}
 const walking=speed>2;
 if(walking){
  const yaw=Math.atan2(dy,dx);
  st.yaw+=wrap(st.yaw,yaw)*(1-Math.exp(-dt*10));
  st.weight=clamp(st.weight+dt*2.15);
  const last=st.trace[0];
  if(!last||s.time-last.t>.038){
   st.trace.unshift({x:q.x,y:q.y,yaw:st.yaw,t:s.time});
   if(st.trace.length>22)st.trace.pop();
  }
 }else{
  st.weight=clamp(st.weight-dt*.94);
  // Stop sampling a moving history as the last ranks settle into the order.
  if(st.weight<=0)fieldStates.delete(q);
 }
}
function fieldTarget(s,q,u,i,loc){
 const st=fieldStates.get(q);
 if(!st)return null;
 const horse=q.role==='cavalry',key=u.i??i,lane=seed(key,913),timing=seed(key,2371),pace=seed(key,7151);
 // A marching soldier has an approximate place in the crowd, not a
 // reserved formation slot. Remember where they were standing at departure
 // to avoid making two halves cross the whole squad when the order comes in.
 let person=st.people.get(u);
 if(!person){
  const c=Math.cos(st.yaw),n=Math.sin(st.yaw),dx=u.x-q.x,dy=u.y-q.y;
  person={lead:clamp(dx*c+dy*n,-23,23)*.58+(pace-.5)*(horse?22:19),
          across:clamp(-dx*n+dy*c,-31,31)*.68+(lane-.5)*(horse?19:16)};
  st.people.set(u,person);
 }
 const lag=.075+clamp((13-person.lead)/37)*.34+timing*.16;
 const stamp=s.time-lag;
 let old={x:q.x,y:q.y,yaw:st.yaw,t:s.time};
 for(const t of st.trace){
  if(t.t>=old.t)continue;
  if(t.t<=stamp){
   const k=clamp((old.t-stamp)/(old.t-t.t));
   old={x:old.x+(t.x-old.x)*k,y:old.y+(t.y-old.y)*k,yaw:old.yaw+wrap(old.yaw,t.yaw)*k};break;
  }
  old=t;
 }
 const step=(s.time-st.phase)*(horse?3.3:2.7)+timing*6.283;
 const fore=person.lead+Math.sin(step)*2.3;
 const cross=person.across+Math.sin(step*.74+lane*6)*2.1;
 const c=Math.cos(old.yaw),n=Math.sin(old.yaw);
 const wx=clamp((old.x-q.x)*.33,-10,10),wy=clamp((old.y-q.y)*.33,-10,10);
 const w=st.weight;
 return {x:loc.x+(q.x+wx+c*fore-n*cross-loc.x)*w,
   y:loc.y+(q.y+wy+n*fore+c*cross-loc.y)*w,
   pace:1+(pace-.5)*.34*w,arrival:4+timing*4,organic:w};
}
// A formed wheel uses the history of the *ordered* facing. Inside files
// step first; later files walk their arc instead of inheriting the same yaw.
const wheels=new WeakMap();
function wheelTick(s,q,prior,wanted,eligible){
 if(!eligible){wheels.delete(q);return;}
 let w=wheels.get(q);
 const demand=wanted==null?0:wrap(prior,wanted),turn=wrap(prior,q.face);
 if(Math.abs(turn)<.001){if(w&&s.time-w.last>.59)wheels.delete(q);return;}
 const sign=Math.sign(turn);
 if(!w||w.sign!==sign){
  if(Math.abs(demand)<.34){wheels.delete(q);return;}
  w={sign,start:prior,total:Math.max(.35,Math.abs(demand)),swept:0,trace:[{t:s.time-.03,yaw:prior}]};
  wheels.set(q,w);
 }
 w.swept+=Math.abs(turn);w.last=s.time;
 w.total=Math.max(w.total,w.swept+Math.abs(demand-turn));
 w.trace.unshift({t:s.time,yaw:q.face});
 while(w.trace.length>2&&s.time-w.trace.at(-2).t>.69)w.trace.pop();
}
function wheelTarget(s,q,u,loc){
 const w=wheels.get(q);
 if(!w)return null;
 const cx=Math.cos(q.face),cy=Math.sin(q.face),dx=loc.x-q.x,dy=loc.y-q.y;
 const forward=dx*cx+dy*cy,side=-dx*cy+dy*cx;
 const outer=clamp(.5-side*w.sign/30),timing=seed(u.i,7607);
 const delay=.04+.25*outer+clamp(-forward/24)*.13+timing*.065;
 const stamp=s.time-delay;
 let a={t:s.time,yaw:q.face};
 for(const p of w.trace){
  if(p.t>=a.t)continue;
  if(p.t<=stamp){a={yaw:a.yaw+wrap(a.yaw,p.yaw)*clamp((a.t-stamp)/(a.t-p.t))};break;}
  a=p;
 }
 const fade=clamp(1-(s.time-w.last)/.58);
 const hump=Math.sin(Math.PI*clamp(w.swept/w.total))*fade;
 // A brief bias toward the inner shoulder makes its arc visibly tighter.
 // It fades to zero; the final command point and exact formation are unchanged.
 const pivot=w.sign*8*hump;
 const sx=-Math.sin(w.start)*pivot,sy=Math.cos(w.start)*pivot;
 const c=Math.cos(a.yaw),n=Math.sin(a.yaw);
 return {x:q.x+sx+c*forward-n*(side-pivot),y:q.y+sy+n*forward+c*(side-pivot),
   face:a.yaw,pace:.81+.31*outer,arrival:4.8+2.2*outer,organic:fade};
}
const api={wheelTick,wheelTarget,wheeling:q=>wheels.has(q),fieldTick,fieldTarget,fieldMarching:q=>q.moving&&fieldStates.has(q),yieldWeights,channeled,onSteps,reforming,posture,slot,horsePace,horseMomentum,REFORM};
root.RiverMarch=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
