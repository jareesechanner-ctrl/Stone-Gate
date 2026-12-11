'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'river-intent-'));
try {
 execFileSync('python3',[path.join(__dirname,'build-field.py'),root]);
 const load=(name,opts={})=>{
  const w={location:{search:'?map='+name},URLSearchParams,RiverWar:require('../campaign/war/state.js')};
  for(const script of [fs.readFileSync(path.join(__dirname,'maps.js'),'utf8'),fs.readFileSync(path.join(root,'engine.js'),'utf8').split('/* Authored Short Kings rigs')[0],...['succession.js','game.js'].map(n=>fs.readFileSync(path.join(__dirname,n),'utf8'))])new Function('window','module','require',script)(w,undefined,undefined);
  const m=w.CampaignField.make('cautious',undefined,opts);m.mode='running';return {m,A:w.CampaignField,T:w.CampaignTerrain,G:w.RiverGeometry,B:w.StoneBattle};
 };
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const place=(q,x,y,f=0)=>{q.x=x;q.y=y;q.face=q.wanted=f;for(const [i,u] of q.units.entries()){u.x=x+(i%2)*3;u.y=y+(i-2)*3;u.angle=f;}};
 const run=(a,n)=>{for(let i=0;i<n*45&&!a.m.done;i++)a.A.next(a.m,1/45);};
 {
  const a=load('oakenshield'),{m,A,T}=a;
  const q=m.s.squads.find(q=>q.id==='blue-bows'),e=m.s.squads.find(q=>q.id==='red-line');
  for(const k of m.s.squads)if(k!==q&&k!==e)k.units.forEach(u=>u.hp=0);
  m.nextAI=Infinity;
  const p=T.p([635,417]),threat=T.p([688,417]);place(q,p.x,p.y);place(e,threat.x,threat.y,Math.PI);
  assert(A.issue(m,q.id,'skill',{name:'archer-skirmish'}));
  assert(A.issue(m,q.id,'Hold'));
  run(a,3);
  assert.equal(q.orders[0]?.type,'HOLD','explicit Hold must not be replaced by archers’ skirmish fallback');
  assert(distance(q,p)<3,'strict hold must keep the squad at its post');
 }
 {
  const a=load('oakenshield'),{m,A,T,G}=a;
  const q=m.s.squads.find(q=>q.id==='blue-line'),e=m.s.squads.find(q=>q.id==='red-bows');
  for(const k of m.s.squads)if(k!==q&&k!==e)k.units.forEach(u=>u.hp=0);
  m.nextAI=Infinity;
  const p=T.p([281,392]), from=T.p([470,363]),goal=T.p([535,425]);
  place(q,p.x,p.y);place(e,from.x,from.y,Math.PI);
  assert(G.reach(m.s,e,q,true,true),'initial location is exposed');
  assert(A.issue(m,q.id,'Advance',goal));
  const intent=q.fieldIntent;
  let started=false, arrived=false, ammo=e.ammo;
  for(let i=0;i<45*7&&!m.done&&!arrived;i++){
   A.next(m,1/45);
   if(q.fieldTactic){started=true;arrived=q.fieldTactic.arrived;}
  }
  assert(e.ammo<ammo,'test uses live native arrows');
  assert(started,'officer takes cover when actual arrows are fired');
  assert(arrived,'troops occupy rather than merely announce cover');
  assert.equal(q.fieldIntent,intent,'temporary order preserves original destination');
  assert(!G.reach(m.s,from,q,true,true),'solid terrain stops a shot from the opposing position');
  assert(m.s.log.some(r=>r.msg.includes('in cover')),'arrival produces a real battlefield report');
  e.units.forEach(u=>u.hp=0);run(a,5);
  assert(!q.fieldTactic,'after the threat clears the diversion ends');
  assert.equal(q.follow?.goal.x,goal.x,'same battle destination is reissued');
 }
 {
  const a=load('oakenshield'),{m,A,T}=a;
  const horse=m.s.squads.find(q=>q.id==='blue-horse'),pikes=m.s.squads.find(q=>q.id==='red-pikes');
  for(const q of m.s.squads)if(q!==horse&&q!==pikes)q.units.forEach(u=>u.hp=0);
  m.nextAI=Infinity;m.s.time=5;
  const from=T.p([624,423]),at=T.p([678,423]);
  place(horse,from.x,from.y);place(pikes,at.x,at.y,Math.PI);
  assert(A.issue(m,horse.id,'Delegate'));run(a,1.5);
  assert.equal(horse.orders[0]?.type,'RETREAT','delegated horse disengages from the front of settled pikes');
  assert(distance(horse,pikes)>distance(from,at)+10,'horse creates actual separation');
  assert(A.issue(m,horse.id,'Hold'));run(a,1);
  assert.equal(horse.orders[0]?.type,'HOLD','explicit Hold interrupts an autonomous cavalry retreat');
 }
 for(const id of ['millbrook','oakenshield','frostcrag','ashenford']){
  const a=load(id),{m,A,T}=a;
  const friendly=m.s.squads.filter(q=>q.team==='blue');
  const initial=friendly.map(q=>({x:q.x,y:q.y}));
  for(const q of friendly)assert(A.issue(m,q.id,'Delegate'));
  run(a,18);
  assert(friendly.some((q,i)=>distance(q,initial[i])>34),id+': real delegated movement');
  assert(friendly.every(q=>q.units.every(u=>u.hp<=0||T.media(q,u.x,u.y))),id+': surviving figures stay on valid terrain');
  const q=friendly.find(q=>q.units.some(u=>u.hp>0)&&!q.rout&&!m.done);
  if(q){assert(A.issue(m,q.id,'Hold'));run(a,1);assert.equal(q.orders[0].type,'HOLD');}
 }
 for(const id of ['oakenshield','ashenford']){
  const a=load(id,{chapter:'succession'}),{m,A}=a;
  const own=m.s.squads.filter(q=>q.team==='blue');
  for(const q of m.s.squads)if(q.team==='red')q.units.forEach(u=>u.hp=0);
  for(const q of own)assert(A.issue(m,q.id,'Delegate'));
  run(a,95);
  assert.equal(m.done?.outcome,'won',id+' delegated officers finish the actual campaign objective on clear ground');
  if(id==='ashenford')assert(m.done.objectives.dispatchExtracted);
  else assert(m.done.objectives.peakLinkedZones>=2);
 }
 {
  const a=load('ashenford'),{m,A}=a;
  for(const q of m.s.squads.filter(q=>q.team==='blue'))assert(A.issue(m,q.id,'Delegate'));
  let corrected=false;
  for(let i=0;i<155*45&&!m.done;i++){
   A.next(m,1/45);
   corrected ||=m.s.squads.some(q=>q.team==='blue'&&q.follow?.label==='Passing a stalled approach');
  }
  assert(corrected,'native route was stuck and a reachable MOVE took priority over an unproductive chase');
  assert.equal(m.done?.outcome,'won');
  assert.equal(m.done.objectives.stages,2,'both actual Ashenford objectives held against the live rival');
 }
 // War Mode should run the same officer controller with its own roster and saved order.
 {
  const W=require('../campaign/war/state');
  const map='briar', id='war-intent-regression-001';
  const state=W.start(W.change(W.fresh(),'train','line'),id);
  const a=load(map,W.active(state,id,map));
  const {m,A}=a, line=m.s.squads.find(q=>q.id==='blue-line');
  const initial={x:line.x,y:line.y};
  assert.equal(line.warLevel,1);
  assert.equal(line.units.length,W.group(state,'line').ready);
  assert(A.issue(m,line.id,'Delegate'));
  run(a,3);
  assert(distance(initial,line)>4,'War Mode delegation must produce actual squad movement');
  assert(A.issue(m,line.id,'Hold'));
  run(a,1);
  assert.equal(line.orders[0]?.type,'HOLD','an explicit Hold retakes command in War Mode');
 }
 console.log('PASS War Mode trained roster, shared officer delegation and strict Hold');
 console.log('PASS strict Hold after Skirmish Fire, native incoming arrows, physical shelter, arrival report, and resuming Advance');
} finally {fs.rmSync(root,{recursive:true,force:true});}
