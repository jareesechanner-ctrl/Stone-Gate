const test=require('node:test');
const assert=require('node:assert/strict');
const {scale}=require('./arrow-balance.js');
function shot({scenario='defense',q={},a={},v={},friendly=false}={}){
 return scale({scenario},{team:friendly?'red':'blue'}, {x:305,y:491,z:0,...a},
  {team:'red',z:1,node:'swall',orders:[{type:'HOLD'}],...q},{x:439,y:500,z:1,...v});
}
test('west masonry protects a settled wall squad from exterior arrows in either mode',()=>{
 assert.equal(shot(),.5);assert.equal(shot({scenario:'assault'}),.5);
 assert.equal(shot({q:{formation:'loose'}}),.5,'this is masonry, not a formation buff');
});
test('same-level arrows, inside flank, ground squads and the gate gap retain full damage',()=>{
 assert.equal(shot({a:{z:1}}),1);
 assert.equal(shot({a:{x:555}}),1);
 assert.equal(shot({q:{z:0,node:'courtS'},v:{z:0}}),1);
 assert.equal(shot({q:{node:'mwall'},a:{y:365},v:{y:365}}),1);
 assert.equal(shot({v:{x:466}}),1);
});
test('crossing, moving, retreating and leaving the parapet remove cover',()=>{
 for(const q of [{travel:{kind:'stair'}},{travel:{kind:'tower'}},{moving:true},{node:'ss'},{rout:true},
  {orders:[{type:'RETREAT'}]},{orders:[{type:'CROSS'}]}])assert.equal(shot({q}),1,JSON.stringify(q));
});
