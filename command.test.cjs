// M1 command rules: orders stay trustworthy, and the squad says what it is doing and why it cannot.
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.StoneCraft=require('./craft.js');
require('./battle.js');
const B=global.StoneBattle,O=require('./orders.js');

/** A started battle with only the named red squads left standing. */
function battle(...reds){
 const session=O.create(),s=session.state;
 O.issue(session,{type:'start'});
 for(const q of s.squads)if(q.team==='red'&&!reds.includes(q.id))for(const u of q.units)u.hp=0;
 const squad=id=>s.squads.find(q=>q.id===id);
 const order=(type,id,detail)=>O.issue(session,{type,squad:id,...detail});
 const run=seconds=>{for(let i=0;i<seconds*60;i++)O.step(session);};
 const runUntil=(done,seconds=30)=>{for(let i=0;i<seconds*60&&!done();i++)O.step(session);assert.ok(done(),'never happened');};
 return {session,s,squad,order,run,runUntil};
}
/** Docks the siege tower and stands a squad at its foot, so a test starts at the crossing. */
function atTower(b,id){
 const tower=b.s.craft.find(c=>c.id==='tower'),q=b.squad(id);
 Object.assign(tower,{status:'ready',progress:1,x:tower.siteX,y:tower.siteY});
 const [x,y]=B.N.ls;Object.assign(q,{node:'ls',x,y});
 q.units.forEach(u=>{u.x=x;u.y=y;});
 return tower;
}
const wreck=tower=>Object.assign(tower,{hp:0,status:'destroyed'});
const living=q=>q.units.filter(u=>u.hp>0);

