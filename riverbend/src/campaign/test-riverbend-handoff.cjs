const assert=require('node:assert/strict');
const C=require('./campaign-state.js');
const Company=require('./camp/company.js');
const ChapterII=require('./succession/succession-state.js');
const st=new Map();
const storage={getItem:k=>st.get(k),setItem:(k,v)=>st.set(k,v)};
const initial=Company.fresh(2);
initial.energy=0;
initial.roster[0].state='wounded';
storage.setItem(Company.SAVE,JSON.stringify(initial));
for(const r of [
 {map:'millbrook',outcome:'won',contract:{pct:100}},
 {map:'millbrook',outcome:'lost',contract:{pct:55,partial:true}},
 {map:'millbrook',outcome:'lost',contract:{pct:12}},
 {map:'oakenshield',outcome:'won'},
 {map:'oakenshield',outcome:'lost'},
]){
 let s={...C.fresh(),stage:2,millbrook:r.map==='millbrook'?{step:'debrief'}:null,records:[{...r,runId:'valid-road-0000000'}]};
 assert.equal(C.handoff(s).step,0);
 assert.equal(C.advanceHandoff(s,3,1),s);
 for(const [step,day] of [[0,1],[1,1],[2,2],[3,3]])s=C.read(JSON.stringify(C.advanceHandoff(s,step,day)));
 assert.equal(C.handoff(s).step,4);
 assert.equal(C.handoff(s).day,3);
 assert.equal(s.records.length,1);
 assert.equal(s.silver,12);
 assert.equal(C.advanceHandoff(s,4,3),s);
 assert.match(C.siegeLetter(r)[0],r.map==='oakenshield'?(r.outcome==='won'?/not a wagon/:/contested/):r.contract.pct===100?/counted/:r.contract.partial?/no delivery/:/no confirmed/);
}
assert.equal(Company.moveToDay(storage,3),true);
const after=Company.read(storage.getItem(Company.SAVE));
assert.equal(after.day,3);assert.equal(after.energy,3);assert.equal(after.coin,initial.coin);
assert.equal(after.roster[0].state,'wounded');
Company.moveToDay(storage,3);
assert.deepEqual(Company.read(storage.getItem(Company.SAVE)),after);
console.log('PASS road outcome variants, saved close-out and dispatch, day idempotence, unchanged wounds and pay');

const prefix=[{runId:'millbrook-0000000001',map:'millbrook',outcome:'lost',contract:{pct:75,partial:true}}];
for(const [outcome,marketCaptured,keepCaptured,scene] of [
 ['won',false,false,/keep and market held.*supply carts/],
 ['won',true,false,/market fell.*supply carts/],
 ['lost',true,true,/keep fell.*families/],
 ['lost',true,false,/market fell.*keep was still standing.*families/],
 ['lost',false,false,/defense ended.*keep was still standing.*families/],
]){
 const siege={runId:'riverbend-0000000001',map:'riverbend',outcome,objectives:{marketCaptured,keepCaptured}};
 const ready={...C.fresh(),stage:3,records:[...prefix,siege]};
 assert.match(C.audience(ready).context,scene);
 for(const [map,lastObjective,total] of [['frostcrag','Gate approach',1],['ashenford','Ruined courtyard',2]]){
  assert.match(C.frontierOrders(map),new RegExp(lastObjective,'i'));
  for(const result of ['won','lost']){
   const runId='frontier-00000000001';
   const started=C.launch(ready,map,runId);
   const report={runId,map,outcome:result,elapsedSeconds:42,reason:'Field result',objectives:{
    stages:result==='won'?total:total-1,total,lastObjective,bestHoldSeconds:7}};
   const closed=C.accept(started,report);
   const [road,hold,frontier]=C.read(JSON.stringify(closed)).records;
   assert.deepEqual(frontier.objectives,report.objectives);
   assert.match(frontier.description,new RegExp(lastObjective,'i'));
   assert.equal(C.accept(closed,report),null);
   assert.equal(road.contract.pct,75);
   assert.equal(hold.objectives.keepCaptured,keepCaptured);
   const carry=ChapterII.fresh(closed,true);
   assert.equal(carry.previous[1].market,marketCaptured);
   assert.equal(carry.previous[2].stages,report.objectives.stages);
   assert.equal(carry.crisis.posts.riverbend,outcome==='won'?'reedmark':'open');
  }
 }
}
const legislature={...C.fresh(),stage:2,records:[{...prefix[0],elaraLedger:{outcome:'damaged'},contract:undefined}]};
assert.match(C.audience(legislature).context,/cannot certify.*no grain receipt/);
assert.equal(C.audience(legislature).options.find(x=>x.id==='stores').delta.supply,-1);
assert.equal(C.ledgerBrief(legislature).name,'Elara’s ledger escort');
