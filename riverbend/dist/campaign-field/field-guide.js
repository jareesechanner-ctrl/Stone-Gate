/* Display-only instructions. Never issues orders or advances the simulation. */
(function(g){
'use strict';
function read(m, q){
 const goal=m.goals[m.objective],o=m.special;
 if(m.done)return {hint:'Review the field dispatch before returning to the campaign.'};
 if(m.war==='Ambush')return {hint:'Break the road patrol. Use both sides of the clearing to cut it off.',point:goal.pt,label:'Find patrol road'};
 if(o?.type==='linked'){
  const [cross,wood,lane]=o.read||[], other=[wood,lane].findIndex(x=>x?.held);
  if(cross?.held&&other!==-1)return {hint:'Keep both zones under your control until the meter fills.',point:goal.pt,label:'Find crossroads'};
  if(cross?.held)return {hint:'Keep a squad here. Send another to Wood Road or Wagon Lane.',point:o.zones[1].pt,label:'Find Wood Road'};
  return {hint:other!==-1?'Keep your approach covered. Send a squad to the crossroads.':'Hold the crossroads and one approach together.',point:goal.pt,label:'Find crossroads'};
 }
 if(o?.type==='escort'){
  const w=o.wagon, active=q?.fieldEscort, foot=['swords','spears'].includes(q?.role);
  if(o.ledger)return {hint:w.blockedAt?'Clear the route and keep two infantry with Hal. The seal can break in enemy contact.':foot&&!active&&w.status!=='Escorted'?'Select Escort Hal to start the crossing.':'Keep two infantry with Hal and the ledger until they cross.',point:w.blockedAt||w,label:w.blockedAt?'Find blockage':'Find Hal'};
  return {hint:w.blockedAt?'Clear the route. Keep infantry with the wagon.':w.status==='Escorted'?'Keep two foot soldiers near the wagon until it arrives.':active?'Your escort is assigned. Keep its infantry with the wagon.':foot?'Tap Escort wagon with this squad to get it moving.':'Select Ward Infantry or Pike Guard, then tap Escort wagon.',point:w.blockedAt||w,label:w.blockedAt?'Find blockage':'Find wagon'};
 }
 if(o?.type==='dispatch'){
  if(m.objective===2&&!o.dispatch.pickup)return {hint:'Recover the dropped dispatch with foot soldiers.',point:o.dispatch.cache,label:'Find dispatch'};
  if(m.objective===2)return {hint:'Move '+o.dispatch.pickup.name+' to the west-road circle.',point:goal.pt,label:'Find extraction'};
  return {hint:m.objective===1?'Move infantry into the cache circle. Keep them there until it is secured.':'Move into the landing circle and hold it for '+goal.hold+' seconds.',point:goal.pt,label:m.objective===1?'Find cache':'Find landing'};
 }
 return {hint:'Move into the '+goal.name+' circle and hold it for '+goal.hold+' seconds.',point:goal.pt,label:'Find objective'};
}
g.RiverFieldGuide={read};
})(typeof window==='undefined'?globalThis:window);
