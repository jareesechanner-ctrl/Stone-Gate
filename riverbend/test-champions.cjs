const fs=require('node:fs'),assert=require('node:assert/strict'),root={};
for(const [,s] of fs.readFileSync('dist/Break-the-Line-Hold-Riverbend.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)){
 new Function('window','module','require',s)(root,undefined,undefined);if(root.StoneOrders)break;
}
const C=root.RiverChampions,D=root.RiverCombatDock;
assert(C,'the ships-in-browser build includes the Champions rule');
function fighter(q,team,house,name,hp=18,longSword=false){
 return {id:q,x:team==='blue'?100:115,y:100,z:0,role:'swords',morale:70,team,units:[
  {i:1,x:team==='blue'?100:115,y:100,z:0,hp,hero:{name,house},name,longSword}]};
}
function state(team='blue'){
 return {mode:'battle',time:0,seed:1234,foundation:{},playerTeam:team,gates:{outer:175},gatehouse:0,keep:0,
  squads:[fighter('b','blue','emberheart','Edwin',15,true),fighter('g','blue','greenwatch','Garrick'),
          fighter('r','red','emberheart','Rafe',13,true),fighter('m','red','greenwatch','Mara')]};
}
function stall(s,visible=()=>true){
 const events=[];const api={visible,say:(st,line)=>events.push(line)};
 for(let i=0;i<=44;i++){s.time=i;C.tick(s,api);}
 return events;
}
for(const team of ['red','blue']){
 const h=state(team),e=stall(h);assert.equal(e.length,1);assert(C.pending(h));assert.equal(h.champions.stage,'offer');
 const candidate=h.champions.candidates[0],before={outer:h.gates.outer,market:h.gatehouse,keep:h.keep};
 assert(!C.reply(h,{choice:'accept',champion:h.champions.rival.id}),'no command over rival champion');
 assert(C.reply(h,{choice:'accept',champion:candidate.id}));assert(C.pending(h));assert.equal(h.mode,'battle');
 assert(h.champions.bout.beats.length>=3&&h.champions.bout.beats.length<=5);assert.equal(Math.max(...h.champions.bout.beats.at(-1).score),3);
 const won=h.champions.bout.winner===candidate.id;
 assert(C.reply(h,{choice:'finish'}));assert(!C.pending(h));assert.equal(h.mode,'ended');assert.equal(h.won,won);assert.equal(h.failed,!won);
 assert.deepEqual({outer:h.gates.outer,market:h.gatehouse,keep:h.keep},before,'a truce never changes the actual objectives');
 assert(!C.reply(h,{choice:'finish'}));
}
const counter=state();stall(counter);const choose={choice:'counter',champion:counter.champions.candidates[1].id};
const twin=JSON.parse(JSON.stringify(counter));assert(C.reply(counter,choose));assert(C.reply(twin,choose));
assert.deepEqual(counter.champions.bout,twin.champions.bout,'same recorded battle state and reply resolves the same contest');
const ours=counter.champions.bout.winner===choose.champion;
assert(C.reply(counter,{choice:'finish'}));assert.equal(counter.mode,'battle');assert(!C.pending(counter));
assert(counter.squads.every(q=>q.morale===(q.team===counter.playerTeam?(ours?70:58):(ours?58:70))));
const declined=state();stall(declined);
assert(C.reply(declined,{choice:'decline'}));declined.time+=50;C.tick(declined,{visible:()=>true});assert(!C.pending(declined));
const unseen=state();assert.equal(stall(unseen,()=>false).length,0);assert(!C.pending(unseen));
const progressing=state();C.tick(progressing,{visible:()=>true});progressing.time=30;progressing.gates.outer=160;
C.tick(progressing,{visible:()=>true});progressing.time=44;C.tick(progressing,{visible:()=>true});assert(!C.pending(progressing));
const field=state(), [b,,r]=field.squads;field.squads=[b,r];field.time=2;
D.note(field,b,b.units[0],r,r.units[0],{guard:true});
const duel=D.duel(field,()=>true);assert(duel?.named);assert.equal(duel.u.name,'Edwin');assert.equal(duel.v.name,'Rafe');
assert.equal(D.duel(field,()=>false),null,'no close-up leaks an unspotted rival');
field.squads.push(fighter('m','red','greenwatch','Mara'));
assert.equal(D.duel(field,()=>true),null,'a third person entering the clash closes duel watch');
console.log('PASS stakes for both sides, synchronized deterministic bout, counter, decline, enemy visibility, and genuine live named clash');
const O=root.StoneOrders;
const a=O.create({scenario:'assault'}),s=a.state;
assert(O.issue(a,{type:'foundation',action:'enable'}));
assert(O.issue(a,{type:'start'}));assert(O.issue(a,{type:'ramCrew',squad:'ward'}));
for(let i=0;i<450&&!C.pending(s);i++)O.advance(a,.10,2,state=>!C.pending(state));
assert(C.pending(s)&&s.gates.outer<=0,'champion parley emerges from a real stalled ram breach');
const stamp=s.time;
assert.equal(stamp,s.champions.at,'simulation stops on the scroll delivery tick');
assert.equal(a.owed,0,'scroll leaves no catch-up work queued');
const chosen=s.champions.candidates.find(u=>u.name==='Edwin');
assert(chosen&&s.champions.rival.name==='Rafe','coherent native champions are available');
assert(O.issue(a,{type:'foundation',action:'championsReply',champion:chosen.id,choice:'accept'}));
assert(O.issue(a,{type:'foundation',action:'championsReply',choice:'finish'}));
assert.equal(s.time,stamp);assert.equal(s.mode,'ended');assert.equal(s.keep,0);
assert.equal(O.hash(O.replay(O.record(a)).state),O.hash(s),'native signed result and timings replay exactly');
console.log('PASS ordinary ram breach, exact scroll pause, native terms and deterministic full replay');
