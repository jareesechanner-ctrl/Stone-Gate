const fs=require('fs'),assert=require('node:assert/strict'),root={};
const code=[...fs.readFileSync('dist/Break-the-Line-Hold-Riverbend.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]);
for(const s of code){
 new Function('window','module','require',s)(root,undefined,undefined);
 if(root.StoneOrders)break;
}
const O=root.StoneOrders, B=root.StoneBattle, G=root.RiverGeometry,H=root.FieldHeroes;
const sample=root.RiverDrawnRoute.sample;
const curved=sample([{x:120,y:316},{x:153,y:298},{x:172,y:256},{x:212,y:286},{x:235,y:321}]);
assert.equal(curved.length,5,'retain bends in one node');
assert.deepEqual(curved.at(-1),{x:235,y:321});
for(const scenario of ['defense','assault']){
 const game=O.create({scenario}),s=game.state;
 assert.equal(s.squads.flatMap(q=>q.units).filter(u=>H.read(u)).length,6);
 assert(O.issue(game,{type:'foundation',action:'enable'}));
 const q=s.squads.find(q=>q.id===(scenario==='assault'?'ward':'redgate'));
 const route=scenario==='assault'?curved.slice(1):[{x:523,y:423},{x:544,y:443},{x:591,y:433}];
 assert(route.every(p=>!G.obstructed(s,q,p.x,p.y)));
 assert(O.issue(game,{type:'foundation',action:'plan',squadId:q.id,source:'draw',legs:route.map(params=>({kind:'move',params}))}));
 assert.equal(s.plans.items[0].legs.length,route.length);
 assert(O.issue(game,{type:'start'}));
 for(let i=0;i<300;i++)O.step(game);
 assert(s.plans.items[0].index>0,'drawn route reached its first waypoint');
 assert(O.issue(game,{type:'hold',squad:q.id}));
 for(let i=0;i<5;i++)O.step(game);
 assert(s.plans.items[0].status==='cancelled'||s.plans.items[0].status==='done','direct order does not let an active route override it');
 const again=O.replay(O.record(game));
 assert.equal(O.hash(s),O.hash(again.state),'heroes and routes replay deterministically');
 console.log(scenario,q.id,s.plans.items[0].index,s.plans.items[0].status);
}
console.log('PASS native Hold/Assault draw paths, direct orders, six heroes, and replay parity');
