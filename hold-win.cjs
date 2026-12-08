const assert=require('node:assert/strict');global.StoneCraft=require('./craft.js');require('./battle.js');const B=global.StoneBattle,O=require('./orders.js');
const sess=O.create({scenario:'defense'}),s=sess.state;
const q=id=>s.squads.find(v=>v.id===id);
const send=(type,squad,p={})=>{const ok=O.issue(sess,{type,squad,...p});if(!ok&&type==='move')console.log('bad',s.time,type,squad,p);return ok;};
const move=(id,x,y)=>send('move',id,{x,y});
const mode=process.argv[2]||'winning';
move('rednorth',440,408);move('redbow',503,407);move('redgate',473,367);move('chief',567,368);
send('formation','redgate',{name:'guard'});
send('start');
let fallback, reinforce,last=0,fwd=false,firstBreach=null,save=0;
for(let i=0;i<8300&&s.mode==='battle';i++){
 O.step(sess);
 const {sites}=B.defenseView(s), t=s.time, south=sites.find(v=>v.id==='south');
 if(mode!=='stand'&&!fallback&&south.pressure>.5&&south.holder&&t>17&&O.issue(sess,{type:'defense',action:'fallback',site:'south'}))fallback=t;
 if(mode!=='stand'&&s.gates.outer<112&&!reinforce&&O.issue(sess,{type:'defense',action:'reinforce',site:'gate'}))reinforce=t;
 if(mode==='winning'){
  for(const ar of [q('rednorth'),q('redbow')])if(t>20&&ar.ammo>12&&ar.actionUntil<t)send('ability',ar.id);
  if(!firstBreach&&s.gates.outer===0)firstBreach=t;
  if(firstBreach&&!fwd&&t-firstBreach>1.4){fwd=true;send('hold','chief');}
  if(s.gatehouse>.55&&!save){save=t;move('redbow',785,336);move('rednorth',755,305);move('redsouth',820,337);move('chief',815,375);}
 }
 if(i%1200===1199||s.mode==='ended')console.log(t.toFixed(1),s.gates,s.gatehouse.toFixed(1),s.keep.toFixed(1),s.squads.filter(q=>q.team==='red').map(q=>[q.id,B.count(q),Math.round(q.morale),q.node]));
}
console.log({mode,won:s.won,failed:s.failed,outcome:s.outcome,t:s.time,fallback,reinforce,save});
console.log(s.log.slice(0,10));
assert.equal(O.hash(O.replay(O.record(sess)).state),O.hash(s));
