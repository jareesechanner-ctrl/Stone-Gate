const assert=require('node:assert/strict');
const C=require('./company.js');
const initial={...C.fresh(1),trust:3};
const [first,second]=initial.roster.filter(p=>p.slot.startsWith('line:'));
const squad={role:'line',origin:'core',reply:'yield',yielded:[first.slot,second.slot,'pikes:0']};
const receipt={runId:'regroup-test-123456',outcome:'won',map:'millbrook',personnel:[
 {slot:first.slot,name:first.name,state:'ready'},
 {slot:second.slot,name:second.name,state:'wounded'},
 {slot:'horse:7',name:'Borrowed levy',state:'ready',origin:'loan'}
],squadBreaks:[squad,squad,{role:'bows',origin:'core',reply:'hold',notice:true},{role:'pikes',origin:'core',reply:'cover'}]};
const filed=C.filed(initial,receipt);
assert.equal(filed.trust,3,'cover and hold cancel, and duplicate yield is ignored');
assert.equal(C.filed(filed,receipt),filed,'receipt cannot apply twice');
assert.equal(filed.fieldBreak.entries.length,3);
assert.ok(filed.log.some(x=>x.includes('Survivors gave notice')));
assert.ok(!filed.roster.some(p=>p.name==='Borrowed levy'||p.state==='departed'));
assert.deepEqual(filed.roster.slice(0,2).map(p=>[p.state,p.regroupReturn]),[['regrouping','ready'],['regrouping','wounded']]);
assert.deepEqual(C.view(filed).regrouping.map(s=>[s.id,s.count]),[['line:core',2]]);
const profile=C.profile({getItem:()=>JSON.stringify(filed)});
assert.equal(profile.bond,3);
assert.ok(profile.roster.some(p=>p.slot===second.slot&&p.state==='regrouping'&&p.origin==='core'&&p.injuryStreak===1));
assert.ok(!C.act({...filed,coin:0},{type:'regroup-coin',id:'line:core'}).ok);
assert.ok(!C.act({...filed,energy:0},{type:'regroup-energy',id:'line:core'}).ok);
for(const method of ['coin','energy']){
 const type='regroup-'+method,r=C.act(filed,{type,id:'line:core'});
 assert.ok(r.ok);
 assert.equal(r.state[method],filed[method]-1);
 assert.equal(r.state[method==='coin'?'energy':'coin'],filed[method==='coin'?'energy':'coin']);
 assert.deepEqual(r.state.roster.slice(0,2).map(p=>[p.state,p.injuryStreak]),[['ready',0],['wounded',1]]);
 assert.ok(!C.act(r.state,{type,id:'line:core'}).ok);
}
const recruit={...first,id:first.slot+':7',name:'Recruit'};
const hirings=C.profile({getItem:()=>JSON.stringify({...filed,roster:[recruit]})});
assert.equal(hirings.roster[0].origin,'hire');
console.log('PASS camp break receipts, truthful outcomes, field profile, hire origin and paid reform options');
