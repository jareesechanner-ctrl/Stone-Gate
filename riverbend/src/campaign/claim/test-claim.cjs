'use strict';
const assert=require('node:assert/strict');
const C=require('./claim-state.js');
const id='0da38210-45a2-4d0f-9cac-345cd464ef90';
const values=new Map();
const storage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};
const previous={version:1,stage:3,silver:10,supply:3,renown:4,trust:{greenwatch:1,emberheart:1,reedmark:1},
 hero:'mara',investment:'hire',trained:false,bond:3,married:true,pledge:'free',opening:'rescue',records:[
 {map:'oakenshield',outcome:'won'},{map:'millbrook',outcome:'lost'},{map:'ashenford',outcome:'won'}]};
storage.setItem(C.PREVIOUS,JSON.stringify({...previous,stage:2}));
assert.equal(C.previous(storage),null,'unfinished Ch2 cannot import');
storage.setItem(C.PREVIOUS,JSON.stringify(previous));
let s=C.start(C.previous(storage));
assert.equal(s.hero,'mara');assert.equal(s.investment,'hire');assert(s.married);assert.equal(s.carried.length,3);
assert.equal(C.launch(s,id),null,'cannot skip political choices');
s=C.decide(s,'verify');assert.equal(s.silver,8);assert.equal(s.stage,1);
s=C.decide(s,'train');assert.equal(s.investment,'train');assert.equal(s.silver,5);
s=C.decide(s,'claim');assert.equal(s.stage,3);
for(const map of Object.keys(C.sites)){
 const next=C.launch(C.setMap(s,map),id);
 assert.deepEqual(next.pending,{runId:id,map,prep:'guides',stance:'cautious',hero:'mara',investment:'train',intel:true});
 assert.match(C.url(next.pending),new RegExp('map='+map+'.*chapter=claim'));
 assert(!C.launch(next,id));assert(!C.setMap(next,'millbrook'));
 assert.equal(C.retreat(next).pending,null);
 assert(!C.accept(next,{runId:id,map:'different',outcome:'won',elapsedSeconds:32}));
 storage.setItem(C.SAVE,JSON.stringify(next));assert.deepEqual(C.read(storage),next,'refresh preserves expedition');
}
const linked=C.accept(C.launch(C.setMap(s,'oakenshield'),id),{
 runId:id,map:'oakenshield',outcome:'won',elapsedSeconds:16.9,
 objectives:{mode:'linked',linkedHoldSeconds:12,peakLinkedZones:2}
});
const D=require('../dispatch-ledger');
assert.equal(D.read(linked.records[0]).mode,'Linked Zone Control');
assert.equal(D.read(linked.records[0]).duration,'0:16');
assert.match(linked.final.audit,/0:16/);
assert.equal(linked.records[0].objectives.linkedHoldSeconds,12);
const pending=C.launch(s,id),result={runId:id,map:'ashenford',outcome:'lost',elapsedSeconds:41,objectives:{stages:1}};
const lost=C.accept(pending,result);
assert.equal(lost.final.title,'Rowan takes the oath','political backing can outlast defeat');
assert.match(lost.final.callback,/Chapter II.*counts in the vote/);
assert.match(lost.final.bond,/both signatures/);
assert.match(lost.final.immediate,/5 silver/);
assert.match(lost.final.feedback,/3 silver and no renown/);
assert.equal(lost.silver,8);assert.equal(lost.stage,4);assert(!C.accept(lost,result),'receipt cannot count twice');
assert.deepEqual(C.previous(storage),previous,'import is read only');
function run(prior,choices,outcome){
 let x=C.start(prior);for(const c of choices)x=C.decide(x,c);
 return C.accept(C.launch(x,id),{...result,outcome});
}
assert.equal(run(null,['conserve','reserve','claim'],'won').final.title,'A captain, not yet a crown','victory does not guarantee legitimacy');
assert.match(run({...previous,pledge:'elara',opening:'patronage'},['conserve','hire','cael'],'lost').final.callback,/pledge you broke/);
assert.match(run({...previous,married:false,bond:0},['conserve','reserve','compact'],'won').final.bond,/No alliance, marriage or successor/);
const broke=C.start({silver:0,supply:0,trust:{}});
assert.equal(C.decide(broke,'verify'),null);assert(C.decide(C.decide(broke,'conserve'),'reserve'),'empty treasury can still progress');
const slim={silver:12,supply:3,renown:1,trust:{reedmark:0},road:{civic:5}};
function narrow(prior,terms='compact'){
 let state=C.start(prior);
 for(const c of ['verify','reserve',terms])state=C.decide(state,c);
 return C.accept(C.launch(state,id),{...result,outcome:'lost'});
}
const withoutGrey=narrow(slim);
assert.equal(withoutGrey.final.title,'A truce on paper');
const withGrey=narrow({...slim,road:{...slim.road,sableSpared:true}});
assert.equal(withGrey.final.title,'Three signatures, one realm');
assert.match(withGrey.final.rival,/I can’t speak to who signed that levy/);
assert.deepEqual(withGrey.final.evidence,withoutGrey.final.evidence,'backing is not additional testimony');
assert.equal(narrow({...slim,road:{...slim.road,sableSpared:true,sable:'closed'}}).final.title,'A truce on paper');
assert.equal(narrow({...slim,road:{...slim.road,sableSpared:true}},'claim').final.greySupport,false);
let orderTest=C.start({...slim,crisis:{posts:{ashenford:'grey'}},road:{ch1_parley_pressed:true,ch1_parley_spared:true}});
for(const c of ['verify','reserve','compact'])orderTest=C.decide(orderTest,c);
const order=C.launch(orderTest,id).pending;
assert.equal(order.roadReputation,'pressed');
assert.deepEqual(order.regional,{owner:'grey',penalty:0});
console.log('PASS Crown Claim: carried pledges, cash and reserves, three real routes, loss/no-dead-end, council legitimacy, reload, and duplicate receipt protection');
