/* The report presents existing battle and contract facts; it never files the result. */
(function(g){
'use strict';
function rewards(storage,active,receipt){
 if(!storage||!active||!receipt?.runId)return [];
 const rules=active.chapter==='succession'?g.Succession:active.chapter==='claim'?g.CrownClaim:g.RiverbendCampaign;
 let rows=[];
 try{
  const key=g.CampaignFieldReceipt.saveKey(active);
  const state=JSON.parse(storage.getItem(key));
  const next=state&&(state.sidePending?.runId===receipt.runId&&active.chapterOne?g.RiverBriar.sideAccept(state,receipt):rules.accept(state,receipt));
  if(next)rows=['silver','supply','renown'].flatMap(currency=>Number.isFinite(next[currency])&&Number.isFinite(state[currency])?[[currency,next[currency]-state[currency]]]:[]);
 }catch{/* Details stay unquoted if the campaign save is unreadable. */}
 try{
  const C=g.RiverCompany,state=C.read(storage.getItem(C.SAVE)),next=C.filed(state,receipt);
  if(next!==state)rows.push(['camp coin',next.coin-state.coin]);
 }catch{/* Never estimate camp coin without a readable receipt. */}
 return rows;
}
function read(m,campaign,after,settle,stamp){
 const r=m.done,o=r.objectives||{}, won=r.outcome==='won';
 const squads=m.s.squads.filter(q=>q.team==='blue').map(q=>({name:q.name,total:q.units.length,ready:q.units.filter(u=>u.hp>0&&!u.down&&!u.fall).length}));
 const metrics=[
  ['Time in battle',stamp(r.elapsedSeconds)],['Company down',String(r.casualties.company)]
 ];
 if(o.mode==='escort')metrics.push([o.ledgerEscort?'Ledger route':'Wagon route',o.wagonPercent+'%'],...(o.ledgerEscort?[['Seal',o.sealBroken?'Broken':'Intact'],['Hal',o.halDown?'Down':'Standing']]:[]));
 else if(o.mode==='dispatch')metrics.push(['Dispatch',o.dispatchExtracted?'Extracted':o.dispatchRecovered?'Recovered, not extracted':'Not recovered']);
 else if(o.mode==='ambush')metrics.push(['Patrol',o.patrolBroken?'Broken':'Still on the road']);
 else if(o.mode==='linked')metrics.push(['Linked hold',Math.floor(o.linkedHoldSeconds)+' s']);
 else {
  metrics.push(['Objectives secured',o.stages+' / '+o.total]);
  if(['frostcrag','ashenford'].includes(m.id)&&o.lastObjective)
   metrics.push(['Last objective',o.lastObjective],['Best hold',Math.round(o.bestHoldSeconds*10)/10+' s']);
 }
 if(o.roadParley)metrics.push(['Parley',({spared:'Safe passage',disarmed:'Disarmed and released · +1 supply on filing',guarded:'Held until clear',pressed:'Refused terms; fighting continued'})[o.roadParley.reply]||'No agreement']);
 let carry=campaign?'The campaign records this result when you return.':'Practice battle. No campaign rewards or injuries are recorded.';
 if(campaign&&after){
  carry+=(after.light?' '+after.light+' lightly injured.':'')+' '+after.wounded+' severely injured; '+after.fallen+' permanently fallen.';
 }
 if(campaign&&m.contract&&!m.contract.ledger&&typeof settle==='function'){
  const bargain=settle(m.contract,r);
  carry+=' Contract result: '+bargain.silver+' silver, '+bargain.supply+' supply and '+bargain.renown+' renown.';
 }
 const title=won?o.patrolBroken?'Patrol Broken':o.dispatchExtracted?'Dispatch Extracted':o.mode==='escort'?(o.ledgerEscort?'Ledger Delivered':'Wagon Delivered'):o.mode==='linked'?'Crossroads Secured':m.id==='frostcrag'?'Gate Approach Secured':m.id==='ashenford'?'Canyon Road Secured':'Victory':'Defeat';
 const injuries=campaign&&after?[
  ['Light injuries',after.light??0],['Severe injuries',after.wounded],['Permanently fallen',after.fallen]
 ].filter(([,n])=>Number.isFinite(n)):[];
 return {title,injuries,reason:r.reason.replace(/[.!?]$/,'')+'.',metrics,squads,carry};
}
g.RiverDebrief={read,rewards};
})(typeof window==='undefined'?globalThis:window);
