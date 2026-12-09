(function(){
 'use strict';
 const CFG=(typeof module!=='undefined'?require('./config.js'):window.StoneConfig).craft;
 const SITES=(typeof module!=='undefined'?require('./map-data.js'):window.StoneMap).engines;
 const TYPES=[
  {id:'ram',name:'Battering Ram',cost:CFG.ram.cost,maxHp:CFG.ram.maxHp,...SITES.ram,speed:CFG.ram.speed,setup:CFG.ram.setup},
  {id:'ladder',name:'Ladders',cost:CFG.ladder.cost,maxHp:CFG.ladder.maxHp,...SITES.ladder,speed:CFG.ladder.speed,setup:CFG.ladder.setup},
  {id:'tower',name:'Siege Tower',cost:CFG.tower.cost,maxHp:CFG.tower.maxHp,...SITES.tower,speed:CFG.tower.speed,setup:CFG.tower.setup}
 ];
 const {near,crewBreaks:rout,ladderPressure:ladderThreshold,ladderHolds:ladderTime}=CFG;
 const terminal=new Set(['destroyed','repelled','spent']);
 const newCraft=()=>TYPES.map(t=>({...t,kind:t.id,hp:t.maxHp,crew:null,status:'idle',enabled:true,progress:0,worked:0,pressureTime:0}));
 const crewOrder=(u,c)=>u?.orders?.[0]?.type==='CREW'&&u.orders[0].params.target===c.id;
 const active=c=>c&&c.enabled&&c.hp>0&&!terminal.has(c.status);
 const routeReady=c=>active(c)&&c.kind!=='ram'&&c.status==='ready';
 const statusLabel=c=>!c.enabled?'Not deployed':({idle:'Awaiting crew',manning:'Crew approaching',moving:'Moving to wall',deploying:'Setting up',ramming:'Striking the gate',ready:'Crossing open',uncrewed:'Crew lost',destroyed:'Destroyed',repelled:'Repelled',spent:'Gate breached'})[c.status]||c.status;
 const release=(state,c)=>{
  const squad=state.squads.find(u=>u.id===c.crew);
  if(crewOrder(squad,c)){squad.orders.shift();if(squad.orders[0])squad.orders[0].status='active';}
  c.crew=null;
 };
 const assign=(state,u,id)=>{
  const c=state.craft.find(m=>m.id===id);
  if(!active(c)||c.status==='ready'||!u||u.team!=='blue'||u.routed||u.alive===false||u.morale<=rout||!state.squads.includes(u)||/archer|cavalry|horse|bow|ranged/i.test(u.role||u.type||''))return false;
  if(c.crew===u.id&&crewOrder(u,c))return true;
  for(const prev of state.craft)if(prev!==c&&prev.crew===u.id){release(state,prev);prev.status='uncrewed';}
  release(state,c);
  c.crew=u.id;c.status='manning';u.orders=[{type:'CREW',params:{target:id},trigger:null,status:'active'}];
  return true;
 };
 const announce=(api,msg)=>api.say?.(msg);
 const finish=(state,c,status,api,msg)=>{release(state,c);c.status=status;announce(api,msg);};
 const tick=(state,dt,api)=>{
  if(state.paused||state.result||!Number.isFinite(dt)||dt<=0)return;
  for(const c of state.craft){
   if(!active(c))continue;
   if(c.kind==='ram'&&state.gates.outer<=0){c.progress=1;finish(state,c,'spent',api,'Outer gate is open.');continue;}
   const u=state.squads.find(s=>s.id===c.crew), count=u?api.count(u):0;
   const pressure=Math.max(0,Number(api.underFire?.(c))||0);
   const distance=u?(api.crewDistance?.(u,c)??Math.hypot(u.x-c.x,u.y-c.y)):Infinity;
   const staffed=u&&!u.routed&&u.alive!==false&&u.morale>rout&&count>=CFG.minCrew&&crewOrder(u,c);
   if(!staffed&&c.crew!=null){release(state,c);c.status='uncrewed';c.worked=0;}
   if(c.kind==='ladder'&&(c.status==='ready'||Math.hypot(c.x-c.siteX,c.y-c.siteY)<15)){
    if(pressure>=ladderThreshold)c.pressureTime+=dt;
    else c.pressureTime=0;
    if(c.pressureTime+1e-8>=ladderTime){
     c.hp=0;finish(state,c,'repelled',api,'Defenders pushed the ladders off the wall.');continue;
    }
   }else if(c.kind!=='ladder'&&pressure){
    c.hp=Math.max(0,c.hp-dt*pressure*(c.kind==='tower'?CFG.fire.tower:CFG.fire.ram));
    if(c.hp<=0){finish(state,c,'destroyed',api,c.name+' destroyed.');continue;}
   }
   if(!staffed||c.status==='ready')continue;
   if(distance>near){c.status='manning';continue;}
   const dx=c.siteX-c.x,dy=c.siteY-c.y,d=Math.hypot(dx,dy);
   if(d>.001){
    const move=Math.min(d,c.speed*dt*Math.min(1,.64+count/50)*(api.pace?.(c)??1));
    c.x+=move*dx/d;c.y+=move*dy/d;c.status='moving';
    continue;
   }
   if(c.progress<1){
    c.status='deploying';c.progress=Math.min(1,c.progress+dt/c.setup);
    if(c.progress+1e-8<1)continue;
    c.progress=1;
    if(c.kind!=='ram'){
     release(state,c);c.status='ready';announce(api,c.name+' ready. Select infantry to cross.');continue;
    }
    c.status='ramming';announce(api,'Ram in position at the outer gate.');
    continue;
   }
   if(c.kind==='ram'){
    c.status='ramming';c.worked+=dt;
    if(c.worked+1e-8<CFG.ramEvery)continue;
    c.worked=Math.max(0,c.worked-CFG.ramEvery);
    const damage=CFG.ramDamage+Math.min(CFG.ramCrewBonus,Math.floor(count/2));
    state.gates.outer=Math.max(0,state.gates.outer-damage);
    if(state.gates.outer===0)finish(state,c,'spent',api,'Outer gate breached by the ram.');
    else announce(api,'Ram strike. Outer gate HP: '+Math.ceil(state.gates.outer)+'.');
   }
  }
 };
 const craft={newCraft,tick,assign,routeReady,statusLabel};
 if(typeof window!=='undefined')window.StoneCraft=craft;
 if(typeof module!=='undefined')module.exports=craft;
})();
