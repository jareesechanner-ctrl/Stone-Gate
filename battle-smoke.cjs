global.StoneCraft=require('./craft.js');
require('./battle.js');
const B=global.StoneBattle,O=require('./orders.js');
const mode=process.argv[2]||'tower';
const session=O.create({loadout:['ram',mode]}),s=session.state;
const q=id=>s.squads.find(x=>x.id===id);
function issue(a,b){const ok=O.issue(session,{type:'command',squad:a,target:b});if(!ok)console.log('ORDER FAILED:',a,b,s.time.toFixed(2));return ok;}
const move=(squad,x,y)=>O.issue(session,{type:'move',squad,x,y}),volleyNow=()=>O.issue(session,{type:'ability',squad:'bow'});
move('bow',308,mode==='tower'?494:211);
O.issue(session,{type:'start'});issue('ward','ram');issue('vane',mode);move('pike',324,mode==='tower'?524:218);
let breach,bridge,wall,keepOrd,volley,ladderQueued,castleClimb;
for(let i=0;i<10800&&s.mode==='battle';i++){
 O.step(session);
 const machine=s.craft.find(c=>c.id===mode);
 // The ladder run saves its volley for the crossing.
 if(mode==='tower'&&!volley&&s.time>7){volleyNow();volley=true;}
 if(global.StoneCraft.routeReady(machine)&&!bridge){issue('vane',mode);issue('pike',mode);bridge=s.time;if(mode==='ladder')volleyNow();}
 if(q('vane').travel&&!castleClimb)castleClimb=s.time;
 if(bridge&&!wall&&q('vane').z===1&&q('pike').z===1){wall=s.time;issue('vane','gatehouse');issue('pike','gatehouse');}
 if(s.gates.outer===0&&!breach){breach=s.time;issue('ward','gatehouse');issue('reserve','gatehouse');}
 if(s.gatehouse>=1&&!keepOrd){keepOrd=s.time;for(const id of ['ward','pike','vane','reserve','bow'])issue(id,'keep');}
 if(i%1800===1799){console.log(s.time.toFixed(), 'gates',s.gates,'capture',s.gatehouse.toFixed(1),s.keep.toFixed(1),'craft',s.craft.map(c=>[c.id,c.status,Math.round(c.hp)]));console.log(s.squads.map(a=>[a.id,a.node,Math.round(a.x),Math.round(a.y),B.count(a),Math.ceil(a.morale),a.ai]));}
}
console.log({mode,breach,bridge,castleClimb,wall,keepOrd,won:s.won,failed:s.failed,t:s.time,gatehouse:s.gatehouse,keep:s.keep});console.log(s.log);
const replayed=O.hash(O.replay(O.record(session)).state)===O.hash(s);
console.log('replay matches:',replayed);
if(!s.won||!castleClimb||!replayed)process.exitCode=1;
