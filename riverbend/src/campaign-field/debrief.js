/* The report presents existing battle and contract facts; it never files the result. */
(function(g){
'use strict';
function read(m,campaign,after,settle,stamp){
 const r=m.done,o=r.objectives||{}, won=r.outcome==='won';
 const squads=m.s.squads.filter(q=>q.team==='blue').map(q=>({name:q.name,total:q.units.length,ready:q.units.filter(u=>u.hp>0&&!u.down&&!u.fall).length}));
 const metrics=[
  ['Time in battle',stamp(r.elapsedSeconds)],['Company down',String(r.casualties.company)]
 ];
 if(o.mode==='escort')metrics.push(['Wagon route',o.wagonPercent+'%']);
 else if(o.mode==='dispatch')metrics.push(['Dispatch',o.dispatchExtracted?'Extracted':o.dispatchRecovered?'Recovered, not extracted':'Not recovered']);
 else if(o.mode==='linked')metrics.push(['Linked hold',Math.floor(o.linkedHoldSeconds)+' s']);
 else metrics.push(['Objectives secured',o.stages+' / '+o.total]);
 if(o.roadParley)metrics.push(['Parley',({spared:'Safe passage',disarmed:'Disarmed and released · +1 supply on filing',guarded:'Held until clear',pressed:'Refused terms; fighting continued'})[o.roadParley.reply]||'No agreement']);
 let carry=campaign?'The campaign records this result when you return.':'Practice battle. No campaign rewards or injuries are recorded.';
 if(campaign&&after){
  carry+=' '+after.wounded+' severely injured; '+after.fallen+' permanently fallen.';
 }
 if(campaign&&m.contract&&typeof settle==='function'){
  const bargain=settle(m.contract,r);
  carry+=' Contract result: '+bargain.silver+' silver, '+bargain.supply+' supply and '+bargain.renown+' renown.';
 }
 return {title:won?'Victory':'Defeat',reason:r.reason.replace(/[.!?]$/,'')+'.',metrics,squads,carry};
}
g.RiverDebrief={read};
})(typeof window==='undefined'?globalThis:window);
