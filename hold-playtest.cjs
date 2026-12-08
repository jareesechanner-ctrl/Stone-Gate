const assert=require('node:assert/strict');
global.StoneCraft=require('./craft.js');require('./battle.js');
const B=global.StoneBattle,O=require('./orders.js');
const mode=process.argv[2]||'hold',session=O.create({scenario:'defense'}),s=session.state;
const q=id=>s.squads.find(q=>q.id===id);
const site=(report,id)=>report.sites.find(v=>v.id===id);
const issue=(action,id)=>O.issue(session,{type:'defense',action,site:id});
const move=(squad,x,y)=>O.issue(session,{type:'move',squad,x,y});
const action=(type,squad,details={})=>O.issue(session,{type,squad,...details});
let sawClash=false,decision=null,reachedAt=null,breach=null,peak=0,minCohesion=100;
action('start');
if(mode==='abandon'){
 for(const red of s.squads.filter(q=>q.team==='red'))move(red.id,690,148);
}
for(let i=0;i<8300&&s.mode==='battle';i++){
 O.step(session);
 if(s.gates.outer===0&&breach===null)breach=s.time;
 const report=B.defenseView(s);
 const south=site(report,'south');
 peak=Math.max(peak,south.pressure);if(south.holder)minCohesion=Math.min(minCohesion,south.cohesion*100);
 if(B.clash(s,q('redsouth')))sawClash=true;
 if(!decision&&mode!=='abandon'&&peak>.45&&south.holder&&s.time>18){
  const next=mode==='withdraw'?'fallback':'reinforce';
  if(issue(next,'south'))decision={at:s.time,kind:next,id:next==='fallback'?south.holder:'chief'};
 }
 if(decision&&!reachedAt&&q(decision.id).defenseAssignment?.reached)reachedAt=s.time;
 if(mode==='hold'){
  const c=s.craft.find(v=>v.id==='tower');
  if(c?.status==='moving'&&q('rednorth').actionUntil<=s.time&&q('rednorth').ammo>10)action('ability','rednorth');
 }
 if(i%1200===1199)console.log(s.time.toFixed(0),s.attackAI?.phase,report.phase,'S',south.state,Math.round(south.pressure*100),Math.round(south.cohesion*100), 'Gate',s.gates,s.gatehouse.toFixed(2),s.keep.toFixed(2));
}
const summary={mode,won:s.won,failed:s.failed,outcome:s.outcome,second:s.time,decision,reachedAt,sawClash,breach,peak,minCohesion};
console.log(summary);
console.log(s.log.slice(0,12));
assert.equal(O.hash(O.replay(O.record(session)).state),O.hash(s));
if(mode==='abandon')assert.ok(s.failed,'leaving the keep undefended can lose the battle');
else {assert.ok(decision,'a defender has a live opportunity to make the decision');assert.ok(reachedAt&&reachedAt>decision.at,'order changes physical positioning only after arrival');}
if(mode==='withdraw')assert.ok(s.won,'falling back before contact can preserve the garrison until relief');
if(mode==='hold')assert.ok(s.won,'stationed South Watch with prepared support can hold until relief');
