const {test}=require('node:test'),a=require('node:assert/strict');
const S=require('./siege-art.js'),M=require('./map-data.js'),C=require('./config.js'),Craft=require('./craft.js');
test('gate art uses normalized live HP and never paints a breach while the gate has health',()=>{
 for(const max of Object.values(M.gates)){
  a.equal(S.gateStage(max,max),'intact');a.equal(S.gateStage(max-1,max),'scarred');
  a.equal(S.gateStage(Math.floor(max*.3),max),'splintered');
  a.equal(S.gateStage(1,max),'splintered');a.equal(S.gateStage(0,max),'open');
 }
});
test('the ram follows the real strike timer, freezes motion for reduced motion, and does not mutate craft',()=>{
 const c=Craft.newCraft().find(c=>c.id==='ram'),period=C.craft.ramEvery;
 Object.assign(c,{status:'ramming',progress:1,worked:.9*period});Object.freeze(c);
 a.ok(S.craftView(c,period).strike>0);a.equal(S.craftView({...c,worked:.5*period},period).strike,0);
 a.equal(S.craftView(c,period,true).strike,S.craftView({...c,worked:.5*period},period,true).strike);
 a.equal(S.craftView({...c,status:'spent'},period).strike,0);
});
test('no tower or ladder route is shown as ready until the live craft is ready',()=>{
 for(const id of ['tower','ladder']){
  const c=Craft.newCraft().find(c=>c.id===id);
  a.equal(S.craftView({...c,status:'moving',progress:.5},1).bridge,0);
  a.deepEqual([S.craftView({...c,status:'deploying',progress:.45},1).bridge,S.craftView({...c,status:'deploying',progress:.45},1).ready],[.45,false]);
  a.equal(S.craftView({...c,status:'ready',progress:1},1).bridge,1);
  a.equal(S.craftView({...c,status:id==='tower'?'destroyed':'repelled',progress:1},1).bridge,0);
 }
});
