// Slice 2 rules: attack-move, guard, retreat, a hold that does not chase, group pace and
// editing a queue.
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.StoneCraft=require('./craft.js');
require('./battle.js');
const CONFIG=require('./config.js');
const B=global.StoneBattle,O=require('./orders.js'),M=require('./map-data.js');

/** A started battle with one red squad standing where the test puts it, in the open field. */
function battle(x=330,y=120){
 const session=O.create(),s=session.state;
 O.issue(session,{type:'start'});s.nextAI=Infinity;
 for(const q of s.squads)if(q.team==='red'&&q.id!=='redgate')for(const u of q.units)u.hp=0;
 const squad=id=>s.squads.find(q=>q.id===id);
 const order=(type,id,detail)=>O.issue(session,{type,squad:id,...detail});
 const run=seconds=>{for(let i=0;i<Math.round(seconds*60);i++)O.step(session);};
 const runUntil=(done,seconds=30)=>{for(let i=0;i<seconds*60&&!done();i++)O.step(session);assert.ok(done(),'never happened');};
 const foe=squad('redgate');place(foe,x,y);
 return {session,s,squad,order,run,runUntil,foe};
}
function place(q,x,y,face=q.face){
 Object.assign(q,{node:'field',x,y,z:0,face});
 q.units.forEach((u,i)=>{u.x=x+(i%5-2)*7;u.y=y+(Math.floor(i/5)-1)*7;u.z=0;u.angle=face;});
}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const wipe=q=>{for(const u of q.units)u.hp=0;};

test('attack-move fights what it meets on the way, then carries on to its point',()=>{
 const b=battle(220,300),pike=b.squad('pike');
 place(pike,100,300);
 b.order('attackmove','pike',{x:340,y:300});
 assert.equal(pike.orders[0].type,'ATTACK_MOVE');
 b.runUntil(()=>B.condition(b.s,pike)==='fighting');
 assert.match(B.label(b.s,pike),/Attack-move/);
 wipe(b.foe);
 b.runUntil(()=>pike.orders[0].status==='done');
 assert.ok(Math.hypot(pike.x-340,pike.y-300)<4);
});
test('a plain move walks past an enemy that is off its path',()=>{
 const b=battle(220,360),pike=b.squad('pike');
 place(pike,100,300);
 b.order('move','pike',{x:340,y:300});
 b.runUntil(()=>pike.orders[0].status==='done');
});
test('guard stays by the squad it protects and does not chase far',()=>{
 const b=battle(340,560),pike=b.squad('pike'),bow=b.squad('bow');
 place(bow,150,200);place(pike,150,420);
 b.order('guard','pike',{friend:'bow'});
 b.run(8);
 assert.ok(gap(pike,bow)<=CONFIG.orders.guardStay+1,'moved up to '+gap(pike,bow).toFixed());
 assert.match(B.label(b.s,pike),/Guarding Yew Bows/);
 place(b.foe,150,200+CONFIG.orders.guardChase+60);
 b.run(3);
 assert.ok(gap(pike,bow)<=CONFIG.orders.guardStay+1,'an enemy beyond reach is left alone');
 place(b.foe,150,260);
 b.runUntil(()=>B.condition(b.s,pike)==='fighting');
 wipe(bow);b.run(.1);
 assert.deepEqual(pike.orders,[],'nothing left to guard');
});
test('retreat makes for the staging edge, covering the squad from rear blows for a moment',()=>{
 const b=battle(),pike=b.squad('pike');
 place(pike,120,300);
 b.order('retreat','pike');
 assert.equal(pike.orders[0].type,'RETREAT');
 assert.ok(pike.coveredUntil>b.s.time+2);
 b.runUntil(()=>pike.orders[0].status==='done');
 assert.ok(pike.x<=M.deploy.maxX&&pike.x>=M.deploy.maxX-CONFIG.orders.retreatDepth-CONFIG.orders.arrive,'at '+pike.x);
});
test('a holding squad turns to a threat near its front but does not step out of its ranks',()=>{
 const b=battle(),pike=b.squad('pike');
 place(pike,200,300,0);
 b.order('hold','pike');
 place(b.foe,200+30*Math.cos(1.1),300+30*Math.sin(1.1),Math.PI);   // a little past the 60 degree edge
 for(const u of b.foe.units)u.cd=99;
 b.run(1.5);
 assert.ok(pike.face>.8,'turned toward it');
 assert.deepEqual([pike.x,pike.y],[200,300]);
 const behind=battle(),guard=behind.squad('pike');
 place(guard,200,300,0);
 behind.order('hold','pike');
 place(behind.foe,150,300,0);
 behind.run(1);
 assert.equal(guard.face,0,'a threat far outside the arc does not turn it');
});
test('a group marches at the pace of its slowest squad',()=>{
 const b=battle(),pike=b.squad('pike'),horse=b.squad('reserve');
 place(pike,60,200);place(horse,60,400);
 const pace=Math.min(B.pace(pike),B.pace(horse));
 b.order('move','pike',{x:340,y:200,pace});b.order('move','reserve',{x:340,y:400,pace});
 b.run(2);
 assert.ok(Math.abs(horse.x-pike.x)<1,'they keep abreast');
});
test('a waypoint can be dragged or removed, and the orders behind it close up',()=>{
 const b=battle(),pike=b.squad('pike');
 b.order('move','pike',{x:280,y:300});
 b.order('queue','pike',{x:280,y:420});
 b.order('wait','pike');
 assert.equal(b.order('edit','pike',{index:1,x:100,y:500}),true);
 assert.deepEqual([pike.orders[1].params.x,pike.orders[1].params.y],[100,500]);
 assert.equal(b.order('edit','pike',{index:2,x:100,y:500}),false,'a wait has no place to move');
 assert.equal(b.order('remove','pike',{index:0}),true);
 assert.deepEqual(pike.orders.map(o=>[o.type,o.status]),[['MOVE','active'],['WAIT','pending']]);
 assert.equal(b.order('remove','pike',{index:5}),false);
});
test('an accepted order is acknowledged in the log',()=>{
 const b=battle();
 b.order('move','pike',{x:280,y:300});
 assert.equal(b.s.log[0].msg,'Ash Pikes: order received');
});
