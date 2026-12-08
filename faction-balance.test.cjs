const {test}=require('node:test'),a=require('node:assert/strict');
global.StoneCraft=require('./craft.js');require('./battle.js');
const B=global.StoneBattle;
test('both modes field the same roster and neither color gets different soldier health',()=>{
 for(const mode of ['assault','defense']){
  const s=B.fresh(1,mode);
  a.equal(B.armyStrength(s,'blue').alive,81);
  a.equal(B.armyStrength(s,'red').alive,77);
  a.ok(s.squads.some(q=>q.id==='innerward'&&q.team==='red'));
  for(const q of s.squads)for(const u of q.units)a.equal(u.hp,u.i===0?25:18);
 }
});
test('blue and red receive the same one-time army morale shock when their own commander is killed',()=>{
 for(const [team,id,flag] of [['blue','reserve','blueShock'],['red','chief','shock']]){
  const s=B.fresh(2);s.mode='battle';s.nextAI=Infinity;
  const q=s.squads.find(v=>v.id===id);
  a.ok(B.commandTitle(q));const small=s.squads.find(v=>v.id!==id&&v.team===team);
  const hostile=s.squads.find(v=>v.team!==team);
  function strike(){s.projectiles.push({time:0,life:1/80,v:q.units[0],opp:q,amount:99});B.step(s,1/60);}
  strike();a.equal(q.units[0].hp,0);a.equal(B.commandTitle(q),null);
  a.equal(s[flag],true);a.equal(small.morale,77);
  a.equal(hostile.morale,100);
  strike();a.equal(small.morale,77);
 }
});
test('alive and fighting are different when a squad breaks',()=>{
 const s=B.fresh(3), q=s.squads.find(v=>v.id==='reserve');q.rout=true;
 a.deepEqual(B.armyStrength(s,'blue'),{alive:81,fighting:67,routing:14,started:81});
});
function match(seed,swap){
 const s=B.fresh(seed),left=s.squads.find(q=>q.id==='ward'),right=s.squads.find(q=>q.id==='chief');s.mode='battle';s.nextAI=Infinity;
 const init=(q,team,x,face)=>Object.assign(q,{team,role:'swords',formation:'line',x,y:292,z:0,node:'field',face,wanted:face,n:13,orders:[],units:Array.from({length:13},(_,i)=>({i,x:x+(Math.floor(i/7)-1)*7.3*Math.cos(face),y:292+(i%7-3)*7*Math.cos(face),z:0,hp:i?18:25,cd:.01,angle:face,disorder:0}))});
 init(left,swap?'red':'blue',223,0);init(right,swap?'blue':'red',252,Math.PI);
 // Neither test squad is an army commander.
 right.id='matched-swords';s.squads=[left,right];
 B.issueOrder(s,left,{type:'ATTACK',params:{target:right.id}});B.issueOrder(s,right,{type:'ATTACK',params:{target:left.id}});
 for(let i=0;i<360&&s.mode==='battle';i++)B.step(s,1/60);
 return [left,right].map(q=>({morale:q.morale,hp:q.units.map(u=>u.hp)}));
}
test('switching colors does not change matched sword fights on level ground',()=>{
 for(const seed of [42,7000,84931,91834])a.deepEqual(match(seed,false),match(seed,true));
});
