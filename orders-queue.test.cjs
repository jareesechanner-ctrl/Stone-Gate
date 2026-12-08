// Slice 1: one order queue for the player and the enemy, planning while paused, halt, wait,
// and every setting in one file.
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.StoneCraft=require('./craft.js');
require('./battle.js');
const CONFIG=require('./config.js');
const B=global.StoneBattle,O=require('./orders.js');

function open(){
 const session=O.create(),s=session.state;
 const squad=id=>s.squads.find(q=>q.id===id);
 const order=(type,id,detail)=>O.issue(session,{type,squad:id,...detail});
 const run=seconds=>{for(let i=0;i<Math.round(seconds*60);i++)O.step(session);};
 const runUntil=(done,seconds=30)=>{for(let i=0;i<seconds*60&&!done();i++)O.step(session);assert.ok(done(),'never happened');};
 const start=()=>O.issue(session,{type:'start'});
 return {session,s,squad,order,run,runUntil,start};
}
/** A started battle with the defenders gone but for one archer squad that is out of the way. */
function battle(){
 const b=open();b.start();b.s.nextAI=Infinity;
 for(const q of b.s.squads)if(q.team==='red'&&q.id!=='redbow')for(const u of q.units)u.hp=0;
 return b;
}
const shape=o=>[o.type,o.status,o.trigger];

test('a squad holds a queue of plain orders: the first is active, the rest pending',()=>{
 const b=battle(),pike=b.squad('pike');
 b.order('move','pike',{x:280,y:300});
 b.order('queue','pike',{x:280,y:420});
 assert.deepEqual(pike.orders.map(shape),[['MOVE','active',null],['MOVE','pending',null]]);
 assert.deepEqual([pike.orders[1].params.x,pike.orders[1].params.y],[280,420]);
 assert.deepEqual(JSON.parse(JSON.stringify(pike.orders)),pike.orders,'plain data');
 b.runUntil(()=>pike.orders.length===1);
 assert.equal(pike.orders[0].status,'active');
 b.runUntil(()=>pike.orders[0].status==='done');
});
test('wait holds the squad for its seconds, then the next order starts',()=>{
 const b=battle(),pike=b.squad('pike'),x=pike.x;
 b.order('wait','pike',{seconds:3});
 b.order('queue','pike',{x:300,y:214});
 b.run(2.8);
 assert.equal(pike.x,x,'still waiting');
 assert.match(B.label(b.s,pike),/^Holding · Waiting 1s \(\+1 queued\)/);
 b.run(.5);
 assert.ok(pike.x>x,'marching once the wait is over');
});
test('a formation change can be queued, and an immediate one leaves the orders alone',()=>{
 const b=battle(),pike=b.squad('pike');
 b.order('move','pike',{x:280,y:300});
 b.order('formation','pike',{name:'column',append:true});
 b.order('queue','pike',{x:280,y:420});
 b.order('formation','pike',{name:'guard'});
 assert.equal(pike.formation,'guard');
 assert.deepEqual(pike.orders.map(o=>o.type),['MOVE','CHANGE_FORMATION','MOVE']);
 b.runUntil(()=>pike.orders.length===1);
 assert.equal(pike.formation,'column','applied when its turn came');
 assert.equal(pike.orders[0].params.y,420);
});
test('halt clears the queue and stops the squad where it stands',()=>{
 const b=battle(),pike=b.squad('pike');
 b.order('move','pike',{x:340,y:560});
 b.order('queue','pike',{x:100,y:100});
 b.run(1);
 assert.equal(b.order('halt','pike'),true);
 const {x,y}=pike;
 b.run(2);
 assert.deepEqual([pike.x,pike.y,pike.orders],[x,y,[]]);
});
test('orders given while paused change nothing until time runs, and show their route at once',()=>{
 const b=battle(),pike=b.squad('pike');
 b.s.gates.outer=0;
 const {x,y}=pike;
 // No ticks are run here: that is what a pause is.
 assert.equal(b.order('command','pike',{target:'gatehouse'}),true);
 assert.deepEqual([pike.x,pike.y],[x,y]);
 const course=B.course(b.s,pike);
 assert.ok(course.points.length>2,'the planned path goes through the gate, not through the wall');
 b.run(.5);
 assert.ok(pike.x>x);
});
test('orders planned during deployment run when the battle begins',()=>{
 const b=open(),pike=b.squad('pike');
 assert.equal(b.order('queue','pike',{x:300,y:300}),true);
 assert.equal(b.order('wait','pike',{seconds:2}),true);
 assert.equal(b.order('move','pike',{x:120,y:260}),true,'a plain click still places the squad');
 assert.deepEqual([pike.x,pike.y],[120,260]);
 assert.deepEqual(pike.orders.map(o=>o.type),['MOVE','WAIT'],'placing keeps the plan');
 assert.equal(b.order('hold','pike'),false,'nothing else is carried out before the battle');
 b.start();b.run(1);
 assert.ok(pike.x>120);
});
test('the enemy commands through the same queue',()=>{
 const b=open();b.start();b.run(2);
 for(const q of b.s.squads.filter(q=>q.team==='red')){
  assert.equal(q.orders.length,1,q.id);
  if(q.id==='innerward')assert.equal(q.orders[0].type,'HOLD','the inner garrison holds its post through the same order queue');
  else assert.ok(['MOVE','ATTACK'].includes(q.orders[0].type),q.id);
  assert.ok(['active','done'].includes(q.orders[0].status),q.id);   // done once it has reached its post
 }
 assert.equal(b.order('move','redgate',{x:300,y:300}),false,'the player cannot command them');
});
test('a squad that breaks drops its orders, says so, and takes no more',()=>{
 const b=battle(),pike=b.squad('pike');
 b.order('move','pike',{x:300,y:300});
 b.order('queue','pike',{x:100,y:100});
 pike.morale=5;
 b.run(.1);
 assert.deepEqual(pike.orders.map(o=>o.type),['FLEE']);
 assert.ok(b.s.log.some(v=>v.msg==='Ash Pikes breaks! Its orders are dropped.'));
 assert.equal(b.order('move','pike',{x:300,y:300}),false);
 assert.equal(b.order('wait','pike',{seconds:2}),false);
});
test('the numbers come from the settings file',()=>{
 const march=()=>{const b=battle(),pike=b.squad('pike'),x=pike.x;b.order('move','pike',{x:360,y:214});b.run(1);return pike.x-x;};
 const before=march(),speed=CONFIG.move.speed.spears;
 CONFIG.move.speed.spears=speed*2;
 try{assert.ok(Math.abs(march()-before*2)<.5);}finally{CONFIG.move.speed.spears=speed;}
 assert.deepEqual(CONFIG.time.speeds,[1,.5,.25,2,.75]);
});
