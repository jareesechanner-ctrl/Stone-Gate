const {test}=require('node:test'),a=require('node:assert/strict');
global.StoneCraft=require('./craft.js');
require('./battle.js');
const B=global.StoneBattle,L=require('./last-stand.js'),Cinema=require('./cinematics.js');
const close=(s,u,v)=>u.z===v.z;
const squads=(hero,options={})=>{
 const s=B.fresh(104);s.mode='battle';s.nextAI=Infinity;
 const q=s.squads.find(v=>v.id===hero),opp=s.squads.find(v=>v.id===(q.team==='red'?'vane':'innerward'));
 const u=q.units[1], foes=opp.units.slice(0,3);
 const put=(v,x,y,hp,angle)=>Object.assign(v,{x,y,z:0,hp,cd:0,angle,disorder:0});
 const direction=q.team==='blue'?1:-1;
 for(const v of [...q.units,...opp.units])v.hp=0;
 Object.assign(q,{x:216,y:320,z:0,node:'field',face:direction===1?0:Math.PI});
 Object.assign(opp,{x:216+direction*8,y:320,z:0,node:'field',face:direction===1?Math.PI:0,role:'swords'});
 put(u,q.x,q.y,18,q.face);foes.forEach((v,i)=>put(v,opp.x,q.y+(i-1)*5,options.single&&i!==1?0:18,opp.face));
 s.squads=[q,opp];
 return {s,q,u,opp,foes};
};
test('both veterans follow the same bounded block, parry, counter and footwork rules',()=>{
 for(const hero of ['ward','chief']){
  const {s,q,u,opp,foes}=squads(hero);const incoming=i=>L.incoming(s,q,u,foes[i],opp,10,close,11);
  a.equal(incoming(1),4.5);
  a.equal(incoming(0),10,'other attackers still deal full damage between reactions');
  s.time=.42;a.equal(incoming(0),6.2);a.equal(foes[0].cd,1.1);
  a.equal(L.outgoing(s,q,u,opp,foes[2],10),10,'cannot cash in the counter on another enemy');
  a.equal(L.outgoing(s,q,u,opp,foes[0],10),13.5);
  a.equal(L.outgoing(s,q,u,opp,foes[0],10),10,'only one counter');
  s.time=.9;a.equal(incoming(2),10);
  const start=u.x;L.move(s,q,u,.25,()=>true);a.ok(q.team==='blue'?u.x<start:u.x>start);
  const end=u.x;L.move(s,q,u,.25,()=>false);a.equal(u.x,end,'does not step through geometry');
  s.time=4;a.equal(incoming(1),10,'no refresh after expiry');
  a.deepEqual(s.lastStandBeats.map(b=>b.kind),['start','block','parry','counter','give ground']);
 }
});
test('no Last Stand with a surviving squadmate, a single opponent, an elevated foe, or a retreat order',()=>{
 for(const gate of ['squadmate','single','height','retreat','route']){
  const {s,q,u,opp,foes}=squads('ward',{single:gate==='single'});
  if(gate==='squadmate')q.units[0].hp=5;
  if(gate==='height')foes[0].z=foes[2].z=1;
  if(gate==='retreat')q.orders=[{type:'RETREAT'}];
  if(gate==='route')q.rout=true;
  a.equal(L.incoming(s,q,u,foes[1],opp,10,close,11),10,gate);a.equal(q.lastStand,undefined);
 }
});
test('actual battle ticks trigger a Last Stand, health still drops, and a retreat takes effect immediately',()=>{
 for(const hero of ['ward','chief']){
  const {s,q,u}=squads(hero);s.playerTeam=q.team;const c=Cinema.create();c.observe(s);
  B.step(s,1/60);
  a.ok(s.lastStandBeats.some(b=>b.kind==='block'),hero);
  a.equal(c.observe(s).find(e=>e.label==='LAST STAND')?.description,L.name(q)+' is the last standing against 3.');
  a.ok(u.hp<18,'even the opening exchange does real damage');
  a.ok(B.retreat(s,q));a.equal(q.orders[0].type,'RETREAT');a.equal(q.lastStand.closed,true);
  for(let k=0;k<160&&s.mode==='battle';k++)B.step(s,1/60);
  a.equal(s.lastStandBeats.filter(b=>b.kind==='start').length,1);
 }
});
test('an arrow bypasses an active Last Stand and can kill the veteran',()=>{
 const {s,q,u,opp}=squads('ward');B.step(s,1/60);
 a.ok(q.lastStand&&u.hp>0);
 s.projectiles.push({time:0,life:.01,v:u,opp:q,amount:99});
 B.step(s,1/60);a.equal(u.hp,0);
});
