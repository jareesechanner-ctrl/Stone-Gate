'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const root={};const sourceList=fs.readFileSync('src/build-riverbend.py','utf8').match(/^sources=\[(.*)\]$/m)[1];
for(const [,name] of sourceList.matchAll(/'([^']+)'/g)){
 if(name==='map.js')break;
 new Function('window','module','require',fs.readFileSync('src/'+name,'utf8'))(root,undefined,undefined);
}
const {StoneOrders:O,StoneBattle:B,RiverCrossings:C,StoneMap:M,StoneConfig:CFG}=root;
const q=(s,id)=>s.squads.find(a=>a.id===id);
const loc=k=>({x:M.nodes[k][0],y:M.nodes[k][1],z:M.nodes[k][2]});
const actual=s=>s.squads.flatMap(a=>a.units).filter(u=>u.hp>0&&!u.fall&&u.z===1).length;
for(const scenario of ['assault','defense']){
 const game=O.create({scenario}),s=game.state;
 const live=s.squads.flatMap(a=>a.units).length;
 assert(O.issue(game,{type:'foundation',action:'enable'}));
 assert.equal(s.squads.flatMap(a=>a.units).length,live+5,'no defenders deleted on deployment');
 assert.equal(actual(s),8);
 assert.equal(C.wallStatus(s,'blue').available,2);
 assert(q(s,'rednorth-relief')?.z===0&&q(s,'redsouth-relief')?.z===0);
 if(scenario==='defense'){
  const relief=q(s,'redsouth-relief');
  assert(!O.issue(game,{type:'move',squad:relief.id,x:434,y:521}),'must refuse overfill by clicking wall during deployment');
  assert(relief.units.every(u=>u.z===0));assert.equal(actual(s),8);
 }

}
// Real engine: three simultaneous access paths share one cap even during their
// reservation windows. The reserve below the stair cannot slip past the cap.
const g=O.create({scenario:'assault'}),s=g.state;
assert(O.issue(g,{type:'foundation',action:'enable'}));assert(O.issue(g,{type:'start'}));s.nextAI=Infinity;
const travel=(a,from,to,kind)=>{
 const {x,y,z}=loc(from);Object.assign(a,{x,y,z,node:from,travel:{from,to,kind,elapsed:0,seconds:5}});
 a.orders=[{type:kind==='stair'?'MOVE':'CROSS',params:{engine:kind,key:to},status:'active'}];
 for(const [i,u] of a.units.entries())Object.assign(u,{x:x-(i%2)*4,y:y+4*Math.floor(i/2),z});
};
for(const id of ['ladder','tower'])Object.assign(s.craft.find(c=>c.id===id),{enabled:true,status:'ready',hp:99});
const ward=q(s,'ward'),vane=q(s,'vane'),relief=q(s,'redsouth-relief');
travel(ward,'ln','nwall','ladder');travel(vane,'ls','swall','tower');travel(relief,'sd','ss','stair');
const tick=()=>{
 O.step(g);assert(actual(s)<=10,'physical wall population must never exceed 10');
 assert(C.wallStatus(s,'blue').used<=10,'reservations must never exceed 10');
};
let reachedFull=false,queuedStair=false,queuedEngine=false;
for(let i=0;i<200;i++){
 tick();
 reachedFull ||= actual(s)===10;
 queuedStair ||= (relief.travel?.crossing?.queued??0)>0;
 queuedEngine ||= [ward,vane].some(a=>(a.travel?.crossing?.queued??0)>0);
}
assert(reachedFull&&queuedStair&&queuedEngine,{reachedFull,queuedStair,queuedEngine});
const defenders=q(s,'rednorth');let death=defenders.units.find(u=>u.hp>0&&u.z===1)||q(s,'redsouth').units.find(u=>u.hp>0&&u.z===1);
assert(death,'front defender remains available to clear a slot');death.hp=0;
const departed=actual(s);
for(let i=0;i<160;i++)tick();
assert(C.wallStatus(s,'blue').used>=departed||s.squads.some(a=>a.team==='blue'&&a.z===1),'a fighting front can occupy or move through newly freed space');
console.log('PASS physical occupancy and entry reservations across ladder, tower and stair');
const withdraw=O.create({scenario:'assault'}),ws=withdraw.state;
O.issue(withdraw,{type:'foundation',action:'enable'});O.issue(withdraw,{type:'start'});ws.nextAI=Infinity;
const second=q(ws,'ward');
Object.assign(ws.craft.find(c=>c.id==='ladder'),{enabled:true,status:'ready',hp:99});
travel(second,'ln','nwall','ladder');
for(let i=0;i<30;i++)O.step(withdraw);
assert(second.travel?.crossing?.steps[second.units[0].i]?.ratio>0);
assert(B.halt(ws,second));
for(let i=0;i<80;i++)O.step(withdraw);
assert(!second.travel&&second.z===0&&second.units.every(u=>u.z===0),'halt backs an unadmitted file off smoothly');
assert.equal(actual(ws),8,'withdrawal did not place a soldier on the wall');
console.log('PASS halt reverses an unadmitted climb without popping soldiers up onto the wall');
const mk=(id,role,x,y)=>({id,role,team:'blue',x,y,z:0,morale:65,n:5,units:Array.from({length:5},()=>({hp:10})),orders:[]});
const squads=[mk('ward','swords',387,419),mk('vane','swords',390,521),mk('pike','spears',270,390),mk('bow','archers',297,420),mk('reserve','cavalry',250,415)];
const rival={...mk('seen','swords',477,419),team:'red'};
const trial={scenario:'defense',mode:'battle',time:41,foundation:true,gates:{outer:0},gatehouse:0,
 craft:[{id:'ram',enabled:true,hp:90,status:'ready'},{id:'tower',enabled:true,hp:90,status:'ready'}],
 squads:[...squads,rival],attackAI:{phase:'first',firstAt:10,thinkAt:0,lastIssue:{},labels:{},waveDelay:12}};
squads[1].travel={kind:'tower',crossing:{queued:2,fighting:true}};let observed=true;const actions=[];
const api={count:a=>a.n,say:(s,m)=>actions.push(m),visible:(s,a,b)=>observed,
 command:(s,a,id)=>{actions.push([a.id,id]);return true;},send:(s,a,o)=>{actions.push([a.id,o.type,o.params.key]);return true;}};
root.StoneAttackAI.update(trial,api);
assert.equal(trial.attackAI.label,'Reserve holding');
assert(!actions.some(a=>Array.isArray(a)&&a[0]==='reserve'),'blocked approach must not release cavalry even long after wave timer');
observed=false;trial.time+=3;actions.length=0;
root.StoneAttackAI.update(trial,api);
assert(actions.some(a=>Array.isArray(a)&&a[0]==='reserve'&&a[2]==='hold'),'clear gate can pull reserves off a jammed wall approach');
console.log('PASS Blue reserve responds to observed resistance and an opening, not timer alone');
