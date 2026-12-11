'use strict';
const assert=require('node:assert/strict'),C=require('./company.js');
const person=(s,name)=>C.view(s).people.find(p=>p.name===name);
const make=()=>C.fresh(123);
const reply=(s,p,t,o)=>C.act(s,{type:'reply',id:person(s,p).id+':'+t+':'+o});
const initial=make();
for(const p of C.view(initial).people){
 assert.ok(p.conversations.length>=2);
 for(const t of p.conversations){
  assert(t.title&&t.setup&&t.replies.length>=3);
  assert.equal(new Set(t.replies.map(x=>x.reply)).size,t.replies.length);
  assert(t.replies.every(x=>x.line&&x.tone&&Number.isSafeInteger(x.applied.trust)));
 }
}
assert.match(person(initial,'Rook').conversations.find(t=>t.id==='ask').model[0],/bottleneck/i);
const base=C.act(initial,{type:'talk',id:person(initial,'Rook').id+':listen'}).state;
assert.equal(person(base,'Rook').conversations[0].answered,true);
assert.match(person(base,'Rook').conversations[0].memory.copy,/Reedbank/);
assert(person(base,'Rook').conversations.some(t=>t.id==='follow'));
assert.equal(reply(base,'Rook','listen','principled').ok,false);
const good=reply(base,'Rook','ask','pragmatic');
const bad=reply(base,'Rook','ask','sharp');
const mild=reply(base,'Rook','ask','guarded');
assert.equal(good.state.energy,base.energy-1);assert.equal(good.state.trust,base.trust+1);
assert.equal(bad.state.trust,base.trust-1);assert.equal(person(bad.state,'Rook').trust,0);
assert.equal(mild.state.trust,base.trust);
assert.equal(person(good.state,'Rook').trust,2);
assert.match(person(C.read(JSON.stringify(good.state)),'Rook').conversations.find(t=>t.id==='ask').memory.line,/retreat call/);
assert.equal(reply(good.state,'Rook','ask','sharp').ok,false);
const paid=reply(initial,'Tarin','ask','pragmatic');
assert.equal(paid.state.coin,initial.coin-1);
assert.equal(reply({...initial,coin:0},'Tarin','ask','pragmatic').ok,false);
assert.equal(reply({...initial,energy:0},'Nessa','ask','principled').ok,false);
assert.equal(reply(C.depart(initial,{names:[person(initial,'Nessa').id]}),'Nessa','ask','principled').ok,false);
assert.equal(person({...initial,trust:9},'Rook').conversations[1].replies[0].applied.company,0);
assert.equal(person({...initial,trust:9},'Rook').conversations[1].replies[0].companyAtLimit,true);
console.log('Every roster member has spoken choices. Tones, exact costs, legacy transcripts, limits, and one-time consequences verified.');
