const {test}=require('node:test'),a=require('node:assert/strict');
global.StoneCraft=require('./craft.js');require('./battle.js');
const M=require('./map-data.js'),B=global.StoneBattle,T=require('./town.js'),X=M.castleX;
test('the fortress and keep are physically deeper but the western approach and outer gate stay put',()=>{
 for(const x of [-400,-180,0,328,391,414,453])a.equal(X(x),x);
 const before=M.design,outer=M.gateArt.outer.x;
 a.ok(M.gateArt.inner.x-outer>1.29*(before.gateArt.inner.x-outer));
 a.ok(M.nodes.keep[0]-M.nodes.inner[0]>1.3*(before.nodes.keep[0]-before.nodes.inner[0]));
 a.equal(M.deploy.x[0],before.deploy.x[0]);a.equal(M.bounds.y1,before.bounds.y1);
 a.equal(M.gates.outer,before.gates.outer);a.equal(M.gates.inner,before.gates.inner);
});
test('the second wall, approaches and keep position remain in sync after the footprint change',()=>{
 const s=B.fresh(),q=s.squads.find(x=>x.id==='ward');s.squads=[q];s.nextAI=Infinity;s.mode='battle';
 Object.assign(q,{x:X(770),y:336,node:'ig'});
 a.deepEqual(B.route(s,'ig','keep',q),[]);
 s.gates.outer=s.gates.inner=0;s.gatehouse=1;
 a.ok(B.route(s,'ig','keep',q).some(r=>r.kind==='inner'));
 a.ok(B.groundOrder(s,q,X(931),336));
 for(let i=0;i<600&&s.mode==='battle';i++)B.step(s,1/60);
 a.ok(Math.abs(q.x-X(931))<6);
 a.equal(T.contains({x:X(621),y:450})?.kind,'tile');
});