test('order survives formation change: the target stays locked and the squad reforms in motion',()=>{
 const b=battle('redgate'),pike=b.squad('pike');
 b.s.gates.outer=0;
 b.order('command','pike',{target:'redgate'});
 b.run(2);
 const x=pike.x;
 assert.match(B.label(b.s,pike),/^Moving · Attack Gate Ward/);
 b.order('formation','pike',{name:'column'});
 b.run(.1);
 assert.equal(pike.orders[0].params.target,'redgate');
 assert.match(B.label(b.s,pike),/^Reforming · Attack Gate Ward/);
 assert.ok(pike.x>x,'still advancing while it reforms');
 b.runUntil(()=>/^Fighting/.test(B.label(b.s,pike)));
});
test('an unreachable target stays locked and names what is closed, then the march resumes',()=>{
 const b=battle('redgate'),pike=b.squad('pike');
 // A friendly has previously revealed the courtyard via the wall stairs.
 const scout=b.squad('vane').units[0],old=scout.x;scout.x=500;B.scanCover(b.s);scout.x=old;B.scanCover(b.s);
 b.order('command','pike',{target:'redgate'});
 b.run(1);
 assert.equal(B.label(b.s,pike),'Cannot reach Gate Ward · outer gate closed');
 assert.equal(pike.orders[0].params.target,'redgate');
 b.s.gates.outer=0;
 b.run(1);
 assert.match(B.label(b.s,pike),/Attack Gate Ward/);
 assert.doesNotMatch(B.label(b.s,pike),/Cannot reach/);
});
test('an order against a wiped out squad ends',()=>{
 const b=battle('redgate'),pike=b.squad('pike');
 b.s.gates.outer=0;
 b.order('command','pike',{target:'redgate'});
 b.run(1);
 for(const u of b.squad('redgate').units)u.hp=0;
 b.run(.1);
 assert.deepEqual(pike.orders,[]);
 assert.doesNotMatch(B.label(b.s,pike),/Gate Ward|Attack/);
 b.run(2);
 assert.equal(B.label(b.s,pike),'Holding');
});
test('route closes mid-crossing: those across stay across, the rest fall back',()=>{
 const b=battle('redbow'),vane=b.squad('vane'),before=living(vane).length;
 const tower=atTower(b,'vane');
 b.order('command','vane',{target:'tower'});
 b.runUntil(()=>vane.travel&&living(vane).filter(u=>u.z===1).length>=5);
 wreck(tower);
 b.run(.1);
 const parts=b.s.squads.filter(q=>q.id===vane.id||q.parent===vane.id);
 assert.equal(parts.length,2,'the squad splits');
 const up=parts.find(q=>q.z===1),down=parts.find(q=>q.z===0);
 assert.equal(living(up).length+living(down).length,before,'nobody is lost or invented');
 assert.ok(living(up).every(u=>u.z===1)&&living(down).every(u=>u.z===0));
 assert.equal(up.n+down.n,18);
 b.run(3);
 assert.equal(B.label(b.s,down),'Cannot reach the wall · siege tower destroyed');
 assert.doesNotMatch(B.label(b.s,up),/Cannot reach/);
 assert.equal(O.issue(b.session,{type:'formation',squad:b.s.squads.at(-1).id,name:'guard'}),true,'the new part takes orders');
});
test('a route that closes behind a squad does not block it',()=>{
 const b=battle('redbow'),vane=b.squad('vane');
 const tower=atTower(b,'vane');
 b.order('command','vane',{target:'tower'});
 b.runUntil(()=>!vane.travel&&vane.z===1);
 wreck(tower);
 b.run(1);
 assert.doesNotMatch(B.label(b.s,vane),/Cannot reach/);
});
test('queued waypoints are walked in turn',()=>{
 const b=battle('redbow'),pike=b.squad('pike');
 b.order('move','pike',{x:280,y:300});
 b.order('queue','pike',{x:280,y:420});
 assert.equal(pike.orders.length,2);
 b.runUntil(()=>pike.orders.length===1);
 assert.ok(Math.abs(pike.x-280)<4&&Math.abs(pike.y-300)<4,'first point reached before the second begins');
 b.runUntil(()=>Math.abs(pike.y-420)<4);
});
test('hold stops the march and forgets the queue; a new order also forgets it',()=>{
 const b=battle('redbow'),pike=b.squad('pike');
 b.order('move','pike',{x:340,y:560});
 b.order('queue','pike',{x:100,y:100});
 b.run(1);
 assert.equal(b.order('hold','pike'),true);
 const {x,y}=pike;
 b.run(2);
 assert.deepEqual([pike.x,pike.y,pike.orders.map(o=>o.type)],[x,y,['HOLD']]);
 b.order('queue','pike',{x:100,y:100});
 b.order('move','pike',{x:300,y:214});
 assert.equal(pike.orders.length,1);
});
test('the course of an order ends on its target',()=>{
 const b=battle('redgate'),pike=b.squad('pike'),enemy=b.squad('redgate');
 // A friendly has previously revealed the courtyard via the wall stairs.
 const scout=b.squad('vane').units[0],old=scout.x;scout.x=500;B.scanCover(b.s);scout.x=old;B.scanCover(b.s);
 b.order('command','pike',{target:'redgate'});
 b.run(.5);
 let course=B.course(b.s,pike);
 assert.deepEqual([course.target.id,course.blocked],['redgate',true]);
 assert.deepEqual(course.points.at(-1),[enemy.x,enemy.y]);
 b.s.gates.outer=0;b.run(.5);
 course=B.course(b.s,pike);
 assert.equal(course.blocked,false);
 assert.ok(course.points.length>2,'follows the route through the gate');
 assert.equal(B.course(b.s,b.squad('bow')),null,'no order, no course');
});
test('a route that closes under an attack order keeps the target and says why',()=>{
 const b=battle('redsouth'),vane=b.squad('vane');
 const tower=atTower(b,'vane');
 b.order('command','vane',{target:'redsouth'});
 b.runUntil(()=>vane.travel);
 b.run(.1);
 wreck(tower);
 b.run(2);
 const down=b.s.squads.filter(q=>(q.id==='vane'||q.parent==='vane')&&q.z===0)[0];
 assert.equal(down.orders[0].params.target,'redsouth');
 assert.equal(B.label(b.s,down),'Cannot reach South Watch · siege tower destroyed');
});
test('a target that pulls out of reach reads as losing contact',()=>{
 const b=battle('redgate'),pike=b.squad('pike'),enemy=b.squad('redgate');
 b.s.gates.outer=0;
 b.order('command','pike',{target:'redgate'});
 b.runUntil(()=>B.condition(b.s,pike)==='fighting');
 const [x,y]=B.N.courtS;
 Object.assign(enemy,{node:'courtS',x,y,orders:[]});
 enemy.units.forEach(u=>{u.x=x;u.y=y;});
 b.s.nextAI=Infinity;   // keep the defender from marching straight back
 b.run(2);
 assert.match(B.label(b.s,pike),/^Losing contact · Attack Gate Ward/);
});
