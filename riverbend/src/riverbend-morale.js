(function(global){
'use strict';
const RANGE=136, DELAY=.7, COOLDOWN=4.8;
const cfg=global.StoneConfig||(typeof require==='function'?require('./config.js'):null);
const moraleBreak=cfg?.morale?.breaks??12;
const officerHP=cfg?.health?.officer??25;
const init=()=>({pending:[],routed:{},nextShock:{},exposure:{}});
const get=s=>s.riverMorale??=init();
const norm=a=>Math.atan2(Math.sin(a),Math.cos(a));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=x=>Math.min(100,Math.max(0,x));
const leader=q=>{
 const c=q.units?.find(u=>u.i===0||u.leader);
 if(!c||!(c.hp>0))return .5;
 return c.hp>=.4*(c.maxhp??c.maxHp??officerHP)?1:.78;
};
const alive=(q,api)=>q&&!q.rout&&!q.routed&&q.morale>=moraleBreak&&
 (api.count?.(q)??q.units?.filter(u=>u.hp>0).length??q.n??0)>0;
function sector(defender,source){
 if(!defender||!source||!Number.isFinite(defender.face)||distance(defender,source)<.01)return 'front';
 const a=Math.abs(norm(Math.atan2(source.y-defender.y,source.x-defender.x)-defender.face));
 return a>=2*Math.PI/3?'rear':a>Math.PI/3?'flank':'front';
}
function rout(s,q){
 if(!q?.rout||!Number.isFinite(s?.time)||!q.id)return false;
 const m=get(s);
 if(m.routed[q.id])return false;
 m.routed[q.id]=true;
 m.pending.push({at:s.time+DELAY,id:q.id,team:q.team,x:q.x,y:q.y,z:q.z,name:q.name??q.id});
 return true;
}
// Strike reports just keep recent directional awareness. Rates use simulation
// seconds below, so a dozen soldiers landing together never stacks a dozen hits.
function contact(s,q,source){
 if(!q||q.rout||!q.id||!source||q===source||source.team&&q.team===source.team||
  q.z!==source.z||!Number.isFinite(s?.time))return;
 const side=sector(q,source);
 if(side==='front')return;
 const m=get(s), a=m.exposure[q.id]??={rear:-Infinity,flank:-Infinity,last:-Infinity,taken:0};
 if(s.time-a.last>2.75)a.taken=0;
 a[side]=s.time;
 a.last=s.time;
}
function tick(s,dt,api={}){
 if(!s||s.paused||s.mode!=='battle'||!Number.isFinite(dt)||dt<=0||!s.riverMorale)return;
 const m=get(s), now=s.time, due=m.pending.filter(w=>w.at<=now+1e-7);
 m.pending=m.pending.filter(w=>w.at>now+1e-7);
 for(const q of s.squads){
  if(!alive(q,api))continue;
  if(due.length&&(m.nextShock[q.id]??-Infinity)<=now){
   let strongest=0,source=null;
   for(const w of due){
    if(w.team!==q.team||w.id===q.id||w.z!==q.z)continue;
    const d=distance(w,q);
    if(d>RANGE||api.sees?.(s,q,w)!==true)continue;
    const damage=(10.5-7*leader(q))*(1-.46*d/RANGE);
    if(damage>strongest){strongest=damage;source=w;}
   }
   if(source){
    q.morale=clamp(q.morale-strongest);
    m.nextShock[q.id]=now+COOLDOWN;
    q.moraleShockUntil=now+1.5;
    api.say?.(s,(q.name??q.id)+' is shaken by '+source.name+' routing.');
   }
  }
  const a=m.exposure[q.id];
  if(!a||now-a.last>.55||a.taken>=12)continue;
  const rate=now-a.rear<=.55?2.1:1.1;
  const damage=Math.min(12-a.taken,Math.min(.06,dt)*rate*(1.35-.35*leader(q)));
  a.taken+=damage;
  q.morale=clamp(q.morale-damage);
  q.moraleFlankUntil=now+.3;
 }
}
const morale={rout,tick,sector,contact};
global.RiverMorale=morale;
if(typeof module!=='undefined')module.exports=morale;
})(typeof window==='undefined'?globalThis:window);
