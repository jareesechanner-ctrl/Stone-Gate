const {test}=require('node:test'),assert=require('node:assert/strict'),F=require('./front-line.js');
global.StoneCraft=require('./craft.js');require('./battle.js');
const B=global.StoneBattle,O=require('./orders.js');
const state=(id,stuff={})=>({id,name:id.toUpperCase(),holder:'ward',holderCount:11,holderSize:11,pressure:.1,cohesion:.9,state:'steady',...stuff});
test('display distinguishes threatened, withdrawing, held and unstaffed posts without changing the report',()=>{
 const report={sites:[state('north'),state('south',{underFire:true,pressure:.08}),state('gate',{holder:null,cohesion:0}),state('keep',{state:'falling-back'})]};
 const original=JSON.stringify(report),res=F.read(report);
 assert.deepEqual(res.sectors.map(s=>s.status),['held','held','open','retreat']);
 assert.equal(res.alert.text,'SOUTH · Arrow fire');assert.equal(res.alert.detail,'11/11 standing');
 assert.equal(JSON.stringify(report),original);
});
test('reports open lines separately from a falling back or strained post',()=>{
 const res=F.read({sites:[state('south',{state:'lost',underFire:true}),state('north',{state:'warning'}),state('gate',{pressure:.51}),state('keep')]});
 assert.deepEqual(res.sectors.map(s=>s.status),['open','breaking','pressured','held']);
 assert.equal(res.alert.id,'south');assert.equal(res.alert.tone,'fire');
});
test('default Hold Stonegate exposes a South Wall arrow alert before any loss or melee',()=>{
 const session=O.create({scenario:'defense'}),s=session.state;
 O.issue(session,{type:'start'});
 const watch=s.squads.find(q=>q.id==='redsouth');
 let result=null;
 for(let i=0;i<400&&O.step(session);i++){
  const a=F.read(B.defenseView(s)).alert;
  if(a?.id==='south'&&a.tone==='fire'){result=a;break;}
 }
 assert.ok(result,'the real attack must trigger the arrow alert');
 assert.ok(s.time>1&&s.time<6,'it is an early warning, not a melee warning: '+s.time);
 assert.equal(B.count(watch),11);assert.equal(B.clash(s,watch),null);
 assert.equal(result.detail,'11/11 standing');
 assert.equal(O.hash(s),O.hash(O.replay(O.record(session)).state));
});