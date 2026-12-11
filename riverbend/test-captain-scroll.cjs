const fs=require('fs'),assert=require('node:assert/strict'),root={};
for(const [,s] of fs.readFileSync('dist/Break-the-Line-Hold-Riverbend.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)){
 new Function('window','module','require',s)(root,undefined,undefined);
 if(root.StoneOrders)break;
}
const O=root.StoneOrders,cap=root.RiverCaptain,map=root.StoneMap;
const action=(a,action,details)=>O.issue(a,{type:'foundation',action,...details});
function start(scenario,mode){
 const a=O.create({scenario});assert(action(a,'enable'));assert(action(a,'mode',{mode}));assert(O.issue(a,{type:'start'}));return a;
}
for(const scenario of ['assault','defense']){
 const a=start(scenario,'command'),s=a.state;
 let saw=0;
 for(let i=0;i<120&&!cap.pending(s);i++)O.advance(a,.10,2,state=>{if(cap.pending(state)){saw++;return false;}return true;});
 const report=cap.pending(s);
 assert(report&&saw===1);
 assert(Math.abs(s.time-report.deliveredAt)<1e-9,'pause seam catches the exact delivery tick in a multi-tick frame');
 assert.equal(a.owed,0,'no queued catch-up while the scroll is open');
 assert(report.deliveredAt-report.observedAt>=2.4-1e-8);
 const read=cap.read(s,map).incoming;
 assert.equal(read.options.length,4);assert(read.options.every(o=>o.available));
 const selected=read.options.find(o=>o.id==='reinforce');
 assert(!action(a,'captainReply',{reportId:'stale',choice:selected.id}));
 assert(action(a,'captainReply',{reportId:read.id,choice:selected.id,prediction:'wing'}));
 assert(!action(a,'captainReply',{reportId:read.id,choice:selected.id}));
 assert(!cap.pending(s));
 const sent=s.commandPost.captain.orders.at(-1),reinforcement=sent.actions.find(x=>x.type==='GUARD'),
  squad=s.squads.find(q=>q.id===reinforcement.squad);
 const past=squad.orders[0];
 for(let i=0;i<110;i++)O.step(a);
 assert.equal(squad.orders[0],past,'captain does not execute an order before it arrives');
 while(s.time<sent.arrives+.03)O.step(a);
 assert(squad.orders[0].params.reinforce&&squad.orders[0].params.friend===reinforcement.params.friend);
 assert.equal(cap.read(s,map).lastOrder.status,'Orders acknowledged');
 assert(cap.read(s,map).debrief.text.includes('not been confirmed'),'debrief does not invent a reserve response');
 assert.equal(O.hash(s),O.hash(O.replay(O.record(a)).state));
}
const a=start('assault','command'),s=a.state;
while(!cap.pending(s))O.step(a);
assert(action(a,'captainReply',{reportId:cap.pending(s).id,choice:'ride'}));
assert.equal(s.commandPost.mode,'command');
assert.equal(cap.pending(s),null);
for(let i=0;i<200;i++)O.step(a);
assert.equal(s.commandPost.mode,'command','riding does not take control before arrival');
for(let i=0;i<20;i++)O.step(a);
assert.equal(s.commandPost.mode,'direct');assert.equal(s.commandPost.ride.status,'arrived');
assert.equal(O.hash(s),O.hash(O.replay(O.record(a)).state));
const b=start('assault','direct');for(let i=0;i<300;i++)O.step(b);
assert.equal(cap.pending(b.state),null,'direct mode is never interrupted');
console.log('PASS exact delivery pause, four replies, delayed real support, Ride handover, honest debrief and deterministic replay in Hold and Assault');
