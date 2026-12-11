const assert=require('node:assert/strict'),F=require('./fallback-report.js');
const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
const mk=()=>({limit:110,s:{time:0,squads:[
 {id:'b1',name:'Pike Guard',team:'blue',x:5,y:10,units:[{hp:10,x:5,y:10}]},
 {id:'b2',name:'Ward Infantry',team:'blue',x:20,y:0,units:[{name:'Rook',hp:10,x:20,y:0}]}
]}});
const end={x:120,y:45};
function late(m,run,callback){
 const f=F.make(storage,run,callback);
 F.track(f,m.s,m.s.squads[0],'Retreat',end,[end],40);
 return f;
}
const a=mk(), saved=late(a,'rook-with-memory',true);
assert.equal(F.observe(saved,a),null);
a.s.time=12;assert.equal(F.observe(saved,a),null);
a.s.time=14.3;const report=F.observe(saved,a);assert.match(report.line,/not to leave the rear rank guessing/);assert.equal(report.who.name,'Rook');
let calls=[];assert.equal(F.answer(saved,a,'reserve',(...q)=>calls.push(q)),false);assert.equal(calls.length,0);
saved.reserve='b2';assert.equal(F.answer(saved,a,'reserve',(q,order,g)=>{calls.push([q.id,order,g]);return true}),true);
assert.deepEqual(calls,[['b2','Move',end]]);assert.equal(F.answer(saved,a,'hold',()=>true),false);
assert.equal(F.make(storage,'rook-with-memory',true).consumed.size,1);
const other=mk(), without=late(other,'rook-without-memory',false);
other.s.time=12;F.observe(without,other);
other.s.time=14.3;const ordinary=F.observe(without,other);assert.match(ordinary.line,/word from the rear/);assert.equal(ordinary.who.memory,false);
assert.deepEqual(ordinary.goal,report.goal);assert.equal(ordinary.name,report.name);
const absent=mk(),runner=late(absent,'fallback-runner',true);absent.s.squads[1].units[0].hp=0;
absent.s.time=12;F.observe(runner,absent);absent.s.time=14.3;assert.equal(F.observe(runner,absent).who.name,'Runner');
const arrives=mk(),obsolete=late(arrives,'fallback-arrival',false);
arrives.s.time=12;F.observe(obsolete,arrives);
Object.assign(arrives.s.squads[0].units[0],end);
arrives.s.time=14.3;let log;assert.equal(F.observe(obsolete,arrives,x=>log=x),null);assert.match(log,/now in position/);
const repl=mk(),replStore=late(repl,'fallback-replaced',false);
F.track(replStore,repl.s,repl.s.squads[0],'Hold');
repl.s.time=20;assert.equal(F.observe(replStore,repl),null);
assert.equal(F.make(storage,null,false).active,false);
console.log('PASS real delay, callback parity, runner, reserve eligibility, stale arrival, superseded order, and incident persistence');
