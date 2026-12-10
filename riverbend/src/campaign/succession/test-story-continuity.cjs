'use strict';
const assert=require('node:assert/strict');
const C=require('./succession-state'), W=require('./crisis'), Claim=require('../claim/claim-state'), ChapterOne=require('../campaign-state');
const modes={oakenshield:'linked',millbrook:'escort',ashenford:'dispatch'};
let serial=0;
const id=()=>('story-continuity-run-'+String(++serial).padStart(4,'0'));
function battle(s,choice,outcome){
 s=C.select(s,choice);
 const route=C.route(s), next=C.launch(s,id());assert.equal(next.pending.map,route);
 const report={runId:next.pending.runId,map:route,elapsedSeconds:57,outcome,objectives:{mode:modes[route],
  ...(route==='millbrook'?{wagonPercent:outcome==='won'?100:76}:route==='ashenford'?{dispatchRecovered:true,dispatchExtracted:outcome==='won'}:{})}};
 assert.equal(C.accept(next,{...report,objectives:{mode:'wrong'}}),null);
 const filed=C.accept(next,report);
 assert(filed);assert.equal(C.load(JSON.stringify(filed)).records.at(-1).dossier.map,route);
 assert.equal(filed.records.at(-1).dossier.outcome,outcome);
 if(route==='ashenford'&&outcome==='lost')assert.match(filed.records.at(-1).dossier.copy,/could not get it out/);
 if(route==='millbrook'&&outcome==='lost')assert.match(filed.records.at(-1).dossier.copy,/76%/);
 return filed;
}
const ch1={...ChapterOne.fresh(),stage:4,silver:16,supply:4,renown:1,records:[
 {map:'millbrook',outcome:'lost',contract:{pct:76,partial:true,asked:true}},
 {map:'riverbend',outcome:'lost',objectives:{keepCaptured:false}},
 {map:'frostcrag',outcome:'won'}
]};
let count=0, evidence=new Set();
for(const alignment of ['elara','cael','free'])for(const opener of ['rescue','patronage'])
for(const first of ['won','lost'])for(const bid of ['undercut','premium','watch'])
for(const second of ['won','lost'])for(const lastJob of ['listen','muster'])for(const last of ['won','lost']){
 const initial=C.fresh(ch1,true);
 const before=battle(C.signal(initial,alignment),opener,first);
 const middle=battle(before,bid,second);
 const final=battle(middle,lastJob,last);
 const verdict=C.settlement(final), council=Claim.start(final);
 assert.equal(verdict.dossier.map,council.priorReport.map);
 assert(!Claim.newerLedger(council,final));assert(Claim.newerLedger({...council,sourceRun:'old-chapter-2-run-0001'},final));
 assert.equal(verdict.dossier.outcome,last);
 assert.match(Claim.current(council).quote,/Harl/);
 assert(!/dispatch reached/.test(verdict.summary)||verdict.dossier.kind==='dispatch');
 assert.equal(council.earlierToll,'harl');
 assert.equal(council.patronageResult,opener==='patronage'?'repaid':null);
 assert.equal(council.pledge,'free','an early signal is not a sworn oath');
 let x=council;for(const c of ['conserve','reserve','compact'])x=Claim.decide(x,c);
 const trial=Claim.launch(Claim.setMap(x,'millbrook'),id());
 const end=Claim.accept(trial,{runId:trial.pending.runId,map:'millbrook',outcome:last,elapsedSeconds:31,objectives:{mode:'escort'}});
 assert.equal(end.final.rivalSpeaker,council.region.millbrook==='grey');
 if(opener==='patronage')assert.match(end.final.callback,/not the same as swearing an oath/);
 evidence.add(verdict.dossier.kind);
 count++;
}
assert.equal(evidence.size,6);
const court=C.speak(battle(C.signal(C.fresh(ch1,true),'free'),'rescue','lost'),'court');
const wounded=battle(court,'watch','lost');
assert.equal(wounded.bond,2);
const united=C.marriage(C.followCourt(wounded,'honest'),'propose');
assert(united.married,'defeat cannot veto an honest relationship moment');
assert.equal(C.pledge(united,'elara').pledge,'elara');assert.equal(C.pledge(united,'cael'),united);
assert(!C.marriage(C.followCourt(wounded,'quiet'),'propose').married);
console.log('PASS '+count+' campaign journeys agree on objective, outcome, council testimony, debt, and rival identity; courtship is independent of the battle result');
