'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),root={};
const campaign=require('./src/campaign/campaign-state.js');
for(const [,s] of fs.readFileSync('dist/Break-the-Line-Hold-Riverbend.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)){
 new Function('window','module','require',s)(root,undefined,undefined);
 if(root.StoneOrders)break;
}
const {muster,launch,accept,resultKey,SAVE}=campaign;
const ledger=new Map(),storage={getItem:k=>ledger.get(k)??null,setItem:(k,v)=>ledger.set(k,v)};
const first='00000000-0000-4000-8000-000000000001';
const hold='00000000-0000-4000-8000-000000000002';
const final='00000000-0000-4000-8000-000000000003';
let s=muster(campaign.fresh());
s=launch(campaign.decide(s,'guides'),'millbrook',first);
assert(s&&campaign.gameUrl(s.pending).includes('campaign-field'));
assert(!accept(s,{runId:hold,map:'millbrook',elapsedSeconds:90,outcome:'won'}));
s=accept(s,{runId:first,map:'millbrook',elapsedSeconds:90,outcome:'lost'});
assert.equal(s.stage,2,'field loss still opens Riverbend');
s=launch(campaign.predict(campaign.decide(s,'rally'),'time'),'riverbend',hold);assert(s&&campaign.gameUrl(s.pending).includes('campaignRun='+hold));
storage.setItem(SAVE,JSON.stringify(s));
const O=root.StoneOrders,game=O.create({scenario:'defense'}),sim=game.state;
assert(O.issue(game,{type:'foundation',action:'enable',campaignPrep:s.pending.prep}));
assert.equal(sim.defenseDeadline,62);
assert(O.issue(game,{type:'start'}));
let guard=0;
while(sim.mode==='battle'&&guard++<5000){
 O.step(game);
 if(root.RiverChampions.pending(sim)&&sim.champions.stage==='offer')
  assert(O.issue(game,{type:'foundation',action:'championsReply',choice:'decline'}));
}
assert.equal(sim.mode,'ended');
const packet=require('./src/riverbend-campaign-result.js').packet(game,'actual-native-siege-0001');
assert(require('./src/riverbend-campaign-return.js').save(storage,hold,packet),'actual native siege is eligible to return');
const submitted=JSON.parse(storage.getItem(resultKey(hold)));
s=accept(s,submitted);assert.equal(s.stage,3);
assert.deepEqual(s.records.at(-1).objectives,packet.objectives);
assert.equal(s.records.at(-1).lesson.model,'Value of information');
assert.equal(s.records.at(-1).lesson.choice,'rally');
assert.match(s.records.at(-1).lesson.evidence,/Battle report: 62 seconds/);
assert(!accept(s,submitted),'duplicate siege result cannot pay twice');
s=launch(campaign.decide(s,'charter'),'ashenford',final);assert(s);
s=accept(s,{runId:final,map:'ashenford',elapsedSeconds:140,outcome:'won'});
assert.equal(s.stage,4);assert(campaign.ending(s));
assert.deepEqual(s.records.map(r=>r.map),['millbrook','riverbend','ashenford']);
console.log('PASS scoped campaign route through an actual native Hold siege, report, duplicate protection, and ending');
