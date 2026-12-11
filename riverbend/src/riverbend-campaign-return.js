/* Local handoff only. The real Hold result remains the source of truth. */
(function(root){
'use strict';
const key=id=>'riverbend.campaign.result.'+id;
const valid=id=>typeof id==='string'&&/^[A-Za-z0-9-]{16,64}$/.test(id);
function runId(url){
 try{const id=new URL(url).searchParams.get('campaignRun');return valid(id)?id:null;}
 catch{return null;}
}
function envelope(id,payload){
 if(!valid(id)||payload?.battleId!=='riverbend-hold'||!['held','lost'].includes(payload.outcome)||
   !Number.isFinite(payload.elapsedSeconds)||payload.elapsedSeconds<=0||typeof payload.reason!=='string')return null;
 const flags=payload.objectives;
 if(!flags||['outerGateBreached','marketCaptured','keepCaptured'].some(k=>typeof flags[k]!=='boolean'))return null;
 const personnel=Array.isArray(payload.personnel)?payload.personnel.filter(u=>u&&/^(line|pikes|bows|horse):\d{1,2}$/.test(u.slot)&&typeof u.name==='string'&&['ready','light','wounded','dead'].includes(u.state)).slice(0,96).map(({slot,name,state})=>({slot,name,state})):null;
 return {runId:id,map:'riverbend',outcome:payload.outcome==='held'?'won':'lost',elapsedSeconds:payload.elapsedSeconds,
  reason:payload.reason,...(personnel?{personnel}:{}),objectives:{outerGateBreached:flags.outerGateBreached,marketCaptured:flags.marketCaptured,keepCaptured:flags.keepCaptured},
  ...(Number.isSafeInteger(payload.garrison?.fallen)&&payload.garrison.fallen>=0?{garrison:{fallen:payload.garrison.fallen}}:{})};
}
function pendingRecord(storage,id){
 if(!valid(id))return null;
 try{
  const c=JSON.parse(storage.getItem('riverbend.campaign.chapter-one.v1')||'null');
  return c?.stage===2&&c.pending?.runId===id&&c.pending?.map==='riverbend'?c.pending:null;
 }catch{return null;}
}
const pending=(storage,id)=>Boolean(pendingRecord(storage,id));
function save(storage,id,payload){
 const result=envelope(id,payload);if(!result||!pending(storage,id))return false;
 try{
  // First submitted result wins; reloading the siege cannot overwrite it.
  const old=storage.getItem(key(id));
  if(old!==null){
   const prior=JSON.parse(old);
   return Boolean(root.RiverCompany&&prior?.runId===id&&prior?.map==='riverbend'&&root.RiverCompany.file(storage,prior));
  }
  storage.setItem(key(id),JSON.stringify(result));
  return !root.RiverCompany||root.RiverCompany.file(storage,result);
 }catch{return false;}
}
const api={key,runId,envelope,pending,pendingRecord,save};
root.RiverCampaignReturn=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
