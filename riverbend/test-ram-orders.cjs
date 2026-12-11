const fs=require('fs'),assert=require('node:assert/strict'),root={};
for(const [,s] of fs.readFileSync('dist/Break-the-Line-Hold-Riverbend.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)){
 new Function('window','module','require',s)(root,undefined,undefined);if(root.StoneOrders)break;
}
const O=root.StoneOrders,B=root.StoneBattle,C=root.RiverCaptain;
for(const mode of ['direct','command']){
 const a=O.create({scenario:'assault'}),s=a.state;
 const act=(action,params)=>O.issue(a,{type:'foundation',action,...params});
 assert(act('enable'));assert(act('mode',{mode}));assert(O.issue(a,{type:'start'}));
 const ram=s.craft.find(c=>c.id==='ram'),start=s.gates.outer;
 assert(!O.issue(a,{type:'ramCrew',squad:'bow'}),'archers cannot be assigned as ram crew');
 assert(!O.issue(a,{type:'ramCrew',squad:'reserve'}),'mounted troops cannot crew the ram');
 assert(O.issue(a,{type:'ramCrew',squad:'ward'}));
 if(mode==='command'){
  assert.equal(ram.crew,null,'the captain cannot receive instant orders');
  assert(!O.issue(a,{type:'ramCrew',squad:'vane'}),'one ram order in transit at a time');
  for(let i=0;i<115;i++)O.step(a);
  assert.equal(ram.crew,null);
  while(!s.nativeDispatches[0].delivered)O.step(a);
  assert(s.nativeDispatches[0].accepted);
 }
 assert.equal(ram.crew,'ward');
 assert.equal(s.squads.find(q=>q.id==='ward').orders[0].type,'CREW');
 for(let i=0;i<1500&&s.mode==='battle'&&s.gates.outer>=start;i++){
  O.step(a);
  if(mode==='command'&&C.pending(s))assert(act('captainReply',{reportId:C.pending(s).id,choice:'scout'}));
 }
 assert(ram.x>340&&s.gates.outer<start,'crew really advances and strikes the outer gate');
 assert.equal(O.hash(O.replay(O.record(a)).state),O.hash(s));
 console.log('PASS '+mode+' ram assigned, moved, and struck the gate ('+start+'→'+s.gates.outer+')');
}
const hold=O.create({scenario:'defense'});assert(O.issue(hold,{type:'start'}));
assert(!O.issue(hold,{type:'ramCrew',squad:'chief'}),'the defenders cannot take the attacker ram');
