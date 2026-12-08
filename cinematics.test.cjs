const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('./cinematics.js');
const fresh=()=>({mode:'deploy',time:0,scenario:'defense',playerTeam:'red',gates:{outer:175,inner:150},gatehouse:0,squads:[],withdrawals:[]});
test('battle start, impact, breach, and gatehouse have distinct cues without inventing events',()=>{
 const c=C.create(),s=fresh();assert.deepEqual(c.observe(s),[]);
 s.mode='battle';assert.equal(c.observe(s)[0].type,'muster');
 s.time=1;s.gates.outer=150;assert.equal(c.observe(s)[0].type,'impact');
 s.time=1.1;s.gates.outer=149;assert.deepEqual(c.observe(s),[],'minor changes do not machine-gun sound');
 s.time=12;s.gates.outer=0;
 let result=c.observe(s);assert.equal(result[0].type,'breach');assert.equal(result[0].label,'OUTER GATE BREACHED');
 assert.equal(c.view(s.time).card.type,'breach');assert.deepEqual(c.observe(s),[]);
 s.time=17;s.gatehouse=1;s.gates.inner=0;result=c.observe(s);
 assert.deepEqual(result.map(x=>x.type),['gatehouse'],'a gatehouse capture gives one important cue');
 assert.equal(c.view(s.time).card.label,'GATEHOUSE LOST');
 assert.equal(c.view(20).card,null);
});
test('waves, completed withdrawal, friendly line break and result read the correct event exactly once',()=>{
 const s=fresh(),c=C.create();
 Object.assign(s,{mode:'battle',time:10});c.observe(s);
 s.time=17;s.attackAI={phase:'first'};assert.equal(c.observe(s)[0].label,'FIRST WAVE');
 s.time=22;s.attackAI.phase='second';assert.equal(c.observe(s)[0].label,'FOLLOW-UP WAVE');
 s.time=25;s.squads.push({id:'bows',name:'Court Bows',team:'red',x:505,y:300});s.withdrawals.push({id:7,cover:'bows',phase:'lead-withdrawing',rally:{x:505,y:497}});
 assert.deepEqual(c.observe(s),[]);
 s.time=28;s.withdrawals[0].phase='complete';assert.match(c.observe(s)[0].description,/Court Bows/);
 assert.deepEqual(c.observe(s),[]);
 s.time=30;s.squads[0].brokenFormation=true;assert.equal(c.observe(s)[0].type,'line');
 s.time=34;s.mode='ended';s.failed=true;assert.equal(c.observe(s)[0].description,'defeat');
});
test('visual cue snapshot and reduced motion are presentation only',()=>{
 const s=fresh(),c=C.create();c.observe(s);s.mode='battle';s.time=1;s.gates.outer=0;
 const before=JSON.stringify(s);c.observe(s);assert.equal(JSON.stringify(s),before);
 let count=0;
 const ctx=new Proxy({}, {get:()=>()=>count++});
 C.draw(ctx,c.view(1.2).effects,1.2,true);assert.equal(count,0);
 C.draw(ctx,c.view(1.2).effects,1.2,false);assert.ok(count>10);
});
