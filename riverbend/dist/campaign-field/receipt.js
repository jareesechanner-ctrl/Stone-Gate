(function(root){
'use strict';
const chapters={one:'riverbend.campaign.chapter-one.v1',succession:'riverbend.campaign.succession.v1',claim:'riverbend.campaign.claim.v1','succession-crisis':'riverbend.campaign.succession.crisis.v1','claim-crisis':'riverbend.campaign.claim.crisis.v1'}, valid=id=>typeof id==='string'&&/^[a-zA-Z0-9-]{16,64}$/.test(id);
const key=id=>'riverbend.campaign.result.'+id;
function active(storage,id,map){
 if(!storage||!valid(id))return null;
 for(const [chapter,key] of Object.entries(chapters))try{
  const s=JSON.parse(storage.getItem(key));
  if(s?.version!==1||!Array.isArray(s.records)||s.records.some(r=>r.runId===id))continue;
  const p=s.sidePending?.runId===id?s.sidePending:s.pending;
  if(p?.runId===id&&p.map===map){
   const company=root.RiverCompany?.profile(storage);
   const extra=chapter.endsWith('-crisis')?{chapter:chapter.split('-')[0],crisis:true}:chapter==='one'?{}:{chapter};
   const E=root.RiverDailyEcho,C=root.RiverCompany;
   const riverWarning=chapter==='one'&&map==='oakenshield'&&E&&C&&E.knows(C.read(storage.getItem(C.SAVE)),'knows_sable_took_river',s,1,'one');
   return {...p,...extra,...(chapter==='one'?{chapterOne:true}:{}),...(company?{company}:{}),companyBond:Number.isFinite(s.road?.bond)?s.road.bond:5,loanedLevy:chapter==='one'&&s.road?.choices?.border==='loan'&&!s.road?.loanUsed,...(riverWarning?{riverWarning:true}:{})};
  }
 }catch{/* one unreadable save cannot invalidate another chapter */}
 return null;
}
function save(storage,id,map,done){
 if(!active(storage,id,map))return 'trial';
 if(!['won','lost'].includes(done?.outcome)||!Number.isFinite(done.elapsedSeconds)||done.elapsedSeconds<0)return 'error';
 const payload={...done,runId:id,map};
 try{
  const current=storage.getItem(key(id));
  if(current!==null){
   const prior=JSON.parse(current);
   if(prior?.runId!==id||prior?.map!==map||!['won','lost'].includes(prior?.outcome))return 'error';
   return root.RiverCompany&&!root.RiverCompany.file(storage,prior)?'error':'existing';
  }
  const companyAftermath=root.RiverCompany?.aftermath(storage,payload);
  if(companyAftermath)payload.companyAftermath=companyAftermath;
  storage.setItem(key(id),JSON.stringify(payload));
  return root.RiverCompany&&!root.RiverCompany.file(storage,payload)?'error':'saved';
 }catch{return 'error';}
}
const saveKey=({chapter='one',crisis}={})=>chapters[chapter+(crisis?'-crisis':'')];
const api={active,save,saveKey};
root.CampaignFieldReceipt=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
