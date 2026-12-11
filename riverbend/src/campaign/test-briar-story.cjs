'use strict';
const assert=require('node:assert/strict'),C=require('./campaign-state.js'),Company=require('./camp/company.js'),J=require('./travel.js');
const B=globalThis.RiverBriar=require('./briar-story.js');
const p='side-0000000000000001',escort='ledger-00000000000001';
for(const [reply,memory,extra] of [['spared','persistent_north',0],['disarmed','persistent_desperate',1],['guarded','jailed',0],['pressed','scattered',0]]){
 const s=B.take(C.fresh(),'advance'),a=B.sideLaunch(s,p,'briar');
 assert.equal(s.silver,13);assert.equal(a.stage,0);
 const r={map:'briar',runId:p,outcome:'won',elapsedSeconds:10,casualties:{rival:4},objectives:{roadParley:{opponent:'briar',reply}}};
 const b=B.sideAccept(a,r);
 assert.equal(b.briar.bandits,memory);assert.equal(b.supply,4+extra);assert.equal(b.silver,15);
 assert.equal(B.sideAccept(b,r),null);
 const bid=B.bid(b,'pragmatic');assert.equal(bid.elaraBid.fee,3);
 for(const [victory,sealBroken,halDown,fee,out] of [['won',false,false,3,'intact'],['won',true,false,2,'damaged'],['won',false,true,2,'damaged'],['lost',true,true,0,'lost']]){
  const started=B.ledgerLaunch({...bid,stage:1},escort,{});const n=C.accept(started,{map:'millbrook',runId:escort,outcome:victory,elapsedSeconds:21,objectives:{mode:'escort',ledgerEscort:true,wagonPercent:victory==='won'?100:65,sealBroken,halDown}});
  assert.equal(n.stage,2);assert.equal(n.elaraLedger.outcome,out);assert.equal(n.silver,bid.silver+fee);
  assert.equal(n.records[0].contract,undefined);assert.match(C.siegeLetter(n.records[0])[0],/no grain receipt/);
 }
 const next=B.remnant({...b,stage:0},'honor',3,false);
 assert.equal(next.briarCallback,memory==='persistent_north'?'passed':memory==='persistent_desperate'?'fight':undefined);
}
{
 const ready=B.take(C.fresh(),'decline');
 assert(B.bidTalk[0][1].includes('My sister'));
 assert(B.bidTalk[1][1].includes('grain is a separate job'));
 for(const [id,fee] of [['principled',4],['guarded',4],['pragmatic',3],['sharp',4]]){
  const answer=B.bid(ready,id), chosen=id==='sharp'?B.bid(answer,'press'):answer;
  const state=B.ledgerLaunch({...chosen,stage:1},escort,{});
  assert.equal(state.pending.contract.fee,fee);
  assert.match(B.ledgerTerms(fee),new RegExp(fee+' silver intact.*2 silver damaged.*0'));
  assert.equal(B.ledgerResult(state,{outcome:'won',objectives:{mode:'escort',ledgerEscort:true,wagonPercent:100,sealBroken:false,halDown:false}}).pay,fee);
 }
 assert.equal(B.bid(B.bid(ready,'sharp'),'withdraw').elaraBid.status,'sable');
}
let company=Company.fresh(8);
const [a,b]=company.roster;
company=Company.filed(company,{map:'briar',runId:p,outcome:'won',personnel:[{slot:a.slot,state:'light'},{slot:b.slot,state:'wounded'}]});
assert.equal(company.roster[0].injury,'light');assert.equal(company.roster[0].injuryStreak,0);
assert.equal(company.roster[1].restLeft,3);
const march=Company.nextDay(company,{rest:false});
assert.equal(march.roster[0].injury,null);assert.equal(march.roster[1].restLeft,3);
const dry=Company.nextDay(march,{rest:true,dry:true});
assert.equal(dry.roster[1].restLeft,1);
const healed=Company.nextDay(dry);assert.equal(healed.roster[1].state,'ready');assert.equal(healed.roster[1].injuryStreak,1);
assert.equal(J.end({...company,dryCamp:true,coin:8}).coin,7);
assert.equal(Company.ridgeHires(company).roster.length,company.roster.length+4);
console.log('PASS Briar receipts and parley echoes, lawful ledger outcomes, no false grain receipts, light and severe recovery, camp wages and real hires');
