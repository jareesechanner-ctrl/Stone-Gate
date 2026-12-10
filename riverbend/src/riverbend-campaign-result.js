/* A deterministic payload from a finished live battle. Local handoff only; no campaign logic or game-state writes. */
(function(root){
'use strict';
const VERSION=1,SOURCE='riverbend-playtest',IDS={defense:'riverbend-hold',assault:'riverbend-assault'};
const isProgress=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1;
function outcome(s){
 if(s?.mode!=='ended'||Boolean(s.won)===Boolean(s.failed)||!Object.hasOwn(IDS,s.scenario))return null;
 if(s.outcome==='champions won'||s.outcome==='champions lost'){
  if((s.outcome==='champions won')!==s.won)return null;
  return {outcome:s.won?(s.scenario==='defense'?'held':'taken'):'lost',reason:s.outcome};
 }
 if(s.scenario==='defense'){
  if(s.won&&!['relief arrives','assault repelled'].includes(s.outcome))return null;
  if(s.failed&&!['keep lost','garrison broken'].includes(s.outcome))return null;
  return {outcome:s.won?'held':'lost',reason:s.outcome};
 }
 return {outcome:s.won?'taken':'lost',reason:s.won?'keep taken':'army broken'};
}
function packet(session,id){
 const s=session?.state,final=outcome(s);
 if(session?.playing||!final||typeof id!=='string'||!/^[a-zA-Z0-9-]{16,64}$/.test(id))return null;
 if(!Number.isFinite(s.time)||s.time<=0||!isProgress(s.gatehouse)||!isProgress(s.keep)||!Number.isFinite(s.gates?.outer))return null;
 return {schemaVersion:VERSION,source:SOURCE,battleId:IDS[s.scenario],runId:id,
  outcome:final.outcome,reason:final.reason,elapsedSeconds:Math.round(s.time*1000)/1000,
  objectives:{outerGateBreached:s.gates.outer<=0,marketCaptured:s.gatehouse>=1,keepCaptured:s.keep>=1}};
}
function sessionExporter(makeId){
 const completed=new WeakMap();
 return session=>{
  if(!session||!outcome(session.state)||session.playing)return null;
  if(completed.has(session))return completed.get(session);
  const result=packet(session,makeId());if(!result)return null;
  Object.freeze(result.objectives);Object.freeze(result);completed.set(session,result);return result;
 };
}
const api={packet,sessionExporter};
root.RiverCampaignResult=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
