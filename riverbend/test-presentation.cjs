const assert=require('node:assert/strict');
const P=require('./src/riverbend-presentation.js'),Camera=require('./src/camera.js');
const view=Camera.create(1100,720);
view.fit(1300,850,{});view.setMode('battle');
for(let turn=0;turn<4;turn++){
 for(let yaw=0;yaw<8;yaw++){
  const a=yaw*Math.PI/4,dir=P.direction(a,view);
  assert.equal(dir,(12-yaw-turn*2)%8<0?(20-yaw-turn*2)%8:(12-yaw-turn*2)%8,'world heading resolves to original atlas direction for every rotation');
  assert.equal((dir+4)%8,P.direction(a+Math.PI,view));
 }
 view.rotate(1);
}
assert.equal(P.direction(.4,view,4),4,'small angle changes do not flip the sprite back and forth');
assert.equal(P.direction(.62,view,4),3,'a deliberate turn still changes sprite direction');
const troop={x:8,y:10,angle:-3.13,z:0,hp:15,i:2};
const previous={x:8,y:10,px:7,py:8,pa:3.13,z:0,speed:5,pg:1,gait:2};
const middle=P.sample(troop,previous,.5);
assert.equal(middle.x,7.5);assert.equal(middle.y,9);assert(Math.abs(middle.angle-Math.PI)<1e-9);assert.equal(middle.gait,1.5);
assert.equal(P.sample({...troop,z:1},previous,.5).x,8,'no interpolation through a new floor');
assert.equal(P.sample({...troop,x:33},previous,.5).x,33,'no slide across an instant redeployment');
const a={x:12,y:30,z:1,tx:201,ty:110,tz:0};
assert.deepEqual(P.flight(a,0),{x:12,y:30,z:1,h:11});assert.deepEqual(P.flight(a,1),{x:201,y:110,z:0,h:7});
assert(P.flight(a,.5).h>44);
assert(P.flight(a,.13).h<P.flight(a,.2).h&&P.flight(a,.80).h>P.flight(a,.87).h);
console.log('PASS all 32 camera/facing combinations, turn stability, movement sampling and projectile arc endpoints');
