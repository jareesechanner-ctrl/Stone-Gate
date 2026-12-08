const {test}=require('node:test'),a=require('node:assert/strict');
global.StoneCraft=require('./craft.js');
require('./battle.js');
const B=global.StoneBattle,T=require('./terrain.js'),M=require('./map-data.js');
test('mounted routes use the wide gate and reject narrow gates, stairs and crossings for either faction',()=>{
 for(const team of ['blue','red']){
  const s=B.fresh(7),c=s.squads.find(q=>q.id==='reserve');c.team=team;
  const foot={...c,role:'swords'};
  s.gates.outer=s.gates.inner=0;
  a.ok(B.route(s,'field','yard',c).some(p=>p.kind==='outer'));
  a.deepEqual(B.route(s,'yard','keep',c),[]);
  a.deepEqual(B.route(s,'yard','nwall',c),[]);
  a.ok(B.route(s,'yard','keep',foot).some(p=>p.kind==='inner'));
  a.ok(B.route(s,'yard','nwall',foot).some(p=>p.kind==='stair'));
  for(const edge of M.edges.filter(e=>['ladder','tower','stair','inner'].includes(e[2])))
   a.equal(T.edgeFits(c,...edge),false);
  s.gates.outer=100;
  a.deepEqual(B.route(s,'field','yard',c),[]);
  if(team==='blue'){
   s.craft.find(c=>c.id==='tower').status='ready';
   a.ok(B.route(s,'field','yard',foot).some(p=>p.kind==='tower'));
  }
 }
});
test('an open gate lets horses enter the yard, but an inner move stays blocked with a useful alternate',()=>{
 const s=B.fresh(8);s.mode='battle';s.nextAI=Infinity;s.gates.outer=s.gates.inner=0;s.gatehouse=1;
 const c=s.squads.find(q=>q.id==='reserve');s.squads=[c];
 a.ok(B.groundOrder(s,c,M.castleX(580),380));
 for(let i=0;i<540;i++)B.step(s,1/60);
 a.ok(c.x>453,'horses entered the courtyard');
 a.ok(B.groundOrder(s,c,M.castleX(920),336));
 let p=B.course(s,c);
 a.equal(p.blocked,true);a.match(p.reason,/Too narrow for cavalry/);a.match(p.alternate[2],/COURTYARD/);
 for(let i=0;i<540;i++)B.step(s,1/60);
 a.ok(c.units.filter(u=>u.hp>0).every(u=>u.x<M.castleX(842)&&u.z===0));
 a.match(B.label(s,c),/Too narrow for cavalry/);
 a.ok(B.groundOrder(s,c,440,345));
 a.match(B.course(s,c).reason,/wall routes/);
 const outside=B.fresh(20),r=outside.squads.find(q=>q.id==='reserve');
 outside.mode='battle';B.groundOrder(outside,r,440,345);
 a.match(B.course(outside,r).alternate[2],/WIDE GATE · CLOSED/);
});
test('charge banks speed only on aligned open ground; pikes and swords have directional protection tradeoffs',()=>{
 const c={role:'cavalry',z:0,x:100,face:0,chargeRun:28};
 a.equal(T.chargeTravel(c,2,0,.03,true),30);
 a.ok(T.chargeTravel(c,0,2,.03,true)<28);
 c.x=600;a.equal(T.chargeTravel(c,2,0,.03,true),0);
 const p={role:'spears',formation:'pike'};
 a.ok(T.turnScale(p)<1);a.equal(T.sideDamage(p,true),1);a.ok(T.sideDamage(p,false)>1);
 p.moving=true;a.equal(T.sideDamage(p,false),1);a.equal(T.turnScale(p),1);
 const z={role:'swords',formation:'line'},u={z:0,x:150};
 a.ok(T.openSwordDamage(z,u,false)>1);
 z.formation='guard';a.equal(T.openSwordDamage(z,u,true),1);
 a.equal(T.openSwordDamage(z,{...u,x:560},false),1);
});
test('same-level friendly screening holds real arrows without consuming ammo; a cleared lane lets them fire',()=>{
 const s=B.fresh(19);s.mode='battle';s.nextAI=Infinity;
 const bow=s.squads.find(q=>q.id==='bow'),line=s.squads.find(q=>q.id==='ward'),enemy=s.squads.find(q=>q.id==='chief');
 s.squads=[bow,line,enemy];
 const stand=(q,x,n,f)=>{Object.assign(q,{x,y:300,z:0,node:'field',face:f,formation:'line'});q.units.forEach((u,i)=>Object.assign(u,{x:i===1?x+8:x,y:300,hp:i<n?18:0,angle:f,z:0,cd:0}));};
 stand(bow,135,1,0);stand(line,154,2,0);stand(enemy,225,1,Math.PI);
 a.ok(B.hold(s,line,0));const ammo=bow.ammo;
 B.step(s,1/60);a.equal(bow.ammo,ammo);a.equal(s.projectiles.length,0);
 a.match(B.label(s,bow),/friendly troops/);
 const allies=line.units.map(u=>({q:line,u}));a.equal(T.screened(bow.units[0],{...enemy.units[0],z:1},allies,'blue'),false);
 for(const u of line.units)u.hp=0;
 for(let i=0;i<22;i++)B.step(s,1/60);
 a.ok(bow.ammo<ammo);
});
