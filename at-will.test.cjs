const assert=require('node:assert/strict');const {test}=require('node:test');
global.StoneCraft=require('./craft.js');require('./battle.js');
const B=global.StoneBattle,O=require('./orders.js');
function drill(id='ward'){
 const session=O.create(),s=session.state, mine=s.squads.find(q=>q.id===id), foe=s.squads.find(q=>q.id==='redgate');
 s.nextAI=Infinity;
 for(const q of s.squads)if(q!==mine&&q!==foe)q.units.forEach(u=>u.hp=0);
 const put=(q,x,y,node='field',z=0)=>{Object.assign(q,{x,y,node,z});q.units.forEach((u,i)=>Object.assign(u,{x:x+(i%5-2)*4,y:y+(Math.floor(i/5)-1)*6,z,hp:180,cd:.4}));};
 put(mine,200,310);put(foe,258,310);
 const issue=(type,extra={})=>O.issue(session,{type,squad:mine.id,...extra});
 const run=n=>{for(let i=0;i<n*60;i++)O.step(session);};
 issue('start');
 return {s,mine,foe,put,issue,run};
}
test('initiative is opt-in, waits for a stable local threat and does not turn into a chase',()=>{
 const d=drill();d.run(2);assert.equal(d.mine.x,200);
 assert.equal(d.issue('atwill',{on:true}),true);d.run(.8);assert.equal(d.mine.x,200);
 d.run(2.3);assert.ok(d.mine.x>215&&d.mine.x<=240);assert.equal(d.mine.will.target,'redgate');
 d.put(d.foe,362,310);d.run(2);assert.ok(Math.abs(d.mine.x-200)<3);assert.equal(d.mine.will.target,null);
});
test('a direct move takes priority, establishes a new post and Hold explicitly suspends At Will',()=>{
 const d=drill();d.issue('atwill',{on:true});d.run(2);
 d.issue('move',{x:150,y:420});d.run(3);
 assert.ok(Math.hypot(d.mine.x-150,d.mine.y-420)<4);
 assert.ok(Math.hypot(d.mine.will.post.x-d.mine.x,d.mine.will.post.y-d.mine.y)<3);
 d.issue('hold');assert.equal(d.mine.will.quiet,true);
 assert.equal(d.mine.will.acting,false);d.issue('atwill',{on:true});
 assert.equal(d.mine.will.quiet,false);
 d.issue('atwill',{on:false});assert.equal(d.mine.will,undefined);
});
test('archers can automatically acquire threats without marching, and unreleased reserves stay parked',()=>{
 const d=drill('bow');const ammo=d.mine.ammo;
 d.issue('atwill',{on:true});d.run(3);
 assert.equal(d.mine.x,200);assert.equal(d.mine.y,310);assert.equal(d.mine.will.target,'redgate');assert.ok(d.mine.ammo<ammo);
 const r=drill('reserve');r.mine.layerTag='reserve';r.issue('atwill',{on:true});r.run(4);
 assert.equal(r.mine.will.activity,'Reserve held');assert.equal(r.mine.x,200);
});
test('closed gate and active crew orders block initiative; permitted toggles replay identically',()=>{
 const d=drill();d.put(d.mine,375,367,'lg');d.put(d.foe,449,367,'gw');
 d.issue('atwill',{on:true});d.run(3);assert.equal(d.mine.will.target,null);
 const l=O.create(),s=l.state;
 O.issue(l,{type:'start'});
 O.issue(l,{type:'atwill',squad:'ward',on:true});
 O.issue(l,{type:'command',squad:'ward',target:'ram'});
 for(let i=0;i<240;i++)O.step(l);
 const ward=s.squads.find(v=>v.id==='ward');
 assert.equal(ward.orders[0].type,'CREW');
 assert.equal(ward.will.activity,'Following your order');
 assert.equal(O.hash(O.replay(O.record(l)).state),O.hash(s));
});