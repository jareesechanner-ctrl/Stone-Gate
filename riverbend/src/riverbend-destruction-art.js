/* Riverbend destruction is read-only scene dressing. All positions are world-space. */
(function(root){
'use strict';
const recent=new WeakMap(),outerGateHistory=new WeakMap();
const duration=1.48,clamp=(p,a=0,b=1)=>Math.max(a,Math.min(b,p));
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const rnd=(seed,i)=>{
 const n=Math.sin((seed+1)*.811+i*56.4701)*11437.885;
 return n-Math.floor(n);
};
function stamp(s,id,hp){
 if(!Number.isFinite(hp)||!Number.isFinite(s.time))return null;
 let cache=recent.get(s);
 if(!cache||s.time<cache.time){cache={time:s.time,parts:new Map()};recent.set(s,cache);}
 cache.time=s.time;
 let p=cache.parts.get(id);
 // Opening a page with an existing ruin should not play its explosion.
 if(!p){p={hp,at:-Infinity};cache.parts.set(id,p);}
 else if(hp!==p.hp){
  if(p.hp>0&&hp<=0)p.at=s.time;
  else if(hp>p.hp)p.at=-Infinity;
  p.hp=hp;
 }
 const life=s.time-p.at;
 return life>=0&&life<duration?life:null;
}
const OPENING_SPLINTER_TIME=.44, HIT_TIME=.23;
function outerGateBeat(s){
 const hp=s.gates?.outer,t=s.time;
 if(!Number.isFinite(hp)||!Number.isFinite(t))return {phase:hp>0?'intact':'open',age:null};
 let b=outerGateHistory.get(s);
 if(!b||t<b.time||hp>b.hp){
  b={hp,time:t,hit:-Infinity,opening:-Infinity};outerGateHistory.set(s,b);
 }else if(hp<b.hp){
  b.hit=t;
  if(hp<=0&&b.hp>0)b.opening=t;
 }
 b.hp=hp;b.time=t;
 if(hp<=0){
  const age=t-b.opening;
  return age<OPENING_SPLINTER_TIME?{phase:'splinter',age}:age<duration?{phase:'dust',age}:{phase:'open',age:null};
 }
 const age=t-b.hit;
 return age<HIT_TIME?{phase:'impact',age}:{phase:'intact',age:null};
}
function outerDebrisFootprints(e,index,w,d,angle){
 const seed=Math.round(e.x*3+e.y*13);
 const x=e.x+e.w*(.45+.52*rnd(seed,index*6+7)),edge=e.y+e.d*(index%2?.79:.06);
 const y=edge+e.d*.15*rnd(seed,index*6+8),upper=index%2===1;
 return rockGeometry(x,y,w,d,angle).map(([x,y])=>[clamp(x,e.x,e.x+e.w),
  clamp(y,upper?e.y+e.d*.76:e.y,upper?e.y+e.d:e.y+e.d*.24)]);
}
function doorLeafPose(e,side,t,z){
 const u=clamp((e.beat?.age??0)/OPENING_SPLINTER_TIME),lag=side?clamp((u-.07)/.93):u;
 const slide=1-(1-lag)**3,hinge=side?.985:.015,along=(t-hinge)*e.d;
 const yaw=1.43*slide,drop=.96*lag**1.42;
 const x0=e.x+e.w*.5;
 return [x0+Math.abs(along)*Math.sin(yaw)*.90+3*slide+z*drop*.27,
         e.y+(hinge+(t-hinge)*Math.cos(yaw)+((side?1:-1)*.032)*lag)*e.d,
         Math.max(.55,z*(1-drop)-1.8*drop)];
}
const damage=(hp,max)=>Number.isFinite(hp)&&Number.isFinite(max)&&max>0?clamp(1-hp/max):0;
function path(c,p,fill,edge,width=.60){
 c.beginPath();c.moveTo(...p[0]);for(const a of p.slice(1))c.lineTo(...a);
 if(fill){c.closePath();c.fillStyle=fill;c.fill();}
 if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
}
const rockColors=[['#a29781','#736958','#534d41'],['#bdad8c','#85765f','#605647'],['#898875','#686c5a','#4f584b'],['#979787','#727969','#515b4d']];
const timberColors=[['#876851','#695344','#463a32'],['#6d5446','#58423a','#3f352f'],['#765444','#563c35','#3c322e']];
const tone=(kind,e)=>kind==='house-ruin'?(e.district==='quay'?'quay':e.kit==='market-hall'?'market':'house'):kind==='wall-rubble'?'wall':'gate';
function rockGeometry(x,y,w,d,angle){
 const co=Math.cos(angle),si=Math.sin(angle);
 const p=(a,b)=>[x+w*a*co-d*b*si,y+w*a*si+d*b*co];
 return [p(-.47,-.37),p(.17,-.48),p(.48,-.15),p(.37,.38),p(-.27,.46),p(-.49,.17)];
}
function chipped(c,v,D,p,z,colors){
 const top=p.map(a=>D.raised(v,...a,z)),near=D.sceneDepth(v,{p});
 for(let i=0;i<p.length;i++){
  const j=(i+1)%p.length;
  if((D.groundDepth(v,...p[i])+D.groundDepth(v,...p[j]))*.5<near-2.8)continue;
  path(c,[p[i],p[j],top[j],top[i]],colors[1+(i%2)]);
 }
 path(c,top,colors[0]);
}
function cloud(c,v,D,e,phase,seed){
 const t=e.collapseAge/duration,k=1-t;
 if(!(k>0))return;
 const {x,y,w,d}=e,n=[4,8,8,6,5,3][phase];
 c.save();
 // Stretch breakup over six overlapping poses instead of one large flash.
 for(let i=0;i<n;i++){
  const start=i*.031,u=clamp((t-start)/(1-start));
  if(t<start)continue;
  const a=rnd(seed,i+13)*6.28318,l=(.08+u*.34)*( .42+rnd(seed,i+29)*.55);
  const xx=x+w*(.5+Math.cos(a)*l),yy=y+d*(.5+Math.sin(a)*l);
  const r=(1.45+Math.min(w,d)*.17*rnd(seed,i+48))*(.66+1.38*u),z=(phase<3?6:3.5)*Math.sin(Math.PI*u*.76)+3*k;
  const p=D.raised(v,xx,yy,z);
  c.save();c.translate(...p);c.transform(...v.billboard);
  c.globalAlpha=.58*k*k*(.64+rnd(seed,i+37)*.36);
  c.beginPath();c.ellipse(0,0,r,r*.69,a*.3,0,Math.PI*2);c.fillStyle=i%2?'#b9a78c':'#d2bd98';c.fill();
  c.restore();
 }
 if(phase<3)for(let i=0;i<7;i++){
  const a=rnd(seed,i+123)*6.28318,l=.18+t*.61,xx=x+w*(.5+.43*Math.cos(a)*l),yy=y+d*(.5+.43*Math.sin(a)*l);
  const z=Math.sin(Math.PI*(.18+t*.88))*(8+rnd(seed,i+19)*14)*k;
  const p=D.raised(v,xx,yy,z);c.globalAlpha=k*.82;
  path(c,[[p[0]-1.3,p[1]-.1],[p[0]-.2,p[1]-1.25],[p[0]+1.1,p[1]-.63],[p[0]+.70,p[1]+1.25]],i%2?'#ae9677':'#6d5949');
 }
 c.restore();
}
function ruin(c,v,D,e){
 const {x,y,w,d,kind}=e,k=tone(kind,e),seed=Math.round(x*3+y*13);
 const phase=e.collapseAge==null?6:Math.min(5,Math.floor(e.collapseAge/duration*6));
 const P=(a,b,z=0)=>D.raised(v,x+a*w,y+b*d,z),f=kind==='house-ruin'?.12:.24;
 // Respect the movement lane: broken gate/wall stones cluster at the sides.
 const ground=[P(.07,.10),P(.28,.055),P(.88,.10),P(.96,.42),P(.91,.90),P(.64,.94),P(.11,.86),P(.055,.57)];
 if(kind==='house-ruin'){
  const plinth=rockGeometry(x+w*.5,y+d*.5,w*.93,d*.91,0);
  chipped(c,v,D,plinth,1.3,['#7b7766','#62594a','#574e42']);
  path(c,ground,k==='market'?'#70675175':k==='quay'?'#4b5d5472':'#5a584b8d');
 }
 const items=[];
 const amount=k==='wall'?22:k==='gate'?15:k==='market'?13:16;
 for(let i=0;i<amount;i++){
  const a=rnd(seed,i*6+7),b=rnd(seed,i*6+8);
  const q=kind==='wall-rubble'?(i%2?.73:.055)+b*.22:k==='gate'?(.055+b*.16)+(i%2)*.71:.11+.78*b;
  const t=k==='gate'&&w>d?(i%2?.76:.055)+a*.16:.09+.82*a;
  const g=k==='gate'&&w>d?.12+b*.76:q;
  const wood=k!=='wall'&&(k==='gate'||i%3===0),span=(v.scale>.52?1:1.17)*(1.7+rnd(seed,i*6+10)*(wood?4.9:3));
  const rot=rnd(seed,i*6+11)*6.28;
  const p=e.outer?outerDebrisFootprints(e,i,span*1.38,span*.37,rot):
   rockGeometry(x+t*w,y+g*d,span,wood?span*.37:span*.68,rot).map(([xx,yy])=>[clamp(xx,x,x+w),clamp(yy,y,y+d)]);
  const z=(wood?.64:.87)+rnd(seed,i*6+12)*(kind==='house-ruin'?3.2:2.35);
  items.push({p,z,col:wood?timberColors[i%3]:rockColors[i%4]});
 }
 if(k==='wall')for(const [a,b,za,j] of [[.13,.12,5.6,0],[.29,.17,4.6,2],[.70,.90,5.3,1],[.86,.87,5.7,2]]){
  const p=rockGeometry(x+a*w,y+b*d,7,5,(j+.4)*1.22);
  items.push({p,z:za,col:rockColors[j]});
 }
 if(kind==='house-ruin'){
  // Market posts, quay loading beams and an ordinary gable leave different low remnants.
  const remains=k==='market'?[[.12,.18,5.1],[.34,.85,3.9],[.86,.76,4.7]]:k==='quay'?[[.21,.23,3.4],[.76,.33,4.7],[.34,.83,2.8]]:[[.18,.22,3.9],[.72,.68,3.2]];
  for(const [a,b,h] of remains)items.push({p:rockGeometry(x+a*w,y+b*d,k==='quay'?6.9:2.4,k==='quay'?2.2:2.5,seed%3*.06),z:h,col:timberColors[k==='market'?2:0]});
  for(let i=0;i<3;i++){
   const a=f+i*.21,b=.19+(i%2)*.45;
   path(c,[P(a,b,1.66),P(a+.19,b+.06,1.7),P(a+.2,b+.13,1.65),P(a+.015,b+.08,1.72)],'#795949','#483a32');
  }
 }
 if(!e.outer||e.collapseAge==null||e.collapseAge>=.22)for(const e of items.sort((a,b)=>D.sceneDepth(v,a)-D.sceneDepth(v,b)))chipped(c,v,D,e.p,e.z,e.col);
 if(phase<6)cloud(c,v,D,e,phase,seed);
}
function cracks(c,v,D,e){
 if(e.cut||e.damage<.13)return;
 const {p,kind,h}=e,level=e.damage,wood=kind==='gate',wall=kind==='wall',roof=e.roofHeight;
 const edges=p.map((a,i)=>({a,b:p[(i+1)%p.length],i}));
 const near=D.sceneDepth(v,e);
 const seed=Math.round(p[0][0]*11+p[0][1]*29);
 const count=level>.70?3:level>.37?2:1;
 for(const {a,b,i} of edges){
  if((D.groundDepth(v,...a)+D.groundDepth(v,...b))*.5<near-.02||e.endMask&(1<<i))continue;
  const Q=(t,z)=>D.raised(v,...mix(a,b,clamp(t,.045,.955)),z);
  for(let j=0;j<count;j++){
   const t=.22+j*.25+(rnd(seed,j+2)-.5)*.085,at=(wall?.64:wood?.75:.60)*h+(rnd(seed,j+12)-.5)*h*.22,run=h*(.14+level*.23);
   const p=[Q(t-.05,at),Q(t+.015,at-run*.28),Q(t-.03,at-run*.50),Q(t+.046,at-run*.74),Q(t+.064,at-run)];
   const dark=wood?'#26251f':wall?'#323d34':'#47392d';
   if(count>1)path(c,[p[1],Q(t+.14,at-run*.32),Q(t+.19,at-run*.51)],null,dark,.72);
   path(c,p,null,dark,.86+level*.82);
   path(c,[Q(t-.063,at-.28),Q(t,at-run*.28-.4),Q(t-.044,at-run*.51)],null,wall?'#bdaf8c88':'#c5aa8274',.63);
   if(level>.57)path(c,[Q(t-.07,at-.89),Q(t-.13,at-.53),Q(t-.14,at-3.25),Q(t-.081,at-4.1)],wall?'#68695a':'#695143');
  }
 }
 if(wall&&level>.30){
  const {x,y,w,d}=e,Q=(t,k)=>D.raised(v,x+w*t,y+d*k,h+.49);
  const side=.33+.21*rnd(seed,50),n=level>.65?2:1;
  for(let i=0;i<n;i++){
   const a=side+i*.19;
   path(c,[Q(.20,a-.07),Q(.34,a+.014),Q(.42,a-.045),Q(.53,a+.095),Q(.68,a+.052),Q(.81,a+.11)],null,'#44473e',.96);
   path(c,[Q(.34,a+.035),Q(.42,a-.023),Q(.53,a+.13),Q(.68,a+.082)],null,'#b3a788a1',.64);
  }
 }
 if(kind==='house'&&roof&&level>.33){
  // Keep damaged tiles close to the ridge, not floating on the unpainted roof plane.
  const {x,y,w,d,roofSpec}=e,wide=e.kit||w>d*1.18;
  const [x0,y0,x1,y1]=roofSpec?.rect||[0,0,1,1];
  const T=(t,side,z)=>D.raised(v,x+w*(x0+(x1-x0)*(wide?t:side)),y+d*(y0+(y1-y0)*(wide?side:t)),z);
  const crossDepth=wide?D.groundDepth(v,x,y+d)-D.groundDepth(v,x,y):
    D.groundDepth(v,x+w,y)-D.groundDepth(v,x,y);
  const slide=.14+.095*level,side=crossDepth>=0?1:-1;
  const a=.36+rnd(seed,1)*.18,ridge=roofSpec?.g??roof,eave=roofSpec?.h??h,base=roofSpec?.ridge??.48;
  const z=ridge-(ridge-eave)*slide/(side>0?1-base:base);
  path(c,[T(a-.14,base+side*.018,ridge-.24),T(a+.03,base+side*.06,ridge-.9),T(a+.15,base+side*slide,z),T(a-.13,base+side*slide*.76,z+.35)],'#494741a0','#463c34af',.56);
  if(level>.70)path(c,[T(a-.13,base+side*slide*.76,z+.48),T(a+.04,base+side*slide*.46,z+1.2),T(a+.15,base+side*slide,z+.17)],null,'#a68c6b9a',.88);
 }
}
function fracturedFace(c,v,D,e,i){
 const a=e.p[i],b=e.p[(i+1)%e.p.length],near=D.sceneDepth(v,e);
 if((D.groundDepth(v,...a)+D.groundDepth(v,...b))*.5<near-.04)return;
 const h=e.h,Q=(t,z)=>D.raised(v,...mix(a,b,t),z);
 const border=[.05,.13,.22,.34,.41,.51,.61,.67,.74,.89,.95];
 for(let j=0;j<border.length-1;j++){
  const lo=border[j],hi=border[j+1],cut=(.52+.26*rnd(241,j*3))*h;
  path(c,[Q(lo,h-.19),Q(hi,h-.19),Q(hi-.006,cut+((j%3)-1)*2.3),Q(lo+.015,cut-4+((j%2)*4))],['#837d6d','#756e5e','#68665b','#958a74'][j%4]);
  path(c,[Q(lo+.002,cut+1.6),Q(lo+.016,cut-2.8),Q(hi-.025,cut-4.2)],null,'#484638',.98);
  path(c,[Q(lo+.020,cut-2.45),Q(hi-.019,cut-4.1)],null,'#beb29a',.60);
 }
 const n=8;
 for(let j=0;j<n;j++){
  const k=(j+.39)/n,r=.038+rnd(57,j)*.02,z=h*(.28+.30*rnd(21,j*3));
  path(c,[Q(k-r,z),Q(k-r*.22,z+3.4),Q(k+r,z+2.2),Q(k+r*.64,z-.63)],j%2?'#9e9076':'#857b67','#5c594b',.56);
 }
}
// Confirmed projectile contacts only. Traces are presentation cache entries, never game state.
const impacts=new WeakMap(),ignitions=new WeakMap();
const hitLife=1.24,scorchLife=14;
function gallery(s,dict){
 let g=dict.get(s);
 if(!g||s.time<g.time){g={time:s.time,records:new Map()};dict.set(s,g);}
 g.time=s.time;
 return g.records;
}
function recordImpact(s,p,target){
 if(!Number.isFinite(s.time)||!Number.isFinite(p?.tx)||!Number.isFinite(p.ty)||!['catapult','fire-arrow'].includes(p.kind))return;
 const building=target?.marked===true&&target.hp>0;
 const currentEngine=target&&!target.marked&&target.hp>0&&Math.hypot(p.tx-target.x,p.ty-target.y)<17;
 const terrain=root.RiverWeather?.terrain(s,p.tx,p.ty)?.base||'dirt';
 const material=p.target==='breach'||terrain==='rubble'||terrain==='stone'?'masonry':building||currentEngine?'wood':terrain==='water'?'water':terrain==='grass'?'grass':'dirt';
 const g=gallery(s,impacts);
 for(const [id,e] of g)if(s.time-e.at>scorchLife)g.delete(id);
 const id=[p.kind,p.team,p.tx,p.ty,s.time,p.x,p.y].join(':');
 const asset=p.kind==='fire-arrow'&&building?'ignition':material;
 const e={x:p.tx,y:p.ty,team:p.team,material,asset,at:s.time,seed:Math.round(p.tx*13+p.ty*7+s.time*36),
  onGround:!building&&!currentEngine&&p.target!=='breach',kind:p.kind};
 g.set(id,e);if(g.size>28)g.delete(g.keys().next().value);
}
function impactRead(s,visible){
 const out=[],g=gallery(s,impacts);
 for(const [id,e] of g){
  const age=s.time-e.at;
  if(age<0||age>scorchLife){g.delete(id);continue;}
  if(visible?.(e))out.push({...e,age});
 }
 return out;
}
function fireshape(c,pose,r,c0,c1,tilt=0){
 const [x,y]=pose,u=r*.45;
 path(c,[[x-u,y],[x-u*1.13,y-r*.37],[x-tilt*.31,y-r*.77],[x+tilt,y-r],[x+tilt*.68+u*.15,y-r*.52],[x+u*.99,y-r*.34],[x+u*.77,y+.6]],c0);
 if(c1)path(c,[[x-u*.46,y],[x-1,y-r*.28],[x+tilt*.38,y-r*.53],[x+u*.61,y-r*.24],[x+u*.45,y+.2]],c1);
}
function patch(c,e){
 if(!e.onGround||e.material==='water'||e.asset==='ignition')return;
 const t=e.age/scorchLife,r=e.kind==='catapult'?11.4:4.7;
 const ring=(side,ox=0,oy=0)=>Array.from({length:13},(_,i)=>{
  const a=i*Math.PI*2/13,u=(.77+.28*rnd(e.seed,i+27))*side*r;
  return [e.x+ox+Math.cos(a)*u,e.y+oy+Math.sin(a)*u*.71];
 });
 c.save();c.globalAlpha=(1-t*.88)*Math.min(1,.45+e.age*6);
 if(e.kind==='fire-arrow')path(c,ring(1.15),'#35382a85');
 else if(e.material==='grass'||e.material==='dirt'){
  const grass=e.material==='grass';
  path(c,ring(1.20),grass?'#565d42b0':'#695945aa');
  path(c,ring(.95),grass?'#887451':'#a08766');
  path(c,ring(.68,.14,-.55),grass?'#534638':'#665242');
  path(c,ring(.44,-.8,-.9),grass?'#443c32':'#514538');
  for(let i=0;i<8;i++){
   const a=rnd(e.seed,i+55)*Math.PI*2,b=r*(.56+.7*rnd(e.seed,i+76));
   const x=e.x+Math.cos(a)*b,y=e.y+Math.sin(a)*b*.72;
   path(c,rockGeometry(x,y,2.9,1.3,a),grass?(i%2?'#84906a':'#827256'):(i%2?'#af9773':'#9c8261'));
  }
 }else if(e.material==='masonry'){
  path(c,ring(.95),'#534f43a3');
  for(let i=0;i<7;i++){
   const a=i*6.283/7+rnd(e.seed,i+15)*.42,L=r*(.5+rnd(e.seed,i+53)*.6);
   const xp=e.x+Math.cos(a)*L,yp=e.y+Math.sin(a)*L*.71;
   path(c,[[e.x,e.y],[mix([e.x,e.y],[xp,yp],.52)[0]-.8,mix([e.x,e.y],[xp,yp],.52)[1]+1.1],[xp,yp]],null,'#514e43',.79);
   path(c,rockGeometry(xp,yp,3.7,2.4,a),rockColors[i%4][0]);
  }
 }else path(c,ring(.87),'#6557496c');
 c.restore();
}
function contact(c,v,D,e){
 const t=e.age/hitLife;if(t>=1)return;
 const fire=e.kind==='fire-arrow',stone=e.material==='masonry',water=e.material==='water';
 const k=1-t,project=(x,y,z)=>v?.mode==='battle'&&D?D.raised(v,x,y,z):[x,y-z];
 const n=fire?4:water?9:11;
 c.save();
 for(let i=0;i<n;i++){
  const f=(i%4)*.046,u=clamp((t-f)/(1-f));if(t<f)continue;
  const a=6.283*rnd(e.seed,i+9),speed=4+14*rnd(e.seed,i+12);
  const x=e.x+Math.cos(a)*speed*u,y=e.y+Math.sin(a)*speed*u*.74;
  const r=(1.1+2.8*rnd(e.seed,i+67))*(.7+u*2.4),arc=Math.sin(Math.PI*u*.82);
  const z=arc*(water?7:fire?5:8)+2*(1-u);
  const p=project(x,y,z);
  c.save();c.translate(...p);if(v?.mode==='battle')c.transform(...v.billboard);
  c.globalAlpha=(1-u)**2*(fire?.3:.54);c.beginPath();c.ellipse(0,0,r,r*.61,0,0,Math.PI*2);
  c.fillStyle=fire?'#645849':water?'#c7d8cc':stone?'#c2c0ac':['#c4ad87','#a88e6c','#d4b78b'][i%3];
  c.fill();c.restore();
 }
 if(t<.58&&!fire)for(let i=0;i<9;i++){
  const a=6.283*rnd(e.seed,i+36),u=(t/.58),r=(2.8+rnd(e.seed,i+88)*16)*u,z=Math.sin(Math.PI*u)*(7+rnd(e.seed,i+47)*19);
  const p=project(e.x+Math.cos(a)*r,e.y+Math.sin(a)*r*.70,z);
  c.globalAlpha=.85*(1-u);
  path(c,rockGeometry(...p,3.1,2.5,a+2.15*u),water?'#d4e1d5':stone?rockColors[i%4][0]:e.material==='grass'?'#777551':'#9a805f');
 }
 if(fire&&t<.26){
  c.globalAlpha=(1-t/.26)*.8;
  fireshape(c,project(e.x,e.y,e.asset==='ignition'?5:0),3.5+t*12,'#eaaa5a','#fff0bc',.8);
 }
 c.restore();
}
function burnRead(s,b){
 const g=gallery(s,ignitions),active=b.hp>0&&b.burnUntil>s.time,prev=g.get(b.id);
 if(active){
  const state=prev?.active?prev:{active:true,at:s.time,smolderAt:null};
  g.set(b.id,state);
  return {stage:s.time-state.at<.25?'ignite':s.time-state.at<.7?'flare':'flame',age:s.time-state.at,time:s.time};
 }
 if(!prev)return null;
 if(prev.active){prev.active=false;prev.smolderAt=s.time;}
 const since=s.time-prev.smolderAt;
 return {stage:since<3.3?'smolder':'scorched',age:since,time:s.time};
}
function houseFire(c,v,D,e){
 const b=e.fire;if(!b||e.cut)return;
 const spec=e.roofSpec,[[lo,low],[hi,high]]=spec?[[spec.rect[0],spec.rect[1]],[spec.rect[2],spec.rect[3]]]:[[0,0],[1,1]];
 const {x,y,w,d}=e,ruin=e.kind==='house-ruin',loft=ruin?2.5:spec?.g??(e.h+4.7);
 const P=(a,k,z)=>D.raised(v,x+w*(lo+(hi-lo)*a),y+d*(low+(high-low)*k),z);
 const wind=e.wind||{x:0,y:0},wx=wind.x||0,wy=wind.y||0,W=v.projectVector(wx,wy);
 const a=.44+.09*Math.sin((x+y)*.541),k=spec?.ridge??.49,p=P(a,k,loft-.12);
 c.save();
 const charred=[P(a-.16,k,loft-.18),P(a-.1,k-.14,loft-2.1),P(a+.022,k-.10,loft-1.73),P(a+.10,k-.13,loft-2.28),P(a+.16,k+.08,loft-1.46),P(a+.05,k+.14,loft-2.18),P(a-.11,k+.09,loft-1.38)];
 path(c,charred,'#302d2788');
 if(b.stage==='scorched'){c.restore();return;}
 const sm=b.stage==='smolder',fade=sm?clamp(1-b.age/3.3):1,seed=Math.round(x+y);
 for(let i=0;i<(sm?4:7);i++){
  const t=((b.time*.76+i*.127)%1),z=loft+2+t*(sm?11:22),f=P(a,k,z),r=(1+t*5.9)*(sm?.78:1);
  c.save();c.translate(f[0]+wx*t*8+Math.sin(i+b.time)*2,f[1]+wy*t*8);c.transform(...v.billboard);
  c.globalAlpha=fade*(1-t)**1.1*(sm?.37:.53);c.beginPath();c.ellipse(0,0,r,r*.68,0,0,Math.PI*2);
  c.fillStyle=i%2?'#5e574b':'#877965';c.fill();c.restore();
 }
 if(!sm){
  c.save();c.translate(...p);c.transform(...v.billboard);
  const power=b.stage==='ignite'?3+b.age*8:b.stage==='flare'?7.9:5.9;
  for(let i=0;i<3;i++){
   const wave=.75+rnd(seed,i+77)*.35+(Math.sin(b.time*(9+i*1.9)+i*5)*.22),r=power*wave;
   fireshape(c,[(i-1)*3.14,(i%2)*.6],r,i%2?'#b27240':'#dd9854','#ffda8e',clamp(W.x*3+Math.sin(b.time*11+i)*2,-3.2,3.2));
  }
  c.restore();
 }else if(fade>.36){
  c.globalAlpha=fade*.81;
  for(let i=0;i<3;i++){
   const z=P(a-.08+i*.08,k,loft-.37);
   path(c,rockGeometry(...z,1.0,1.5,0),'#dc905a');
  }
 }
 c.restore();
}
const api={stamp,damage,ruin,cracks,duration,outerGateBeat,doorLeafPose,outerDebrisFootprints,recordImpact,impactRead,patch,contact,burnRead,houseFire,fracturedFace};
root.RiverDestructionArt=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
