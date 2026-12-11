const fs=require('node:fs'),assert=require('node:assert/strict'),root={};
for(const [,s] of fs.readFileSync('dist/Break-the-Line-Hold-Riverbend.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)){
 new Function('window','module','require',s)(root,undefined,undefined);if(root.StoneOrders)break;
}
const O=root.StoneOrders,M=root.RiverManeuvers;
const a=O.create({scenario:'assault'}),s=a.state;
assert(O.issue(a,{type:'foundation',action:'enable'}));assert(O.issue(a,{type:'start'}));
assert(!O.issue(a,{type:'maneuver',kind:'relief',front:'ward',support:'ward'}));
assert(!O.issue(a,{type:'maneuver',kind:'flank',front:'ward',support:'vane',target:'chief'}),'closed castle hides the rival');
assert(O.issue(a,{type:'maneuver',kind:'relief',front:'ward',support:'vane'}));
const support=s.squads.find(q=>q.id==='vane');
assert.equal(support.orders[0].type,'GUARD');assert(support.orders[0].params.reinforce);
assert( O.issue(a,{type:'move',squad:'vane',x:220,y:366}));
O.step(a);assert.equal(M.current(s).phase,'Ended');assert.equal(support.orders[0].type,'MOVE');
assert(O.issue(a,{type:'maneuver',kind:'wing',front:'ward',support:'vane',side:1}));
const g=M.current(s).goal;assert(g&&g.z===0);
for(let i=0;i<20;i++)O.step(a);
assert.equal(support.orders[0].type,'ATTACK_MOVE');assert.equal(O.hash(s),O.hash(O.replay(O.record(a)).state));
function q(id,team,x,y){return {id,team,x,y,z:0,role:'swords',face:0,morale:90,units:[{hp:8}],orders:[{type:'HOLD'}]};}
const front=q('f','blue',200,300),wing=q('w','blue',155,300),rival=q('e','red',220,300),reserve=q('r','red',237,332);
const fixture={time:1,mode:'battle',playerTeam:'blue',squads:[front,wing,rival,reserve]};
const api={issue:(s,q,o)=>{q.orders=[o];return true;},sees:()=>true,reaches:()=>true,point:(s,q,x,y)=>({key:'field',x,y,z:0}),say:()=>{}};
assert(M.issue(fixture,{kind:'flank',front:'f',support:'w',target:'e',side:1},api));
fixture.time=2;M.tick(fixture,api);assert.equal(M.current(fixture).phase,'Waiting for contact');assert.equal(wing.orders[0].type,'HOLD');
front.contactRead={engaged:true,enemyId:'e'};fixture.time=3;M.tick(fixture,api);assert.equal(M.current(fixture).phase,'Wing moving');
Object.assign(wing,M.current(fixture).goal);fixture.time=4;M.tick(fixture,api);
assert.equal(M.current(fixture).phase,'Complete');assert.equal(wing.orders[0].type,'ATTACK');
rival.contactRead={engaged:true,flank:.6,enemyId:'w'};fixture.time=15;
M.tick(fixture,{...api,sees:()=>false});assert(!M.current(fixture,'red'),'rival cannot react to someone it cannot observe');
fixture.time=18;M.tick(fixture,api);assert.equal(M.current(fixture,'red').kind,'wing');assert.equal(reserve.orders[0].type,'ATTACK_MOVE');
console.log('PASS real wing and relief orders, direct override, contact-gated flank, and sight-gated rival counter');
