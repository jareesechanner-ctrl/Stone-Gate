const {test}=require('node:test');
const assert=require('node:assert/strict');
const M=require('./map-data.js');
const {checkpoints,load}=require('./replay-reference.cjs');

test('every route, spawn and named order points at a node that exists',()=>{
 const known=key=>assert.ok(M.nodes[key],'unknown node '+key);
 for(const [a,b] of M.edges){known(a);known(b);}
 for(const spawn of M.squads)known(spawn[7]);
 for(const key of Object.values(M.orderNodes))known(key);
 for(const keys of Object.values(M.clickNodes))keys.forEach(known);
 for(const side of Object.values(M.flee))known(side.key);
 known(M.innerGateNode);
 M.gatePassage.nodes.forEach(known);M.wallWalk.nodes.forEach(known);
});
test('the map definition cannot be changed by a battle',()=>{
 assert.ok(Object.isFrozen(M.gates)&&Object.isFrozen(M.nodes.field)&&Object.isFrozen(M.engines.ram));
});
for(const battle of load()){
 test('reference battle "'+battle.name+'" plays out as recorded',()=>{
  assert.ok(battle.record.ticks>1000&&battle.checkpoints.length>3,'reference is too short to mean anything');
  assert.deepEqual(checkpoints(battle.record),battle.checkpoints);
 });
}
