const {test}=require('node:test'),a=require('node:assert/strict');
global.StoneCraft=require('./craft.js');require('./battle.js');
const B=global.StoneBattle,T=require('./town.js'),M=require('./map-data.js'),X=M.castleX;
test('the marked streets connect all four districts and buildings are real obstructions',()=>{
 a.equal(M.town.districts.length,4);
 const from={x:X(588),y:453},to={x:X(680),y:454};
 a.equal(T.clear(from,to),false);
 const path=T.walk(from,to);
 a.ok(path.length>=3,'walks around the smith row');
 let p=from;for(const next of path){a.ok(T.clear(p,next));p=next;}
 a.ok(T.clear({x:X(501),y:366},{x:X(806),y:336}),'the broad road through the market stays clear');
});
test('troops follow the route around solid town roofs and can then occupy a new building',()=>{
 const s=B.fresh();s.mode='battle';s.nextAI=Infinity;s.gates.outer=0;
 const q=s.squads.find(q=>q.id==='ward');s.squads=[q];
 Object.assign(q,{x:X(588),y:453,node:'courtS',z:0});
 q.units.forEach((u,i)=>Object.assign(u,{x:X(582)+i%4*3,y:444+Math.floor(i/4)*4,z:0}));
 a.ok(B.groundOrder(s,q,X(680),454));
 a.ok(B.course(s,q).points.length>=3);
 for(let i=0;i<400;i++){B.step(s,1/60);a.ok(!T.contains(q));a.ok(q.units.every(u=>!T.contains(u)));}
 a.ok(Math.hypot(q.x-X(680),q.y-454)<5);
 for(const id of ['store','guild']){
  a.ok(B.garrison(s,q,id));
  for(let i=0;i<900&&q.garrison!==id;i++)B.step(s,1/60);
  a.equal(q.garrison,id);
 }
});
