const test=require('node:test');
const assert=require('node:assert/strict');
const D=require('./defense-rules');
const M=require('./map-data');
function fixture(playerTeam='red'){
 const unit=(id,team,x,y,z,role='spears')=>({id,name:id,team,x,y,z,role,morale:100,n:15,integrity:1,orders:[]});
 const h=unit('redgate','red',495,367,0),chief=unit('chief','red',742,380,0,'swords');
 const attackers=Array.from({length:3},(_,i)=>unit('blue'+i,'blue',490,358+i*7,0));
 const sends=[],log=[];
 const s={mode:'battle',playerTeam,squads:[h,chief,...attackers],time:0,gates:{...M.gates},gatehouse:0,keep:0};
 const api={count:q=>q.n,visible:()=>true,say:(_,m)=>log.push(m),send:(s,q,o)=>{sends.push([q.id,o]);q.orders=[o];return true;}};
 const advance=seconds=>{for(let i=0;i<Math.round(seconds*20);i++){s.time+=.05;D.update(s,.05,api);}};
 const gate=()=>D.view(s,api).sites.find(d=>d.id==='gate');
 return {s,h,chief,api,sends,log,advance,gate,attackers};
}
test('warnings precede a lost post; hidden attackers do not pressure it',()=>{
 const {s,h,api,log,advance,gate}=fixture();
 h.integrity=.18;
 api.visible=()=>false;
 advance(8);assert.equal(gate().state,'steady');assert.equal(log.length,0);
 api.visible=()=>true;
 advance(2);assert.notEqual(gate().state,'warning');
 advance(3);assert.equal(gate().state,'warning');
 assert.equal(log.filter(m=>m.includes('strained')).length,1);
 advance(5);assert.equal(gate().state,'lost');
 assert.ok(s.time>10);
});
test('human reinforcement contributes only after coming up to the threatened site',()=>{
 const {s,api,chief,sends,advance,gate}=fixture();
 advance(5);const before=gate();
 assert.equal(sends.length,0);
 assert.deepEqual(before.reserveEligible,['chief']);
 assert.equal(D.order(s,{site:'gate',action:'reinforce'},api),true);
 assert.equal(D.order(s,{site:'gate',action:'reinforce'},api),false);
 advance(1);assert.equal(gate().squads.includes(chief.id),false);
 Object.assign(chief,{x:515,y:366});
 advance(3);assert.equal(gate().squads.includes(chief.id),true);
 assert.ok(gate().pressure<before.pressure);
});
test('timely fallback issues real movement and only regains cohesion once it arrives',()=>{
 const {s,h,api,sends,advance}=fixture();
 h.integrity=.49;h.morale=54;
 advance(4);
 assert.equal(D.order(s,{site:'gate',action:'fallback'},api),true);
 assert.deepEqual(sends[0],[h.id,{type:'RETREAT',params:{key:'yard',x:M.nodes.yard[0],y:M.nodes.yard[1],facing:Math.PI}}]);
 advance(1);assert.equal(h.integrity,.49);
 Object.assign(h,{x:M.nodes.yard[0],y:M.nodes.yard[1]});
 advance(1);assert.equal(h.integrity,.59);assert.equal(h.morale,58);
 advance(1);assert.equal(h.morale,58);
});
test('AI shares warning-gated orders and breach milestones switch phase',()=>{
 const {s,api,sends,advance}=fixture('blue');
 advance(2);assert.equal(sends.length,0);
 advance(4);assert.equal(sends[0][0],'chief');
 s.gatehouse=1;advance(.1);assert.equal(D.view(s,api).phase,'courtyard');
 s.gates.inner=0;advance(.1);assert.equal(D.view(s,api).phase,'keep');
});

test('AI cannot pull a committed or pinned officer into another reinforcement assignment',()=>{
 const {s,chief,api,sends}=fixture('blue');
 chief.defenseAssignment={action:'hold',site:'gate',until:22};
 assert.equal(D.order(s,{site:'gate',action:'reinforce',squad:'chief'},api,{automated:true}),false);
 s.time=23;chief.pinnedAt=22.5;
 assert.equal(D.order(s,{site:'gate',action:'reinforce',squad:'chief'},api,{automated:true}),false);
 s.time=25;
 assert.equal(D.order(s,{site:'gate',action:'reinforce',squad:'chief'},api,{automated:true}),true);
 assert.equal(sends.length,1);
});
test('AI keeps the last local defender when a visible foe contests that post',()=>{
 const {s,chief,api,sends,attackers}=fixture('blue');
 Object.assign(chief,{x:M.nodes.ig[0],y:M.nodes.ig[1]});
 const scout={...attackers[0],id:'scout',x:chief.x+42,y:chief.y};
 s.squads.push(scout);
 assert.equal(D.order(s,{site:'gate',action:'reinforce',squad:'chief'},api,{automated:true}),false);
 api.visible=(_,q,e)=>e!==scout;
 assert.equal(D.order(s,{site:'gate',action:'reinforce',squad:'chief'},api,{automated:true}),true);
 assert.equal(sends.length,1);
});
