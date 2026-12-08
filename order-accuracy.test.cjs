const {test}=require('node:test'),a=require('node:assert/strict');
global.StoneCraft=require('./craft.js');require('./battle.js');const B=global.StoneBattle,O=require('./orders.js'),X=require('./map-data.js').castleX;
function drill(){
 const run=O.create({scenario:'defense'}),s=run.state,q=id=>s.squads.find(v=>v.id===id);
 const order=(type,id,extra={})=>O.issue(run,{type,squad:id,...extra});
 order('start');s.nextAI=Infinity;s.attackAI={thinkAt:Infinity};
 const step=secs=>{for(let i=0;i<60*secs;i++)O.step(run);};
 return {run,s,q,order,step};
}
test('two courtyard clicks in the same graph region produce two actual rally points',()=>{
 const d=drill(),r=d.q('redbow');
 for(const [oldX,y] of [[590,229],[694,251],[759,385]]){
  const x=X(oldX);
  a.equal(d.order('move',r.id,{x,y}),true);
  a.deepEqual([r.orders[0].params.x,r.orders[0].params.y],[x,y]);
  d.step(4);
  a.ok(Math.hypot(r.x-x,r.y-y)<3.5,JSON.stringify([r.x,r.y,x,y]));
 }
});
test('Reinforce closes up where an ordinary Guard may already be in position',()=>{
 const d=drill(),receiver=d.q('redgate'),reserve=d.q('chief');
 Object.assign(receiver,{x:606,y:360,z:0,node:'yard'});Object.assign(reserve,{x:667,y:360,z:0,node:'yard'});
 d.order('guard',reserve.id,{friend:receiver.id});d.step(1);
 a.ok(Math.abs(reserve.x-667)<.1,'ordinary guard stays in its looser radius');
 d.order('guard',reserve.id,{friend:receiver.id,support:true});d.step(1.5);
 a.ok(Math.hypot(reserve.x-receiver.x,reserve.y-receiver.y)<29,'reinforcing squad actually joins the line');
 a.match(B.label(d.s,reserve),/Reinforce Gate Ward/);
});
test('precise clicks do not let the assault walk through a still-closed inner gate',()=>{
 const session=O.create(),s=session.state,r=s.squads.find(q=>q.id==='ward');
 O.issue(session,{type:'start'});s.gates.outer=0;s.nextAI=Infinity;
 Object.assign(r,{x:X(765),y:333,z:0,node:'ig'});
 O.issue(session,{type:'move',squad:r.id,x:X(915),y:360});
 for(let i=0;i<120;i++)O.step(session);
 a.match(B.label(s,r),/inner gate closed/);a.ok(r.x<X(840));
});
