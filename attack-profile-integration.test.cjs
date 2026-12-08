const {test}=require('node:test'),a=require('node:assert/strict');
global.StoneCraft=require('./craft.js');require('./battle.js');const B=global.StoneBattle,O=require('./orders.js');
function drill(id){
 const session=O.create(),s=session.state;
 const mine=s.squads.find(v=>v.id===id),enemy=s.squads.find(v=>v.id==='redgate');
 s.nextAI=Infinity;
 for(const q of s.squads)if(q!==mine&&q!==enemy)q.units.forEach(u=>u.hp=0);
 const place=(q,x)=>{q.x=x;q.y=360;q.node='field';q.z=0;q.units.forEach((u,i)=>Object.assign(u,{x:x+i%5-2,y:360+(i%7-3)*6,z:0,hp:90,cd:.1}));};
 place(mine,95);place(enemy,350);
 const issue=(type,extra={})=>O.issue(session,{type,squad:id,...extra});
 O.issue(session,{type:'start'});
 const go=t=>{for(let i=0;i<60*t;i++)O.step(session);};
 return {session,s,mine,enemy,place,issue,go};
}
test('long-shot stays back and fires; a switch to close volley closes the same target',()=>{
 const d=drill('bow');
 a.equal(d.issue('attackprofile',{id:'long-shot'}),true);
 d.issue('command',{target:d.enemy.id});
 const targetOrder=d.mine.orders[0];d.go(5);
 a.ok(d.mine.ammo<96,'arrows fired at stand-off');
 a.ok(Math.abs(350-d.mine.x-183)<7,'long shot stands back: '+d.mine.x);
 a.equal(d.issue('attackprofile',{id:'close-volley'}),true);
 a.equal(d.mine.orders[0],targetOrder);d.go(4);
 a.ok(Math.abs(350-d.mine.x-94)<7,'close volley moved to a closer line: '+d.mine.x);
});
test('skirmish backs away from a closing enemy but keeps that target',()=>{
 const d=drill('bow');d.place(d.mine,270);d.place(d.enemy,314);
 d.issue('attackprofile',{id:'skirmish'});d.issue('command',{target:d.enemy.id});d.go(1.4);
 a.ok(d.mine.x<252);
 a.equal(d.mine.orders[0].params.target,d.enemy.id);
});
test('brace does not pursue; cavalry chooses a wedge and builds momentum only on a charge',()=>{
 const d=drill('pike');d.issue('attackprofile',{id:'brace'});d.issue('command',{target:d.enemy.id});d.go(1);
 a.equal(d.mine.x,95);a.equal(d.mine.formation,'pike');
 const h=drill('reserve');h.issue('attackprofile',{id:'wedge-charge'});h.issue('command',{target:h.enemy.id});h.go(1);
 a.ok(h.mine.chargeRun>24);a.equal(h.mine.formation,'wedge');
 a.equal(h.issue('attackprofile',{id:'long-shot'}),false);
});
test('choosing a profile persists through deterministic replay',()=>{
 const session=O.create();
 O.issue(session,{type:'attackprofile',squad:'bow',id:'skirmish'});
 O.issue(session,{type:'start'});O.issue(session,{type:'command',squad:'bow',target:'redgate'});
 for(let i=0;i<120;i++)O.step(session);
 a.equal(O.hash(O.replay(O.record(session)).state),O.hash(session.state));
});