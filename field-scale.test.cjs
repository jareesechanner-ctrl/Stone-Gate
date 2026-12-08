const {test}=require('node:test'),a=require('node:assert/strict');
global.StoneCraft=require('./craft.js');require('./battle.js');
const M=require('./map-data.js'),B=global.StoneBattle,View=require('./camera.js');
test('the wide field is playable, not just off-map art',()=>{
 const s=B.fresh(),q=s.squads.find(v=>v.id==='pike');
 a.equal(B.groundOrder(s,q,-278,174),true);a.equal(q.x,-278);
 B.scanCover(s);a.equal(global.StoneConcealment.has(s,'blue','highwood'),true);
 s.mode='battle';s.nextAI=Infinity;
 a.equal(B.groundOrder(s,q,-108,299),true);
 for(let i=0;i<650;i++)B.step(s,1/60);
 a.ok(Math.hypot(q.x+108,q.y-299)<6);
 a.equal(B.groundOrder(s,q,-600,299),true);a.equal(q.orders[0].params.x,M.fieldMove.x[0]);
});
test('the camera includes the new terrain at overview and keeps the western edge in reach when zoomed',()=>{
 const b=M.bounds,w=b.x1-b.x0,h=b.y1-b.y0;
 const camera=View.create(w,h,{x:b.x0,y:b.y0,max:M.scaleArt.detailZoom});
 camera.overview();
 a.equal(camera.x,-400);
 a.deepEqual(camera.toWorld(0,0),{x:-400,y:0});
 camera.zoomAt(40);camera.pan(-5000,-5000);
 a.equal(camera.x,-400);a.equal(camera.z,4.4);
 camera.pan(5000,5000);a.ok(Math.abs(camera.x+w/camera.z-b.x1)<1e-7);
 camera.overview();a.equal(camera.x,-400);
});
