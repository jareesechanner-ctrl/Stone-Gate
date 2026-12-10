/* Localized, read-only gatehouse choreography. Battle coordinates and time only. */
(function(root){
'use strict';
const views=new WeakMap(), life={block:.30,hit:.23,yield:.46,close:.40};
const smooth=t=>Math.sin(Math.PI*Math.max(0,Math.min(1,t)));
const near=(p,a,r)=>Math.hypot(p.x-a.x,p.y-a.y)<=r;
const inGate=(map,p)=>p.z===0&&p.x>map.gateArt.outer.x-6&&near(p,map.objectives.gatehouse,102);
const read=s=>{
 let st=views.get(s);
 if(!st){st={hits:[],marks:new WeakMap(),active:new Map(),samples:new Map(),last:-1};views.set(s,st);}
 return st;
};
function mark(st,u,kind,at,dx,dy,weight=1){
 let m=st.marks.get(u);if(!m){m={};st.marks.set(u,m);}
 m[kind]={kind,at,dx,dy,weight};
}
function observe(s,map,a,u,b,v,protectedHit){
 if(!a||!b||!u||!v||u.z!==0||v.z!==0||u.hp<=0||v.hp<=0||a.team===b.team)return false;
 const p={x:(u.x+v.x)/2,y:(u.y+v.y)/2,z:0};
 if(!inGate(map,p))return false;
 const st=read(s),d=Math.hypot(u.x-v.x,u.y-v.y)||1,dx=(u.x-v.x)/d,dy=(u.y-v.y)/d,time=s.time;
 for(const [ally,foe,xx,yy] of [[a,b,-dx,-dy],[b,a,dx,dy]])st.active.set(ally,{foe,dx:xx,dy:yy,at:time});
 mark(st,v,protectedHit?'block':'hit',time,dx,dy);
 const kind=protectedHit?'block':'hit';
 if(!st.hits.some(e=>time-e.at<.093&&e.kind===kind&&near(e,p,12))){
  if(st.hits.length>=40)st.hits.shift();
  st.hits.push({...p,at:time,a,u,b,v,kind,dx,dy});
 }
 return true;
}
function snapshot(st,s,q,lane){
 const time=s.time,{dx,dy}=lane;
 if(time-lane.at>1.15||q.rout||q.travel||q.inBuilding){st.active.delete(q);st.samples.delete(q);return;}
 const prev=st.samples.get(q);if(prev&&time-prev.at<.16)return;
 const units=q.units.filter(u=>u.hp>0&&u.z===0&&!u.fall&&!(u.downUntil>time));
 const axis=u=>u.x*dx+u.y*dy,cross=u=>-u.x*dy+u.y*dx;
 const front=units.filter(u=>u.frontRank).map(u=>({axis:axis(u),cross:cross(u)}));
 const samples=new Map();
 for(const u of units){
  const x=axis(u),y=cross(u),candidates=front.filter(f=>Math.abs(f.cross-y)<12&&f.axis>x+.5);
  const edge=candidates.length?Math.min(...candidates.map(f=>f.axis)):undefined;
  const gap=edge===undefined?undefined:edge-x;
  const before=prev?.units.get(u);
  if(before&&prev.dx*dx+prev.dy*dy>.94){
   const advance=(u.x-before.x)*dx+(u.y-before.y)*dy;
   if(u.frontRank&&q.givingGround&&advance<-.34)mark(st,u,'yield',time,dx,dy,Math.min(1,-advance*.76+.35));
   // A rear file must physically advance AND close on the row in its lane.
   if(!u.frontRank&&advance>.72&&gap!==undefined&&before.gap!==undefined&&
      before.gap-gap>.42&&gap<12&&lane.at>=time-.55)mark(st,u,'close',time,dx,dy,Math.min(1,advance*.4+.25));
  }
  samples.set(u,{x:u.x,y:u.y,gap});
 }
 st.samples.set(q,{at:time,dx,dy,units:samples});
}
function readCue(s,u){
 const m=views.get(s)?.marks.get(u);if(!m)return null;
 const entries=Object.values(m).filter(e=>s.time>=e.at&&s.time-e.at<life[e.kind]);
 if(!entries.length)return null;
 const h=entries.filter(e=>e.kind==='block'||e.kind==='hit').sort((a,b)=>b.at-a.at)[0];
 const mvt=entries.filter(e=>e.kind==='yield'||e.kind==='close').sort((a,b)=>b.at-a.at)[0];
 const phase=e=>e?{...e,progress:(s.time-e.at)/life[e.kind]}:null;
 return {impact:phase(h),step:phase(mvt)};
}
function frame(s,visible){
 const st=views.get(s);if(!st||s.mode!=='battle')return {effects:[],parties:new Set()};
 if(st.last!==s.time){
  st.last=s.time;st.hits=st.hits.filter(p=>s.time-p.at<.54);
  for(const [q,lane] of st.active)snapshot(st,s,q,lane);
 }
 const parties=new Set();
 for(const [q,lane] of st.active)if(visible(q)&&visible(lane.foe)){parties.add(q.id);parties.add(lane.foe.id);}
 const effects=st.hits.filter(p=>p.at<=s.time&&visible(p.a,p.u)&&visible(p.b,p.v));
 return {effects,parties};
}
function paint(ctx,view,depth,p,at){
 const t=(at-p.at)/.54, k=Math.max(0,1-t);
 if(k<=0)return;
 ctx.save();
 for(let i=0;i<4;i++){
  const along=i-1.5,cross=(i%2?.8:-.7)*(2+t*6);
  const x=p.x+cross*p.dx-along*(2+t*3)*p.dy,y=p.y+cross*p.dy+along*(2+t*3)*p.dx;
  ctx.beginPath();ctx.ellipse(x,y,2.3+t*4,1.4+t*2,0,0,Math.PI*2);
  ctx.fillStyle=i%2?'#cec198':'#98836e';ctx.globalAlpha=k*k*.32;ctx.fill();
 }
 // A shield's actual protection gets a bright, short contact cue. Uncovered hits only get dust.
 if(p.kind==='block'&&t<.34){
  const [x,y]=depth.raised(view,p.x,p.y,6+t*12);
  ctx.translate(x,y);ctx.transform(...view.billboard);
  const k=1-t/.34;ctx.globalAlpha=.91*k;
  ctx.strokeStyle='#fff2c3';ctx.lineCap='round';ctx.lineWidth=1.2;
  ctx.beginPath();ctx.moveTo(-2.4*k,.7);ctx.lineTo(2.9*k,-1.4);ctx.moveTo(-.8,2.1*k);ctx.lineTo(.7,-2.7*k);ctx.stroke();
 }
 ctx.restore();
}
const api={observe,frame,readCue,paint,smooth};
root.RiverGatehouseArt=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
