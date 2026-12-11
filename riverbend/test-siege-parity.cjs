const fs=require('fs'),assert=require('node:assert/strict'),root={};
for(const [,s] of fs.readFileSync('dist/Break-the-Line-Hold-Riverbend.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)){
 new Function('window','module','require',s)(root,undefined,undefined);
 if(root.StoneOrders)break;
}
const O=root.StoneOrders,B=root.StoneBattle,G=root.RiverGeometry,K=root.GateWardInitiative;
const actors=(s,id)=>s.squads.find(q=>q.id===id);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function gap(q){return Math.min(...q.units.flatMap((a,i)=>q.units.slice(i+1).map(b=>dist(a,b))));}
for(const scenario of ['defense','assault']){
 const game=O.create({scenario}),s=game.state;
 assert(s.squads.every(q=>q.units.length<=8&&q.units.length===q.n),'real roster is capped, not just hidden sprites');
 assert(s.squads.some(q=>q.n===8));
 assert(O.issue(game,{type:'foundation',action:'enable'}));assert.equal(actors(s,'scout').n,5);
 assert(O.issue(game,{type:'start'}));
 const ally=actors(s,scenario==='assault'?'bow':'redbow');
 assert(O.issue(game,{type:'formation',squad:ally.id,name:'stagger'}));
 assert.equal(ally.formation,'stagger');
 assert(O.issue(game,{type:'shortkings',squad:ally.id,action:'archer-hold'}));assert.equal(ally.archerStyle,'hold');
 assert(O.issue(game,{type:'shortkings',squad:ally.id,action:'archer-aim'}));
 assert.equal(ally.archerStyle,'aim');
 assert(s.squads.filter(q=>q.king?.hp>0).length===2);
}
const game=O.create({scenario:'assault'}),s=game.state,ward=actors(s,'ward'),pike=actors(s,'pike'),cavalry=actors(s,'reserve');
assert(gap(ward)>10.9,'starting line is spaced before the clock moves');
assert(O.issue(game,{type:'move',squad:pike.id,x:190,y:254}));
assert(O.issue(game,{type:'formation',squad:pike.id,name:'pike'}));
assert(gap(pike)>11.2,'native pikes use the field gaps, not old siege slots');
const gapRule=K.gapFromGuard(ward,actors(s,'chief'));
actors(s,'chief').brokenFormation=true;
assert(K.gapFromGuard(ward,actors(s,'chief'))<gapRule,'closing distance shrinks after a guard breaks');
actors(s,'chief').brokenFormation=false;
assert(O.issue(game,{type:'start'}));
assert(B.command(s,cavalry,'gatehouse'));
for(let i=0;i<30;i++)O.step(game);
assert(!G.obstructed(s,cavalry,cavalry.x,cavalry.y));
assert.equal(root.SiegeShortKings.open(s,{...pike,stairActive:true},pike),false,'stairs stay narrow');
assert.equal(root.SiegeShortKings.open(s,{...pike,node:'hold',x:430,y:412},{x:430,y:412,z:0}),false);
console.log('PASS eight-person core squads, five scouts, actual open spacing, tight stairs/gates, formations, archer stances and kings');
const target=actors(s,'chief');
const oldAi=s.nextAI;
s.nextAI=Infinity;
for(const e of s.squads.filter(a=>a.team==='red'&&a!==target))for(const u of e.units)u.hp=0;
function place(q,x,y,face){const dx=x-q.x,dy=y-q.y;q.x=x;q.y=y;q.face=q.wanted=face;q.z=0;q.node='field';q.orders=[];q.travel=null;
 for(const u of q.units){u.x+=dx;u.y+=dy;u.z=0;u.angle=face;}}
place(ward,172,325,0);place(target,224,325,Math.PI);
ward.royalReadyAt=100;ward.morale=40;ward.integrity=.22;ward.brokenFormation=true;ward.playerUntil=0;ward.explicitHold=false;
B.issueOrder(s,ward,{type:'ATTACK',params:{target:target.id}});
for(let i=0;i<30;i++)O.step(game);
assert(ward.regroup,'broken troops take the shared retreat decision on siege open ground');
assert.equal(ward.regroup.order.params.target,target.id);
assert(O.issue(game,{type:'hold',squad:ward.id}));
assert.equal(ward.orders[0].type,'HOLD');
assert(!ward.regroup&&ward.explicitHold,'direct Hold overrides existing autonomous recovery');
console.log('PASS broken-formation fallback retains objective and respects direct orders');
const ramRun=O.create({scenario:'assault'}),rs=ramRun.state,crew=actors(rs,'ward'),ram=rs.craft.find(c=>c.id==='ram');
assert(O.issue(ramRun,{type:'foundation',action:'enable'}));
assert(O.issue(ramRun,{type:'move',squad:crew.id,x:ram.x-17,y:ram.y}));
assert(O.issue(ramRun,{type:'start'}));
rs.nextAI=Infinity;
assert(O.issue(ramRun,{type:'command',squad:crew.id,target:'ram'}),'eight soldiers still operate the native ram');
const gate=rs.gates.outer;
for(let i=0;i<2000&&rs.mode==='battle'&&rs.gates.outer>=gate;i++)O.step(ramRun);
assert(rs.gates.outer<gate,'the compact crew actually reaches and damages the gate');
console.log('PASS compact crew retains native siege damage');
const market=O.create({scenario:'defense'}),ms=market.state;
O.issue(market,{type:'foundation',action:'enable'});O.issue(market,{type:'start'});
ms.nextAI=Infinity;ms.gates.outer=0;
const mq=actors(ms,'redgate'),other=actors(ms,'chief');
assert(root.SiegeShortKings.open(ms,{...mq,node:'gw',x:497,y:420},{x:497,y:420,z:0}),'the gate node does not squeeze troops after they exit the arch');
assert(!root.SiegeShortKings.open(ms,{...mq,node:'gw',x:438,y:420},{x:438,y:420,z:0}),'the passage still packs ranks narrowly');
for(const [idx,q] of [mq,other].entries()){
 Object.assign(q,{x:522+idx*5,y:420,z:0,node:'hold',travel:null,path:[],explicitHold:true,playerUntil:10});
 for(const [i,u] of q.units.entries())Object.assign(u,{x:q.x+(i%4-1.5)*4,y:q.y+(Math.floor(i/4)-.5)*4,z:0});
 B.hold(ms,q,Math.PI);
}
const crowd=()=>mq.units.flatMap(a=>other.units.map(b=>dist(a,b))).filter(d=>d<7).length;
const startCrowd=crowd();
for(let i=0;i<120;i++)O.step(market);
assert(startCrowd>6&&crowd()<=2,'two allied groups recover separate gaps in a deliberately crowded market');
assert([...mq.units,...other.units].every(u=>!G.obstructed(ms,mq,u.x,u.y)),'no soldier is pushed through town geometry');
console.log('PASS Market Square cross-squad spacing: '+startCrowd+' close pairs → '+crowd());
