const {test}=require('node:test'),a=require('node:assert/strict');
global.StoneCraft=require('./craft.js');require('./battle.js');
const B=global.StoneBattle,F=require('./concealment.js'),M=require('./map-data.js');
const only=(s,id,x,y,z=0)=>{
 const q=s.squads.find(v=>v.id===id);
 Object.assign(q,{x,y,z,formation:'line',face:0,orders:[],node:'field'});
 q.units.forEach((u,i)=>Object.assign(u,{x,y,z,hp:i?0:18,angle:0,cd:0}));
 return q;
};
test('woods conceal either team, can be spotted nearby, and keep only the old position when a squad disappears',()=>{
 for(const [hider,scout] of [['ward','chief'],['chief','ward']]){
  const s=B.fresh(),h=only(s,hider,180,150),e=only(s,scout,338,150);
  s.squads=[h,e];B.scanCover(s);
  a.equal(F.squadVisible(s,e.team,h),true);
  h.units[0].x=h.x=M.cover.ashfall.x;B.scanCover(s);
  a.equal(F.squadVisible(s,h.team,h),true);a.equal(F.squadVisible(s,e.team,h),false);
  a.equal(F.has(s,h.team,'ashfall'),true);a.equal(F.has(s,e.team,'ashfall'),false);
  a.deepEqual(F.ghosts(s,e.team),[{id:h.id,x:180,y:150,at:0}]);
  s.playerTeam=e.team;s.mode='battle';
  a.equal(B.command(s,e,h.id),false,'cannot issue a targeted attack by hidden ID');
  e.x=e.units[0].x=278;B.scanCover(s);
  a.equal(F.squadVisible(s,e.team,h),true);
  e.x=e.units[0].x=350;B.scanCover(s);
  F.reveal(s,h.units[0]);a.equal(F.squadVisible(s,e.team,h),true);
  s.time=3;B.scanCover(s);a.equal(F.squadVisible(s,e.team,h),false);
 }
});
test('an enemy cannot physically shoot a fully concealed squad; shots from the woods expose their source',()=>{
 const s=B.fresh();s.mode='battle';s.nextAI=Infinity;
 const red=only(s,'redbow',348,149),blue=only(s,'bow',254,149);
 s.squads=[red,blue];red.face=red.units[0].angle=Math.PI;blue.units[0].cd=3;
 const ammo=red.ammo;
 for(let i=0;i<15;i++)B.step(s,1/60);
 a.equal(red.ammo,ammo);
 blue.units[0].cd=0;B.step(s,1/60);
 a.ok(blue.ammo<96);a.equal(F.squadVisible(s,'red',blue),true);
 B.step(s,1/60);a.ok(red.ammo<ammo);
});
test('courtyard and keep reveal independently, and defenders never lose sight of their own interiors',()=>{
 const s=B.fresh(),gate=s.squads.find(q=>q.id==='redgate'),keep=s.squads.find(q=>q.id==='innerward'),w=s.squads.find(q=>q.id==='rednorth');
 B.scanCover(s);
 a.equal(F.squadVisible(s,'blue',gate),false);a.equal(F.squadVisible(s,'blue',keep),false);a.equal(F.squadVisible(s,'blue',w),true);
 a.equal(F.squadVisible(s,'red',gate),true);a.equal(F.sealed(s,'red',keep),false);
 s.gates.outer=0;B.scanCover(s);
 a.equal(F.squadVisible(s,'blue',gate),true);a.equal(F.squadVisible(s,'blue',keep),false);
 s.gates.inner=0;B.scanCover(s);a.equal(F.squadVisible(s,'blue',keep),true);
 const alt=B.fresh(),landing=alt.squads.find(q=>q.id==='ward');
 landing.units[0].x=510;landing.units[0].y=274;
 B.scanCover(alt);a.equal(F.sealed(alt,'blue',{x:540,y:330,z:0}),false);
 landing.units[0].x=200;B.scanCover(alt);a.equal(F.sealed(alt,'blue',{x:540,y:330,z:0}),false);
});
test('workshop stays transparent to the foot squad that actually enters, and a march leaves it',()=>{
 const s=B.fresh();s.mode='battle';s.nextAI=Infinity;s.gates.outer=0;
 const h=M.cover.lodge,q=only(s,'ward',h.x+19,h.y),enemy=only(s,'chief',720,295);
 q.node='courtN';enemy.node='yard';s.squads=[q,enemy];
 B.scanCover(s);a.equal(F.squadVisible(s,'red',q),true);
 a.equal(B.garrison(s,q,'lodge'),true);
 for(let i=0;i<100;i++)B.step(s,1/60);
 a.equal(q.garrison,'lodge');a.equal(F.has(s,'blue','lodge'),true);a.equal(F.squadVisible(s,'red',q),false);
 a.equal(B.groundOrder(s,q,576,198),true);
 B.step(s,1/60);a.equal(q.garrison,undefined);a.equal(F.squadVisible(s,'red',q),true);
 q.role='cavalry';a.equal(B.garrison(s,q,'lodge'),false);
});
test('engine bodies stay in the battle and only sheltered soldiers disappear from the opposing view',()=>{
 const s=B.fresh();const q=only(s,'ward',236,367),u=q.units[0],c=s.craft[0];
 s.squads=[q];c.crew=q.id;c.status='ramming';q.orders=[{type:'CREW',params:{target:'ram'}}];
 B.scanCover(s);
 a.equal(F.has(s,'blue','ram'),true);a.equal(F.squadVisible(s,'red',q),false);a.equal(s.craft[0],c);
 u.x=210;B.scanCover(s);a.equal(F.squadVisible(s,'red',q),true);
 const tower=s.craft.find(c=>c.id==='tower');tower.status='ready';u.x=tower.x;u.y=tower.y;q.travel={kind:'tower'};
 B.scanCover(s);a.equal(F.has(s,'blue','tower'),true);a.equal(F.squadVisible(s,'red',q),false);
 u.z=1;B.scanCover(s);a.equal(F.squadVisible(s,'red',q),true);
});
