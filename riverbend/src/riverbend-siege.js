/* Stationary engines and incendiary orders for the fictional Riverbend battlefield. */
(function(global){
'use strict';
const stats=Object.freeze({
 catapult:{range:465,min:55,cooldown:5.5,damage:48,blast:48},
 'fire-arrow':{range:181,cooldown:4.2,damage:12,ammo:3}
});
const now=s=>s.time??0;
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const alive=b=>b&&b.destroyed!==true&&(b.hp==null||b.hp>0)&&Number.isFinite(b.x)&&Number.isFinite(b.y);
const tell=(api,msg)=>api.say?.(msg);
function init(s,map){
 if(s.siege)return s.siege;
 const defs=map?.catapults||[
  {id:'blue-catapult',team:'blue',x:344,y:380},
  {id:'red-catapult',team:'red',x:755,y:213}
 ];
 s.siege={engines:defs.map(e=>({...e,ammo:5,readyAt:0})),projectiles:[]};
 return s.siege;
}
function queue(s,origin,target,kind,team){
 const arc=kind==='catapult'?.78:.32;
 const flight=kind==='catapult'?d(origin,target)/520:d(origin,target)/445;
 s.siege.projectiles.push({kind,team,target:target.id,x:origin.x,y:origin.y,z:origin.z||0,tx:target.x,ty:target.y,time:0,life:arc+flight});
}
function issue(s,o,api){
 const type=o?.type, cfg=Object.hasOwn(stats,type)?stats[type]:null;
 if(s.mode!=='battle'||!s.siege||!cfg||typeof api.building!=='function')return false;
 const team=o.team||s.playerTeam,target=api.building(o.target);
 if(!['blue','red'].includes(team)||!alive(target)||target.id!==o.target){tell(api,'Choose an intact building.');return false;}
 if(type==='catapult'){
  if(api.canFire&&!api.canFire(s,team,target)){tell(api,'Target is not visible from a friendly post.');return false;}
  const e=s.siege.engines.find(e=>e.id===(o.engine??(team+'-catapult'))&&e.team===team);
  if(!e)return false;
  if(e.ammo<=0){tell(api,'Catapult is out of stones.');return false;}
  if(e.readyAt>now(s)){tell(api,'Catapult is reloading.');return false;}
  const range=d(e,target);
  if(range>cfg.range||range<cfg.min){tell(api,'Target is outside catapult range.');return false;}
  e.ammo--;e.readyAt=now(s)+cfg.cooldown;
  queue(s,e,target,type,team);
  tell(api,'Catapult launched. Nearby buildings of either side can be hit.');
  return true;
 }
 const q=s.squads.find(q=>q.id===o.squad&&q.team===team&&q.role==='archers');
 const living=q&&(api.count?.(q)??q.units?.filter(u=>u.hp>0).length??q.n??0);
 if(!q||!living||q.rout||q.routed||q.travel||q.morale<12||q.orders?.[0]?.type==='CREW'){tell(api,'Select an available archer squad.');return false;}
 if(!target.marked){tell(api,'Fire arrows can only target marked buildings.');return false;}
 if(q.ammo<cfg.ammo||!Number.isFinite(q.ammo)){tell(api,'Not enough arrows to ignite the building.');return false;}
 if((q.fireReadyAt??0)>now(s)){tell(api,'Fire arrows are not ready yet.');return false;}
 if(d(q,target)>cfg.range+(q.z>0?30:0)||!api.line?.(s,q,target)){tell(api,'Archers need a clear shot in range.');return false;}
 q.ammo-=cfg.ammo;q.fireReadyAt=now(s)+cfg.cooldown;
 queue(s,q,target,type,team);
 tell(api,'Fire arrows loosed at the marked building.');
 return true;
}
function tick(s,dt,api){
 if(!s.siege||s.mode!=='battle'||s.paused||!Number.isFinite(dt)||dt<=0)return;
 const remaining=[];
 for(const p of s.siege.projectiles){
  p.time+=dt;
  if(p.time+1e-8<p.life){remaining.push(p);continue;}
  const cfg=stats[p.kind],t=api.building(p.target);
  global.RiverDestructionArt?.recordImpact?.(s,p,t);
  if(alive(t))api.damage(t.id,cfg.damage,p.kind,p.team);
  if(p.kind==='catapult'){
   const center={x:p.tx,y:p.ty};
   for(const b of api.targets?.(s)||[]){
    if(b.id===p.target||!alive(b))continue;
    const dist=d(b,center);
    if(dist>=cfg.blast)continue;
    const loss=Math.ceil(cfg.damage*.55*(1-dist/cfg.blast));
    if(loss>0)api.damage(b.id,loss,p.kind,p.team);
   }
   api.splash?.({x:p.tx,y:p.ty,radius:28,amount:5,team:p.team});
  }
 }
 s.siege.projectiles=remaining;
}
const siege={init,issue,tick,stats};
global.RiverSiege=siege;
if(typeof module!=='undefined')module.exports=siege;
})(typeof window==='undefined'?globalThis:window);
