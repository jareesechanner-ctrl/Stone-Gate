const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('./clash');
const squad=(id,team,x)=>({id,name:id,team,x,y:0,z:0,morale:100,units:[{i:0,hp:25},{i:1,hp:18}]});
const fixture=()=>{
 const a=squad('a','blue',0),b=squad('b','red',52),ally=squad('ally','blue',19);
 return [{squads:[a,b,ally],time:0},a,b,ally];
};
const run=(s,sec,hit=()=>{},say=()=>{})=>{
 for(let i=0;i<Math.round(sec*10);i++){
  hit(i);s.time+=.1;C.update(s,.1,say);
 }
};
test('balanced recorded contact reads 50/50 and decays away',()=>{
 const [s,a,b]=fixture();
 assert.equal(C.meter(s,a),null);
 run(s,3,i=>{if(i%5===0){C.record(s,a,b,9,true);C.record(s,b,a,9,true);}});
 const m=C.meter(s,a);
 assert.equal(m.opponent,b.id);assert.equal(m.advantage,.5);assert.ok(m.pressure>0&&m.pressure<=1);
 run(s,3);assert.equal(C.meter(s,a),null);
});
test('committed reinforcements swing the pressure, uncommitted and distant squads do not',()=>{
 const [s,a,b,ally]=fixture();
 C.record(s,a,b,9,true);C.record(s,b,a,9,true);
 assert.equal(C.meter(s,a).advantage,.5);
 C.record(s,ally,b,10,true);assert.ok(C.meter(s,a).advantage>.55);assert.ok(C.meter(s,b).advantage<.5);
 ally.x=180;assert.equal(C.meter(s,a).advantage,.5);
});
test('sustained flank pressure breaks a formation and costs morale without direct damage',()=>{
 const [s,a,b]=fixture(),log=[];
 run(s,14,i=>{if(i%3===0){C.record(s,a,b,12,false);C.record(s,b,a,3,true);}},m=>log.push(m));
 assert.equal(b.brokenFormation,true);assert.equal(a.brokenFormation,false);
 assert.ok(b.morale<93);assert.ok(b.units.every(u=>u.hp===25||u.hp===18));
 assert.equal(log.filter(x=>x==='b formation breaks.').length,1);
 run(s,30);assert.equal(b.brokenFormation,false);assert.ok(b.integrity>.6);
});
test('both sides may rally, but only once per cooldown with a live officer',()=>{
 const [s,a,b]=fixture();a.integrity=.29;b.integrity=.45;a.brokenFormation=true;a.morale=60;
 assert.equal(C.rally(s,a),true);assert.equal(a.brokenFormation,false);assert.equal(a.morale,70);
 assert.equal(C.rally(s,a),false);assert.equal(C.rally(s,b),true);
 s.time=23;a.integrity=.5;a.units[0].hp=0;
 assert.equal(C.rally(s,a),false);
 a.units[0].hp=25;a.routed=true;assert.equal(C.rally(s,a),false);
});
test('opening contact signals an opportunity to react without granting invulnerability',()=>{
 const [s,a,b]=fixture();
 assert.equal(C.impactScale(s,a,b,true),.58);
 assert.equal(C.impactScale(s,a,b,false),.76);
 const exchange=()=>{C.record(s,a,b,11,true);C.record(s,b,a,11,true);};
 run(s,2,exchange);
 let m=C.meter(s,a);
 assert.equal(m.phase,'probing');assert.ok(m.pressure>.2&&m.pressure<.58);
 assert.ok(a.integrity>.92);assert.equal(a.brokenFormation,false);
 run(s,2,exchange);
 m=C.meter(s,a);assert.equal(m.phase,'committing');assert.ok(C.impactScale(s,a,b,true)>.58&&C.impactScale(s,a,b,true)<1);
 run(s,3,exchange);
 m=C.meter(s,a);assert.equal(m.phase,'engaged');assert.equal(C.impactScale(s,a,b,true),1);
});
test('reserves exploit mature contact, but withdrawal breaks contact and resets cadence',()=>{
 const [s,a,b,ally]=fixture();
 const exchange=()=>{C.record(s,a,b,8,true);C.record(s,b,a,8,true);};
 run(s,7,exchange);
 assert.equal(C.impactScale(s,ally,b,false),1);
 const old=C.meter(s,a).advantage;
 C.record(s,ally,b,12,false);
 assert.ok(C.meter(s,a).advantage>old);
 a.x=-250;b.x=250;
 assert.equal(C.meter(s,a),null);
 run(s,3);
 a.x=0;b.x=52;
 assert.equal(C.impactScale(s,a,b,true),.58);
});
