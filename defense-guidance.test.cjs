const assert=require('node:assert/strict'),{test}=require('node:test');
global.StoneCraft=require('./craft.js');require('./battle.js');
const O=require('./orders.js'),B=global.StoneBattle,C=require('./clash.js');
const fixture=(scenario='defense')=>{
 const run=O.create({scenario}),s=run.state, q=id=>s.squads.find(v=>v.id===id);
 const order=o=>O.issue(run,o),defense=(action,site)=>order({type:'defense',action,site});
 const site=id=>B.defenseView(s).sites.find(v=>v.id===id);
 const step=(n)=>{for(let i=0;i<n;i++)O.step(run);};
 order({type:'start'});
 return {run,s,q,order,defense,site,step};
};
test('a manual march immediately redirects the reserve; no stale assignment blocks redispatch',()=>{
 const d=fixture();assert.equal(d.defense('reinforce','south'),true);
 assert.equal(d.site('south').assignments[0].reached,false);
 assert.equal(d.site('north').reserveEligible.includes('chief'),false);
 d.step(30);
 assert.equal(d.order({type:'move',squad:'chief',x:715,y:400}),true);
 assert.equal(d.q('chief').defenseAssignment,undefined);
 assert.deepEqual(d.site('south').reserveEligible,['chief']);
 assert.equal(d.defense('reinforce','south'),true);
 assert.equal(d.q('chief').orders[0].params.key,'swall');
});
test('sending the reserve does not lock the holder out of a timely withdrawal',()=>{
 const d=fixture(),q=d.q('redsouth');
 assert.equal(d.defense('reinforce','south'),true);
 assert.equal(d.defense('fallback','south'),true);
 assert.equal(q.orders[0].type,'RETREAT');
 assert.equal(d.q('chief').orders[0].type,'MOVE');
 assert.equal(d.defense('fallback','keep'),false);
 assert.equal(O.hash(O.replay(O.record(d.run)).state),O.hash(d.s));
});
test('Hold is idempotent, does not teleport the current holder, and remains manually overridable',()=>{
 const d=fixture(),q=d.q('redgate'),pos=[q.x,q.y];
 assert.equal(d.defense('hold','gate'),true);const original=q.orders[0];
 assert.equal(d.defense('hold','gate'),true);assert.equal(q.orders[0],original);
 assert.deepEqual([q.x,q.y],pos);
 assert.equal(d.defense('fallback','gate'),true);
 assert.equal(q.orders[0].type,'RETREAT');
});
test('landing contact gets a complete first-contact window; split elevation does not age the clash',()=>{
 const a={id:'a',x:1,y:1,team:'blue',z:0,morale:100},b={id:'b',x:5,y:1,team:'red',z:1,morale:100};
 const s={squads:[a,b],time:0};
 for(let i=0;i<170;i++){s.time+=1/60;a.travel={};C.record(s,a,b,9,true);C.update(s,1/60);}
 assert.equal(s.clashEvents.length,0);
 a.z=1;a.travel=null;C.record(s,a,b,9,true);
 assert.equal(C.meter(s,b).phase,'probing');assert.equal(C.meter(s,b).age,0);
});
test('one scout cannot pull the castellan back and forth at every AI check',()=>{
 const d=fixture('assault'),blue=d.q('ward'),chief=d.q('chief');
 for(const q of d.s.squads)if(q.team==='blue'&&q!==blue)q.units.forEach(u=>u.hp=0);
 function scout(y){Object.assign(blue,{x:388,y,node:'field',z:0});blue.units.forEach(u=>{u.x=388;u.y=y;});}
 scout(202);d.step(110);assert.equal(chief.defendChoice.key,'nwall');
 scout(500);d.step(219);assert.equal(chief.defendChoice.key,'nwall','transient south-side scout does not immediately cancel the north post');
 // A real open gate remains allowed to trump that plan.
 d.s.gates.outer=0;scout(367);d.step(110);assert.equal(chief.defendChoice.key,'hold');
});
