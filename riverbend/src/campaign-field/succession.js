/* Succession campaign field objectives. Roles and combat remain native. */
(function(g){
'use strict';
const T=g.CampaignTerrain,G=g.RiverGeometry;
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const goal=(name,x,y,r,hold=0)=>({name,pt:T.p([x,y]),r:r*T.S,hold});
function create(contract){
 if(T.id==='oakenshield')return {type:'linked',goals:[goal('Crossroads',703,428,116,12)],zones:[goal('Crossroads',703,428,116),goal('Wood Road',675,256,76),goal('Wagon Lane',538,568,72)],peakLinked:0,linked:0};
 if(T.id==='millbrook'){
  const road=[[410,408],[551,389],[585,376],[689,345],[808,331],[867,335],[944,345]].map(T.p);
  return {type:'escort',ledger:contract?.ledger===true,goals:[goal('Far-bank muster',944,345,70,1)],wagon:{...road[0],i:1,total:road.slice(1).reduce((n,p,i)=>n+d(road[i],p),0),distance:0,stops:0,status:'Waiting for company'},road};
 }
 if(T.id==='ashenford')return {type:'dispatch',goals:[goal('Bridge landing',810,355,66,6),goal('Dispatch cache',1043,151,70,4),goal('West-road extraction',433,548,67,1)],dispatch:{stage:'bridge',cache:T.p([1043,151]),pickup:null,drops:0,secured:false}};
 return null;
}
const alive=u=>u.hp>0&&!u.fall&&!u.down;
const feet=(q)=>q.role==='swords'||q.role==='spears';
function count(teams,pt,r,footOnly=false){return teams.reduce((n,q)=>n+(footOnly&&!feet(q)?0:q.units.filter(u=>alive(u)&&d(u,pt)<=r).length),0);}
function update(m,dt,us,them,msg){
 const o=m.special,goal=m.goals[m.objective];if(!o)return null;
 if(o.type==='linked'){
  const read=o.zones.map(z=>{const blue=count(us,z.pt,z.r),red=count(them,z.pt,z.r);return {blue,red,held:blue>=2&&blue>red,contested:red>0&&blue>0&&blue===red};});
  const link=Boolean(read[0].held&&(read[1].held||read[2].held));o.read=read;o.linked=Number(read[0].held)+Number(read[1].held)+Number(read[2].held);o.peakLinked=Math.max(o.peakLinked,o.linked);
  m.occupancy=read[0];m.progress=Math.max(0,Math.min(goal.hold,m.progress+(link?dt:-dt*.8)));
  if(m.progress>=goal.hold)return 'Crossroads and an approach held together';
  return false;
 }
 if(o.type==='escort'){
  const w=o.wagon, aim=o.road[w.i],cargo=o.ledger?'Hal and the ledger':'Supply wagon',delivered=cargo+' reached the far bank';
  if(!aim)return o.ledger?delivered:'Supply wagon delivered to the far bank';
  // An actual nearby infantry escort is required. Cavalry alone cannot act as the driver.
  const blues=count(us,w,50,true),bridge=w.i>=3&&w.i<=5;
  const scoutTo={x:w.x+(aim.x-w.x)*.62,y:w.y+(aim.y-w.y)*.62};
  const reds=Math.max(count(them,scoutTo,bridge?48:37),count(them,w,bridge?48:31));
  const ahead=count(us,scoutTo,48,true);
  if(o.ledger){
   const attackers=count(them,w,24);
   if(attackers){w.pressure=(w.pressure||0)+dt;
    if(!w.sealBroken&&w.pressure>=.8){w.sealBroken=true;msg(m.s,'A blow cracked the wax on Hal’s chest. Carry it through for the reduced fee.');}
    if(!w.halDown&&w.pressure>=2.7&&blues<2){w.halDown=true;msg(m.s,'Hal is down. The company has to bring the chest out.');}
   }else w.pressure=0;
  }
  m.occupancy={blue:blues,red:reds};
  const why=reds>=1&&(bridge||reds>=ahead)?'Waiting: route contested':blues<2?'Waiting for two nearby infantry':'Escorted';
  if(why!==w.status&&why==='Waiting: route contested'){w.stops++;msg(m.s,cargo+' halted at a contested approach. Clear the way first.');}
  w.blockedAt=why==='Waiting: route contested'?scoutTo:null;
  w.status=why;
  if(why!=='Escorted')return false;
  const left=d(w,aim),step=Math.min(left,(o.ledger?(bridge?31:37):(bridge?21:26))*dt);
  if(left>0){w.x+=(aim.x-w.x)*step/left;w.y+=(aim.y-w.y)*step/left;w.distance+=step;}
  if(left<=step+.00001)w.i++;
  m.progress=Math.min(1,w.distance/w.total);if(w.i>=o.road.length){m.progress=1;return o.ledger?delivered:'Supply wagon delivered to the far bank';}
  return false;
 }
 const x=o.dispatch;
 const blue=count(us,goal.pt,goal.r,m.objective===1), red=count(them,goal.pt,goal.r);
 m.occupancy={blue,red};
 const controlled=blue>=2&&blue>red;
 if(m.objective===0){
  m.progress=controlled?Math.min(goal.hold,m.progress+dt):Math.max(0,m.progress-.6*dt);
  if(m.progress>=goal.hold){m.objective=1;m.bestHold=Math.max(m.bestHold,m.progress);m.progress=0;x.stage='cache';msg(m.s,'Bridge landing secured. Send foot soldiers to recover the dispatch.');}
  return false;
 }
 if(x.pickup){
  const q=us.find(a=>a.id===x.pickup.q),u=q?.units.find(a=>a.i===x.pickup.i&&alive(a));
  if(!u){x.pickup=null;x.drops++;msg(m.s,'The dispatch carrier is down or routed. Recover the dropped packet.');}
  else {x.cache={x:u.x,y:u.y,z:0};if(d(u,goal.pt)<=goal.r){m.progress=1;x.secured=true;return 'Dispatch extracted to the west road';}return false;}
 }
 const pickRadius=m.objective===1?goal.r:39;
 const candidates=us.filter(feet).flatMap(q=>q.units.filter(u=>alive(u)&&d(u,x.cache)<=pickRadius).map(u=>({q,u}))).sort((a,b)=>d(a.u,x.cache)-d(b.u,x.cache));
 const threat=count(them,x.cache,pickRadius);
 const ready=candidates.length>0&&(m.objective!==1||controlled)&&candidates.length>threat;
 if(!ready){ m.progress=Math.max(0,m.progress-dt);return false; }
 if(m.objective===1){m.progress=Math.min(goal.hold,m.progress+dt);if(m.progress<goal.hold)return false;}
 const f=candidates[0];x.pickup={q:f.q.id,i:f.u.i,name:f.q.name};
 x.stage='extract';m.objective=2;m.bestHold=Math.max(m.bestHold,m.progress);m.progress=0;
 msg(m.s,f.q.name+' carries the dispatch. Get that squad to the west-road extraction circle.');
 return false;
}
function priorities(m,visible,rivals){
 const o=m.special;if(!o)return null;
 const by=new Map(),front=rivals.find(q=>q.role==='swords');
 const pike=rivals.find(q=>q.role==='spears'),horse=rivals.find(q=>q.role==='cavalry');
 if(o.type==='linked'){
  if(front)by.set(front,o.zones[0].pt);
  const sideScore=z=>visible.filter(q=>d(q,z.pt)<z.r*1.4).length;
  const north=sideScore(o.zones[1])>=sideScore(o.zones[2])?1:2;
  if(pike)by.set(pike,o.zones[north].pt);if(horse)by.set(horse,o.zones[north===1?2:1].pt);
 }else if(o.type==='escort'){
  const seen=visible.some(q=>d(q,o.wagon)<65);
  if(front)by.set(front,seen?(o.road[Math.min(o.wagon.i+2,o.road.length-1)]):o.road[5]);
  if(pike)by.set(pike,o.road[6]);
 }else{
  const carrier=o.dispatch.pickup&&visible.find(a=>a.id===o.dispatch.pickup.q);
  if(front)by.set(front,carrier||m.goals[Math.min(m.objective,1)].pt);
  if(pike)by.set(pike,m.goals[m.objective===0?0:1].pt);
 }
 return by;
}
function evidence(m){
 const o=m.special;
 if(!o)return null;
 if(o.type==='linked')return {mode:o.type,peakLinkedZones:o.peakLinked,linkedHoldSeconds:+m.bestHold.toFixed(2)};
 if(o.type==='escort')return {mode:o.type,wagonPercent:Math.floor(100*m.progress),wagonStops:o.wagon.stops,...(o.ledger?{ledgerEscort:true,sealBroken:!!o.wagon.sealBroken,halDown:!!o.wagon.halDown}:{})};
 return {mode:o.type,dispatchRecovered:o.dispatch.stage==='extract',dispatchExtracted:o.dispatch.secured,dispatchDrops:o.dispatch.drops};
}
const aliveLeader=q=>q?.units[0]?.hp>0;
const benefits={
 guard(q,s,front){
  return q?.fieldHero==='mara'&&aliveLeader(q)&&front&&q.formation==='guard'&&!q.moving&&g.StoneForm.settled(s,q)&&!q.brokenFormation ? .80 : 1;
 },
 recovery(q,s,bow){
  if(q?.fieldHero!=='edwin'||!aliveLeader(q)||bow)return 1;
  const start=q.fieldFirstCombat??=s.time;
  return s.time-start<=12 ? .82 : 1;
 },
 casualty:q=>q?.fieldDrilled ? .75 : 1
};
g.SuccessionField={create,update,priorities,evidence,benefits};
})(typeof window==='undefined'?globalThis:window);
