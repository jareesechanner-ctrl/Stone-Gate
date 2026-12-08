const {test}=require('node:test');
const assert=require('node:assert/strict');
const {shape,spread}=require('./blocks.js');
const soldier=(x,y,angle=0,hp=18)=>({x,y,angle,hp});

test('a squad shape covers the living soldiers only',()=>{
 const s=shape({units:[soldier(10,20),soldier(30,60),soldier(900,900,0,0)]});
 assert.deepEqual([s.minX,s.maxX,s.minY,s.maxY],[10,30,20,60]);
 assert.equal(s.x,20);
});
test('facing is the shared direction, also across the -180/180 seam',()=>{
 const s=shape({units:[soldier(0,0,Math.PI-.1),soldier(0,8,-Math.PI+.1)]});
 assert.ok(Math.abs(Math.abs(s.facing)-Math.PI)<1e-9,'facing '+s.facing);
});
test('standards that would overlap are moved apart',()=>{
 const out=spread([{x:100,y:50},{x:105,y:60},{x:400,y:50}],34,34);
 assert.equal(out[0].x,100);
 assert.ok(Math.abs(out[1].x-out[0].x)>=34);
 assert.equal(out[2].x,400);
});
test('a wiped out squad has no shape',()=>{
 assert.equal(shape({units:[soldier(0,0,0,0)]}),null);
});
