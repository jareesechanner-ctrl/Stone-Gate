const assert=require('node:assert/strict'),C=require('./claim-state.js');
const runId='audit-evidence-test-1234';
let s={...C.start(),stage:3,pending:{runId,map:'ashenford'},trust:{greenwatch:3,emberheart:2,reedmark:3},renown:1,
 decisions:{intel:{id:'conserve',cost:0},pay:{id:'reserve',cost:0,supply:0},terms:{id:'claim'}}};
const receipt={runId,map:'ashenford',outcome:'lost',elapsedSeconds:21,objectives:{dispatchRecovered:true,dispatchExtracted:false}};
const end=(w,r=receipt)=>C.accept({...s,road:{witness:w,civic:5}},r);
const present=end('present'),disclosed=end('disclosed'),dismissed=end('dismissed');
assert.equal(present.final.title,dismissed.final.title,'alliances stay viable without a witness');
assert.match(present.final.evidence.join(' '),/could not say who sent/);
assert.match(disclosed.final.evidence.join(' '),/guild payment/);
assert.match(dismissed.final.evidence.join(' '),/did not count/);
assert.match(dismissed.final.evidence.join(' '),/cannot quote/);
assert.match(dismissed.final.evidence.join(' '),/would not certify/);
assert.equal(dismissed.records[0].dispatchExtracted,false);
const extracted=end(null,{...receipt,outcome:'won',objectives:{dispatchExtracted:true}});
assert.match(extracted.final.evidence.join(' '),/final dispatch was carried out/);
assert.match(C.hearingEvidence({...dismissed,road:{witness:'present'}}).join(' '),/No Ashenford dispatch was filed/);
assert.match(C.hearingEvidence({...s,decisions:{...s.decisions,intel:{id:'verify'}}}).join(' '),/do not prove who gave/);
console.log('PASS evidence changes public dialogue without manufacturing testimony or changing alliance eligibility');
