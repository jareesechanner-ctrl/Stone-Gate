'use strict';
const assert=require('node:assert/strict');
const C=require('./succession-state'), W=require('./crisis'), Claim=require('../claim/claim-state');
const id=i=>'riverbend-crisis-test-'+i;
function fight(s,choice,outcome,n){
 const next=C.launch(C.select(s,choice),id(n));assert(next,choice);
 assert(C.load(JSON.stringify(next)), 'the dynamic battlefield restores after reload');
 const report={runId:id(n),map:next.pending.map,outcome,elapsedSeconds:68};
 assert(!C.accept(next,{...report,map:'frostcrag'}));
 const filed=C.accept(next,report);assert(filed);assert(!C.accept(filed,report));
 return {filed, sent:next.pending};
}
assert(!C.launch(C.select(C.fresh(null,true),'rescue'),id(0)), 'require a declared position');
let green=fight(C.signal(C.fresh(null,true),'elara'),'rescue','won',1).filed;
assert.equal(green.crisis.posts.oakenshield,'greenwatch');
assert.equal(green.crisis.stocks.greenwatch,1);
const middle=fight(green,'watch','won',2);
assert.equal(middle.sent.map,'ashenford');
assert.equal(middle.filed.crisis.posts.millbrook,'grey');
assert.equal(middle.filed.crisis.day,2);
assert(middle.filed.crisis.log.some(x=>x.actor==='grey'&&x.text.includes('2 supplies')));
green=middle.filed;
const trade=C.pact({...green,trust:{...green.trust,reedmark:2}});
assert(trade.crisis.pact);assert.equal(trade.silver,green.silver-2);
assert.equal(C.pact(trade),trade);
const hit=fight(trade,'listen','lost',3);
assert.equal(hit.sent.map,'millbrook');assert.equal(hit.sent.regional.penalty,8);
assert.equal(hit.filed.supply,trade.supply+1);
assert(C.done(hit.filed));assert.equal(Claim.start(hit.filed).region.millbrook,'grey');

let warm=fight(C.signal(C.fresh(null,true),'cael'),'patronage','lost',4).filed;
assert.notEqual(warm.crisis.posts.oakenshield,'rowan');
assert.equal(warm.crisis.stocks.emberheart,2);
const short=fight(C.speak(warm,'court'),'undercut','won',5);
assert.equal(short.sent.map,'millbrook');assert.notEqual(short.filed.crisis.posts.millbrook,'grey');
assert.equal(short.filed.bond,2);
assert(!C.marriage(short.filed,'propose').married,'winning alone does not build a marriage');
const closer=C.followCourt(short.filed,'honest');
assert(C.marriage(closer,'propose').married);
assert(!C.marriage(C.pledge(closer,'cael'),'propose').married);
const third=fight(short.filed,'listen','won',6);
assert.equal(third.sent.map,'ashenford');
assert.notDeepEqual(third.filed.records.map(r=>r.map),hit.filed.records.map(r=>r.map));
assert(C.load(JSON.stringify(hit.filed)));assert(C.load(JSON.stringify(third.filed)));

const vm=require('node:vm'),fs=require('node:fs'),w={};
vm.runInNewContext(fs.readFileSync(require('node:path').resolve(__dirname,'../../campaign-field/receipt.js'),'utf8'),{window:w});
const pending=C.launch(C.select(C.signal(C.fresh(null,true),'free'),'rescue'),id(7));
const store={getItem:k=>k===W.SAVE?JSON.stringify(pending):null};
const active=w.CampaignFieldReceipt.active(store,id(7),'oakenshield');
assert.equal(active.chapter,'succession');assert(active.crisis);
const sparedRoad={ch1_parley_spared:true,vennSpared:true};
const roadExpedition=C.launch(C.select({...trade,road:sparedRoad},'listen'),id(8));
assert.equal(roadExpedition.pending.roadReputation,'spared');
assert.equal(roadExpedition.pending.regional.owner,'grey');
assert.match(C.vennMemory(roadExpedition),/Venn walked out of Millbrook/);
assert.equal(C.vennMemory({road:{ch1_parley_pressed:true}}),null,'no Venn callback for a non-Venn parley');
assert.match(C.vennMemory({road:{ch1_parley_pressed:true,vennPressed:true}}),/refused the patrol/);
const greyResult={runId:id(8),map:roadExpedition.pending.map,outcome:'lost',elapsedSeconds:68,
 objectives:{roadParley:{reply:'spared',survivors:12,leaderAlive:false,opponent:'sable'}}};
const merciful=C.accept(roadExpedition,greyResult);
assert.equal(merciful.road.sableSpared,true,'real Grey mercy survives independent wagon result');
assert.equal(Claim.start(merciful).road.sableSpared,true);
assert(!C.accept(merciful,greyResult),'cannot count the same mercy twice');
for(const bad of [{opponent:'house'},{survivors:0},{survivors:33},{survivors:2.5},{reply:'guarded'},{leaderAlive:1}]){
 const invalid={...greyResult,objectives:{roadParley:{...greyResult.objectives.roadParley,...bad}}};
 assert.equal(C.accept(roadExpedition,invalid).road.sableSpared,undefined,'bad mercy payload cannot add council backing');
}
assert.equal(C.accept({...roadExpedition,pending:{...roadExpedition.pending,regional:{owner:'emberheart'}}},greyResult).road.sableSpared,undefined,'a house field receipt cannot introduce Sable');
const pressed=C.launch(C.select({...trade,road:{...sparedRoad,ch1_parley_pressed:true}},'listen'),id(9));
assert.equal(pressed.pending.roadReputation,'pressed','no quarter takes precedence over generic mercy');
console.log('PASS distinct middle battles, priced faction turns, no duplicate turns, rival relief, consent, non-marriage pact, and Chapter III carryover');
