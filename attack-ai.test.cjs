const test=require('node:test');
const assert=require('node:assert/strict');
const {update}=require('./attack-ai.js');
const M=require('./map-data.js');
function setup(wall='tower'){
 const s={scenario:'defense',mode:'battle',time:0,gates:{...M.gates},gatehouse:0,
  squads:M.squads.map(([id,name,team,role,x,y,n,node])=>({id,name,team,role,x,y,n,node,z:0,morale:100,ammo:60,actionUntil:0})),
  craft:['ram','tower','ladder'].map(id=>({id,enabled:id==='ram'||id===wall,status:'idle',hp:100,...M.engines[id]}))};
 const calls=[];
 const a={count:q=>q.n,say:(_,message)=>calls.push(['say',message]),
  send:(_,q,o)=>{calls.push([q.id,o.type,o.params.key]);return true;},
  command:(_,q,id)=>{calls.push([q.id,'command',id]);const c=s.craft.find(x=>x.id===id);if(c&&c.status!=='ready')c.crew=q.id;return true;},
  active:(_,q)=>{calls.push([q.id,'volley']);q.actionUntil=s.time+12;return true;}};
 return {s,calls,a,go:time=>{s.time=time;update(s,a);}};
}
test('stages once, then assigns the ram and tower without reissuing or inventing a breach',()=>{
 const {s,calls,go}=setup();go(0);go(5);go(12);
 assert.equal(calls.filter(x=>x[1]==='MOVE').length,5);
 assert.equal(calls.some(x=>x[1]==='command'),false);
 go(15);go(25);go(40);
 assert.deepEqual(calls.filter(x=>x[1]==='command'),[['ward','command','ram'],['vane','command','tower']]);
 assert.equal(calls.some(x=>x[1]==='ATTACK_MOVE'),false);
 assert.equal(s.attackAI.phase,'setup');
});
test('an actual crossing sends one squad first, another after the pause; cavalry waits for the gate',()=>{
 const {s,calls,go}=setup();go(15);
 s.craft.find(x=>x.id==='tower').status='ready';
 go(26);go(31);
 assert.deepEqual(calls.filter(x=>x[2]==='tower'),[['vane','command','tower'],['vane','command','tower']]);
 assert.equal(calls.some(x=>x[0]==='pike'&&x[1]==='command'),false);
 go(38.5);
 assert.ok(calls.some(x=>x[0]==='pike'&&x[2]==='tower'));
 assert.equal(calls.some(x=>x[0]==='reserve'),false);
 s.gates.outer=0;go(42);
 assert.ok(calls.some(x=>x[0]==='reserve'&&x[2]==='hold'));
 s.gatehouse=1;s.gates.inner=0;go(55);
 assert.ok(calls.some(x=>x[0]==='ward'&&x[2]==='keep'));
 assert.equal(s.attackAI.phase,'keep');
});
test('uses the ladder alternative and replaces a fallen ram crew without reading red orders',()=>{
 const {s,calls,go}=setup('ladder');
 for(const q of s.squads.filter(q=>q.team==='red'))Object.defineProperty(q,'orders',{get(){throw Error('red orders unavailable');}});
 go(15);
 assert.ok(calls.some(x=>x[0]==='pike'&&x[2]==='ladder'));
 s.squads.find(q=>q.id==='ward').n=0;
 go(25);
 assert.ok(calls.some(x=>x[0]==='vane'&&x[2]==='ram'));
 assert.equal(calls.some(x=>x[2]==='tower'),false);
});
test('real engines and orders let an abandoned defense fall',()=>{
 global.StoneCraft=require('./craft.js');
 require('./battle.js');
 const B=global.StoneBattle;
 const s=B.fresh(345011,'defense');
 for(const q of s.squads.filter(q=>q.team==='red')){
  if(q.id==='chief'){
   Object.assign(q,{x:995,y:585,node:'courtS',z:0});
   for(const [i,person] of q.units.entries())Object.assign(person,{x:991+i,y:572+i,z:0});
  }else for(const person of q.units)person.hp=0;
 }
 assert.ok(B.execute(s));
 let bridge=null,breach=null;
 for(let i=0;i<4200&&s.mode==='battle';i++){
  B.step(s,1/30);
  if(bridge==null&&s.craft.some(global.StoneCraft.routeReady))bridge=s.time;
  if(breach==null&&s.gates.outer<=0)breach=s.time;
 }
 assert.ok(bridge>=15&&bridge<46,'real bridge at '+bridge);
 assert.ok(breach>=15&&breach<70,'real breach at '+breach);
 assert.ok(s.keep>=1,'Blue reaches and captures the abandoned keep by '+s.time);
});

test('loss of the tower reroutes inland attackers and holds the stranded second wave',()=>{
 const {s,calls,go}=setup();
 go(15);
 const tower=s.craft.find(x=>x.id==='tower'),ram=s.craft.find(x=>x.id==='ram');
 const vane=s.squads.find(q=>q.id==='vane'),pike=s.squads.find(q=>q.id==='pike');
 tower.status='ready';go(26);go(39);
 Object.assign(vane,{x:445,z:1,node:'swall',orders:[{type:'CROSS'}]});
 pike.orders=[{type:'CROSS'}];pike.morale=21;
 tower.status='destroyed';tower.hp=0;
 s.squads.find(q=>q.id==='ward').n=0;ram.crew=null;
 go(42);go(48);
 assert.ok(calls.some(x=>x[0]==='vane'&&x[1]==='ATTACK_MOVE'&&x[2]==='hold'));
 assert.equal(calls.filter(x=>x[0]==='pike'&&x[1]==='HOLD').length,1);
 assert.equal(calls.some(x=>x[0]==='vane'&&x[2]==='ram'),false);
 assert.equal(s.attackAI.phase,'cutoff');
});
