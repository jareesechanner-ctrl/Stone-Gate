/* Shared deterministic atmosphere, ground conditions and stamina for the fictional battle. */
(function (global) {
'use strict';
const modes=Object.freeze({dry:Object.freeze({title:'Dry',rain:0}),rain:Object.freeze({title:'Steady rain',rain:1})});
const terrainKinds=new Set(['dirt','stone','stairs','grass','rubble','water']);
const clamp=(n,low=0,high=1)=>Math.max(low,Math.min(high,n));
const get=(o,k,f)=>Number.isFinite(o?.[k])?o[k]:f;
const loc=(map,value)=>{
 const p=typeof value==='string'?map.nodes?.[value]:value;
 if(Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]))return [p[0],p[1]];
 if(Number.isFinite(p?.x)&&Number.isFinite(p?.y))return [p.x,p.y];
 return null;
};
function zone(map,z){
 if(!terrainKinds.has(z?.kind))return null;
 const shape={kind:z.kind,z:Number.isFinite(z.z)?z.z:null};
 if(Array.isArray(z.path)){
  const pp=z.path.map(p=>loc(map,p));if(pp.length<2||pp.some(p=>!p))return null;
  return {...shape,path:pp,width:clamp(get(z,'width',20),1,120)};
 }
 if(Array.isArray(z.polygon)){
  const pp=z.polygon.map(p=>loc(map,p));return pp.length>=3&&pp.every(Boolean)?{...shape,polygon:pp}:null;
 }
 if([z.x,z.y,z.w,z.h].every(Number.isFinite)&&z.w>0&&z.h>0)return {...shape,x:z.x,y:z.y,w:z.w,h:z.h};
 return null;
}
function init(s,map={},mode='dry'){
 if(s.weather)return s.weather;
 const cfg=map.weatherTerrain;
 if(!cfg)return null;
 const w=cfg.wind, norm=Math.max(1,Math.hypot(get(w,'x',0),get(w,'y',0)));
 s.weather={mode:'dry',wet:0,default:terrainKinds.has(cfg.default)?cfg.default:'dirt',
  wind:{x:get(w,'x',0)/norm,y:get(w,'y',0)/norm},
  rainStart:clamp(get(cfg,'rainStart',.32)),
  rainBuildTime:clamp(get(cfg,'rainBuildTime',26),2,180),
  zones:(cfg.zones||[]).map(z=>zone(map,z)).filter(Boolean)};
 setMode(s,mode);
 return s.weather;
}
function setMode(s,mode){
 if(!s.weather||!Object.hasOwn(modes,mode))return false;
 s.weather.mode=mode;s.weather.wet=mode==='rain'?s.weather.rainStart:0;
 return true;
}
function tick(s,dt){
 const w=s.weather;
 if(!w||s.paused||s.mode==='deploy'||s.mode==='ended'||!Number.isFinite(dt)||dt<=0)return;
 w.wet=clamp(w.wet+dt*(w.mode==='rain'?1:-.45)/w.rainBuildTime);
}
function segmentDistance2(x,y,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],len2=dx*dx+dy*dy;
 const t=len2?clamp(((x-a[0])*dx+(y-a[1])*dy)/len2):0;
 return (x-a[0]-dx*t)**2+(y-a[1]-dy*t)**2;
}
function inZone(x,y,z,o){
 if(o.z!==null&&o.z!==z)return false;
 if(o.path){for(let i=1;i<o.path.length;i++)if(segmentDistance2(x,y,o.path[i-1],o.path[i])<=(o.width*.5)**2)return true;return false;}
 if(o.polygon){
  let inside=false;
  for(let i=0,j=o.polygon.length-1;i<o.polygon.length;j=i++){
   const a=o.polygon[i],b=o.polygon[j];
   if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
 }
 return x>=o.x&&x<=o.x+o.w&&y>=o.y&&y<=o.y+o.h;
}
function rubble(s,x,y){
 return !!s.buildings?.some(b=>b.hp<=0&&Number.isFinite(b.x)&&Number.isFinite(b.y)&&Number.isFinite(b.w)&&Number.isFinite(b.h)&&
  x>=b.x&&y>=b.y&&x<=b.x+b.w&&y<=b.y+b.h);
}
function terrain(s,x,y,z=0){
 const w=s.weather;
 let kind='ground';
 if(w){
  kind=w.default;
  if(z>0)kind='stone';
  else if(rubble(s,x,y))kind='rubble';
  else for(let i=w.zones.length-1;i>=0;i--)if(inZone(x,y,z,w.zones[i])){kind=w.zones[i].kind;break;}
 }
 const wet=kind==='dirt'||kind==='grass'?(w?.wet??0)*(kind==='grass'?.75:1):0;
 const muddy=wet>=.26;
 const speed=kind==='rubble'?[.84,.69,.76,.5]:kind==='water'?[.67,.53,.5,0]:[1-.15*wet,1-.25*wet,1-.25*wet,1-.43*wet];
 return {kind:kind==='dirt'&&muddy?'mud':kind,base:kind,wet,muddy,rubble:kind==='rubble',paceFoot:speed[0],paceHorse:speed[1],paceEngine:speed[2],charge:speed[3]};
}
const horse=q=>q.role==='cavalry';
const tired=q=>clamp(((q.fatigue||0)-35)/65);
function pace(s,q){const a=terrain(s,q.x,q.y,q.z);return (horse(q)?a.paceHorse:a.paceFoot)*(1-(s.weather?.mode? .19*tired(q):0));}
function enginePace(s,e){return terrain(s,e.x,e.y,e.z).paceEngine;}
function charge(s,q){return terrain(s,q.x,q.y,q.z).charge*(1-(s.weather?.mode? .22*tired(q):0));}
function fatigue(s,q,dt,flags={}){
 if(!s.weather||s.paused||s.mode==='deploy'||s.mode==='ended'||!Number.isFinite(dt)||dt<=0)return q.fatigue||0;
 const ground=terrain(s,q.x,q.y,q.z),travel=q.travel;
 const climbing=flags.climbing??!!travel,engaged=flags.engaged??!!q.contactRead?.engaged;
 const moving=flags.moving??!!q.moving,running=flags.running??((q.chargeUntil||0)>(s.time||0)||q.rout);
 let change=0;
 if(engaged)change+=3.25;
 if(climbing)change+=2.4;
 if(running)change+=4.55;
 if((running||climbing||engaged)&&moving&&ground.muddy)change+=1.2*ground.wet;
 if(change===0)change=moving?-1.25:-5.9;
 q.fatigue=clamp((q.fatigue||0)+change*dt,0,100);
 return q.fatigue;
}
function fatigueRead(s,q){
 const f=s.weather?(q.fatigue||0):0;
 return {value:f,level:f>=78?'Exhausted':f>=45?'Tired':'Fresh',cohesion:f>=45?1-.18*tired(q):1};
}
function fire(s,x,y,{sheltered=false}={}){
 const w=s.weather,wet=w?.wet??0;
 const exposure=sheltered?.18:1;
 return {ignite:1-.58*wet*exposure,burn:1-.70*wet*exposure,spread:1-.76*wet*exposure};
}
function drift(s,dt=1){
 const w=s.weather?.wind;
 if(!w||!Number.isFinite(dt)||dt<0)return {x:0,y:0};
 return {x:w.x*dt*10,y:w.y*dt*10};
}
function sight(s){const w=s.weather;return w?.mode==='rain'?1-.12*w.wet:1;}
function volleySpread(s,range,serial=0){
 const w=s.weather?.wind;
 if(!w||range<=85)return {x:0,y:0};
 // No new random stream: the order/projectile sequence owns the deterministic cue.
 const sign=serial%2===0?-1:1, strength=Math.hypot(w.x,w.y);
 const wide=clamp((range-85)/100)*Math.max(0,strength-.45)*8*sign;
 return {x:-w.y*wide,y:w.x*wide};
}
function status(s){
 const w=s.weather;
 if(!w)return {mode:'dry',label:'Dry',forecast:'Dry',wet:0,wind:{x:0,y:0},windDirection:'Calm',windStrength:0};
 const strength=Math.hypot(w.wind.x,w.wind.y), dirs=['E','SE','S','SW','W','NW','N','NE'];
 const d=strength<.08?'Calm':dirs[(Math.round(Math.atan2(w.wind.y,w.wind.x)/(Math.PI/4))+8)%8];
 return {mode:w.mode,label:modes[w.mode].title,forecast:modes[w.mode].title,wet:w.wet,wind:{...w.wind},windDirection:d,windStrength:strength};
}
const api={modes,init,setMode,tick,terrain,pace,enginePace,charge,fatigue,fatigueRead,fire,drift,sight,volleySpread,status};
global.RiverWeather=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
