const assert = require('node:assert/strict');
const R = require('./src/riverbend-campaign-result.js');
const base = {mode:'ended', time:83.772, gatehouse:.4, keep:0, gates:{outer:12}};
for(const scenario of ['defense','assault']) for(const won of [false,true]){
 const state={...base,scenario,won,failed:!won,outcome:won?'champions won':'champions lost'};
 const p=R.packet({state},'test-challenge-result-001');
 assert.equal(p.reason,state.outcome);
 assert.equal(p.outcome,won?(scenario==='defense'?'held':'taken'):'lost');
 assert.deepEqual(p.objectives,{outerGateBreached:false,marketCaptured:false,keepCaptured:false});
 assert.equal(R.packet({state:{...state,outcome:won?'champions lost':'champions won'}},'test-challenge-result-001'),null);
}
const held=R.packet({state:{...base,scenario:'defense',won:true,failed:false,outcome:'relief arrives'}},'test-challenge-result-001');
assert.equal(held.reason,'relief arrives');
console.log('PASS true champion endings export without inventing captured objectives; normal result remains compatible');
