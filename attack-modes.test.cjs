const test=require('node:test');
const assert=require('node:assert/strict');
const A=require('./attack-modes');
const F=require('./formations');
const by=(role,id)=>A.get(role,id);
test('every playable role has three unique coherent attack profiles',()=>{
 const expected={
  archers:['long-shot','close-volley','skirmish'],swords:['press','shield-push','break-ranks'],
  spears:['pike-thrust','shield-advance','brace'],cavalry:['line-charge','wedge-charge','harass']
 };
 for(const [role,ids] of Object.entries(expected)){
  const profiles=A.forRole(role);
  assert.deepEqual(profiles.map(p=>p.id),ids);
  for(const p of profiles){
   assert.ok(p.name&&p.description);
   assert.ok(p.formation===null||F.eligible({role},p.formation));
   for(const metric of ['stand','reach','damage','cooldown','pace','shock','protection'])assert.ok(Number.isFinite(p[metric])&&p[metric]>0);
  }
 }
 assert.deepEqual(A.forRole('unknown'),[]);
 assert.deepEqual(A.forRole('toString'),[]);
});
test('selection does not alter formation or movement; profiles affect only direct attacks',()=>{
 const march={type:'MOVE'},q={role:'spears',formation:'line',orders:[march]};
 assert.equal(A.active(q,{type:'ATTACK'}),null);
 assert.equal(A.select(q,'brace'),true);
 assert.equal(q.formation,'line');
 assert.strictEqual(q.orders[0],march);
 assert.equal(A.active(q,march),null);
 assert.equal(A.active(q,{type:'ATTACK_MOVE'}),null);
 assert.equal(A.active(q,{type:'ATTACK'}).hold,true);
 assert.equal(A.select(q,'long-shot'),false);
 assert.equal(A.get(q).id,'brace');
});
test('stances trade protection, distance, output, and mobility instead of acting as upgrades',()=>{
 const long=by('archers','long-shot'),close=by('archers','close-volley'),kite=by('archers','skirmish');
 assert.ok(long.reach>kite.reach&&kite.reach>close.reach);
 assert.ok(close.damage>long.damage&&close.cooldown<long.cooldown);
 assert.ok(kite.retreat>0&&kite.retreat<kite.stand&&kite.pace>close.pace);
 const shield=by('swords','shield-push'),brk=by('swords','break-ranks');
 assert.ok(shield.protection<1&&brk.protection>1&&brk.shock>shield.shock&&shield.damage<brk.damage);
 assert.ok(by('spears','pike-thrust').reach>by('spears','shield-advance').reach);
 assert.ok(by('cavalry','line-charge').charge&&by('cavalry','wedge-charge').charge);
 assert.equal(by('cavalry','harass').charge,undefined);
 assert.ok(by('cavalry','harass').retreat>0);
});
