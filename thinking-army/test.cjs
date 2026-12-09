const fs=require('node:fs'), {join}=require('node:path'),vm=require('node:vm');
const {performance}=require('node:perf_hooks'), assert=require('node:assert/strict');
const root={}; for(const f of [...require('./engine-list.json').map(f=>'engine/'+f),'lab.js'])
 new Function('window','module','require',fs.readFileSync(join(__dirname,f),'utf8'))(root,undefined,undefined);
const L=root.ThinkingArmy;
function run(seed,policy){
 const m=L.make(seed,policy),t=performance.now();
 assert.equal(m.s.squads.length,10);assert.equal(m.s.squads.reduce((a,q)=>a+q.units.length,0),200);
 assert.equal(new Set(m.s.squads.flatMap(q=>q.units.map(u=>u.id))).size,200);
 while(L.tick(m))assert(m.ticks<=2110);
 assert(m.s.squads.every(q=>Number.isFinite(q.morale)&&q.units.every(u=>Number.isFinite(u.x+u.y+u.hp))));
 return {ticks:m.ticks,outcome:m.outcome,blue:L.tally(m,'blue'),red:L.tally(m,'red'),counts:m.counts,events:m.events,ms:+(performance.now()-t).toFixed(1)};
}
for(const [seed,policy] of [[345011,'reactive'],[345011,'reactive'],[345011,'fixed'],[671890,'reactive']]){
 const r=run(seed,policy);
 const {events,...small}=r;
 if(policy==='reactive')assert(r.counts['pike-intercept']>0&&r.counts['hold-shot']>0&&r.counts.rally>0&&r.counts['reserve']>0);
 console.log(seed,policy,JSON.stringify(small));
 if(seed===345011&&policy==='reactive'){
  if(global.first)assert.deepEqual(events,global.first);
  else {global.first=events;console.log(events.filter(e=>!['hold-shot','shot','fall'].includes(e.key)).slice(0,24).map(e=>e.t+' '+e.text).join('\n'));}
 }
}
{
 const m=L.make(345011,'reactive'), s=m.s, bows=s.squads.find(q=>q.id==='blue-bows'), enemy=s.squads.find(q=>q.id==='red-line');
 const I=root.GateWardInitiative, archer={...bows.units[7],x:100,y:300,z:0}, guard={...enemy.units[5],x:234,y:300,z:0,angle:Math.PI};
 assert.equal(I.shot(s,bows,archer,{q:enemy,u:guard},[],134,190),null,'Oswin declines a covered long shot');
 const exposed={...guard,angle:0}, blocker={u:{x:120,y:300,z:0,hp:8}};
 assert(Number.isFinite(I.shot(s,bows,archer,{q:enemy,u:exposed},[],134,190)),'clear exposed shot available');
 assert.equal(I.shot(s,bows,archer,{q:enemy,u:exposed},[blocker],134,190),null,'hold fire behind a friendly body');
 assert.equal(L.command(m,enemy,'hold'),false,'cannot command Crimson in this lab');
 assert(L.command(m,bows,'hold'));
 assert.equal(bows.orders[0].type,'HOLD');
 for(let i=0;i<20;i++)L.tick(m);
 assert.equal(bows.orders[0].type,'HOLD','autonomous controller respects temporary direct instruction');
 console.log('PASS local shot selection and manual precedence');
}
