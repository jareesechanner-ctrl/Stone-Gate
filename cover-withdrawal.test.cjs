const test=require('node:test');
const assert=require('node:assert/strict');
const W=require('./cover-withdrawal');
function fixture(team='blue'){
 const q=(id,team,x)=>({id,team,x,y:80,z:0,node:'front',face:2,morale:100,n:8,orders:[]});
 const a=q('a',team,40),b=q('b',team,52),c=q('c',team==='blue'?'red':'blue',60);
 const s={mode:'battle',time:0,squads:[a,b,c],craft:[]},log=[],orders=[];
 const api={
  count:q=>q.n,point:(s,q,p)=>p.x<=300?{key:'rally',...p}:null,
  route:(s,q,k)=>!q.blocked,send:(s,q,o)=>{q.orders=[o];orders.push([q.id,o]);return true;},
  say:(s,m)=>{log.push(m);}
 };
 const run=(dt=.1)=>{s.time+=dt;W.update(s,dt,api);};
 const rally={x:92,y:80},start=(opts={})=>W.start(s,{lead:a.id,cover:b.id,rally,team,site:'south',...opts},api);
 const advance=q=>Object.assign(q,{...rally,node:'rally'});
 return {a,b,c,s,log,orders,api,run,start,advance,rally};
}
for(const team of ['blue','red'])test(team+' must reach the matching ground node before ordered covering retreat',()=>{
 const {a,b,s,start,run,orders,advance,rally}=fixture(team);
 assert.equal(start(),true);
 assert.deepEqual(orders.map(([id,o])=>[id,o.type]),[['a','RETREAT'],['b','HOLD']]);
 assert.equal(b.orders[0].params.facing,2);
 assert.equal(W.participating(s,'b').site,'south');
 Object.assign(a,rally);run(10);assert.equal(b.orders[0].type,'HOLD');
 a.node='rally';a.z=1;run(1);assert.equal(b.orders[0].type,'HOLD');
 a.z=0;s.paused=true;run(1);assert.equal(b.orders[0].type,'HOLD');
 s.paused=false;run();assert.equal(b.orders[0].type,'RETREAT');
 assert.equal(W.view(s)[0].phase,'cover-withdrawing');
 advance(b);run();assert.equal(W.view(s)[0].phase,'complete');
 assert.equal(W.participating(s,'a'),null);
});
test('new orders cancel without replacing or clearing either squad',()=>{
 const {a,b,s,start,run,api,advance}=fixture();
 assert.equal(start(),true);advance(a);
 const retreat=a.orders[0],replacement={type:'MOVE',params:{key:'somewhere'}};
 b.orders=[replacement];
 assert.equal(W.cancelFor(s,b.id,api),true);run();
 assert.equal(a.orders[0],retreat);assert.equal(b.orders[0],replacement);
 assert.equal(W.view(s)[0].phase,'canceled');
 assert.equal(W.cancelFor(s,a.id,api),false);
});
test('closed route, mixed team, travel, or invalid point fails before mutating squads',()=>{
 const {a,b,c,s,start,api}=fixture();
 const refuse=opts=>{const before=JSON.stringify(s);assert.equal(start(opts),false);assert.equal(JSON.stringify(s),before);};
 refuse({cover:c.id});refuse({rally:{x:444,y:80}});
 a.travel={kind:'stair'};refuse();a.travel=null;
 b.blocked=true;refuse();b.blocked=false;
 s.craft=[{crew:'a'}];refuse();s.craft=[];
 api.send=(s,q,o)=>{q.orders=[o];return q!==b;};
 refuse();
});
test('leader rout or timeout fails without advancing the cover order',()=>{
 const {a,b,s,start,run}=fixture();assert.equal(start(),true);
 a.rout=true;run();assert.equal(W.view(s)[0].phase,'failed');assert.match(W.view(s)[0].reason,/lead squad routed/);
 assert.equal(b.orders[0].type,'HOLD');
 a.rout=false;assert.equal(start(),true);run(29);
 assert.equal(W.view(s).at(-1).phase,'failed');assert.match(W.view(s).at(-1).reason,/not reached/);
 assert.equal(b.orders[0].type,'HOLD');
});
test('unexpected orders and route loss never get replaced silently',()=>{
 const {a,b,s,start,run,advance,orders}=fixture();assert.equal(start(),true);
 a.orders=[{type:'ATTACK',params:{target:'c'}}];run();
 assert.equal(W.view(s)[0].phase,'canceled');assert.equal(a.orders[0].type,'ATTACK');
 assert.equal(start(),true);
 b.blocked=true;advance(a);run();
 assert.equal(W.view(s).at(-1).phase,'failed');
 assert.equal(b.orders[0].type,'HOLD');
 assert.equal(orders.length,4);
});
