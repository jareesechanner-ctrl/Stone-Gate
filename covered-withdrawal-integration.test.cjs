const {test}=require('node:test'),a=require('node:assert/strict');
global.StoneCraft=require('./craft.js');require('./battle.js');
const B=global.StoneBattle,O=require('./orders.js'),X=require('./map-data.js').castleX;
const fixture=(scenario='defense')=>{
 const r=O.create({scenario}),s=r.state,q=id=>s.squads.find(v=>v.id===id);
 O.issue(r,{type:'start'});
 const tick=n=>{for(let i=0;i<n;i++)O.step(r);};
 const site=()=>B.withdrawalOptions(s,'south');
 const order=(rally=site().rally)=>O.issue(r,{type:'coverwithdrawal',lead:'redsouth',cover:'redbow',rally});
 return {r,s,q,tick,site,order};
};
test('the Court Bows hold until South Watch physically reaches its chosen rally',()=>{
 const d=fixture(),redsouth=d.q('redsouth'),bow=d.q('redbow'),start=[bow.x,bow.y];
 a.equal(d.order(),true);d.tick(165);
 a.equal(bow.orders[0].type,'HOLD');a.deepEqual([bow.x,bow.y],start);
 a.equal(B.withdrawalView(d.s)[0].phase,'lead-withdrawing');
 while(B.withdrawalView(d.s)[0].phase==='lead-withdrawing'&&d.s.time<8)d.tick(1);
 const w=B.withdrawalView(d.s)[0];
 a.equal(w.phase,'cover-withdrawing');a.equal(redsouth.node,w.rally.key);
 a.ok(Math.hypot(redsouth.x-w.rally.x,redsouth.y-w.rally.y)<=18);
 a.equal(bow.orders[0].type,'RETREAT');
 d.tick(360);a.equal(B.withdrawalView(d.s)[0].phase,'complete');
 a.equal(O.hash(O.replay(O.record(d.r)).state),O.hash(d.s));
});
test('an illegal rally leaves both squads unchanged; a manual order cancels the pair',()=>{
 const d=fixture(),bow=d.q('redbow');
 a.equal(d.order({x:380,y:500}),false);
 a.deepEqual(B.withdrawalView(d.s),[]);
 a.equal(d.order({x:X(530),y:489}),true);
 d.tick(30);
 a.equal(O.issue(d.r,{type:'move',squad:'redbow',x:X(685),y:416}),true);
 d.tick(300);a.equal(B.withdrawalView(d.s)[0].phase,'canceled');
 a.equal(bow.orders[0].type,'MOVE');a.equal(bow.orders[0].params.x,X(685));
});
test('the rival defender can issue the same covered retreat under visible pressure',()=>{
 const d=fixture('assault');d.s.nextAI=Infinity;
 const red=d.q('redsouth'),bow=d.q('redbow');red.integrity=.27;
 Object.assign(bow,{x:580,y:369,node:'yard'});bow.units.forEach(u=>{u.x=580;u.y=369;});
 for(const id of ['ward','vane','pike']){
  const q=d.q(id);Object.assign(q,{x:442,y:515,z:1,node:'swall'});
  q.units.forEach(u=>{u.x=442;u.y=515;u.z=1;u.cd=25;});
 }
 d.tick(1);
 Object.assign(d.s.defense.sites.south,{warnedAt:d.s.time,stress:3,pressure:.70});
 d.s.defense.nextThink=0;d.tick(1);
 a.ok(B.withdrawalView(d.s).some(w=>w.site==='south'&&w.lead==='redsouth'&&w.cover==='redbow'));
 a.equal(bow.orders[0].type,'HOLD');a.equal(red.orders[0].type,'RETREAT');
});