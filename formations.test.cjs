const {test}=require('node:test');
const a=require('node:assert/strict');
global.StoneCraft=require('./craft.js');
const F=require('./formations.js');require('./battle.js');
const B=global.StoneBattle, O=require('./orders.js');
const squad=(s,id)=>s.squads.find(v=>v.id===id);
test('all eight drills are selectable by eligible squads; rival has the same role gates',()=>{
 const s=B.fresh(),ward=squad(s,'ward'),pikes=squad(s,'pike'),rival=squad(s,'redgate'),horse=squad(s,'reserve');
 for(const f of ['line','column','guard','testudo','loose'])a.equal(B.formation(s,ward,f),true,f);
 for(const f of ['pike','square'])for(const q of [pikes,rival])a.equal(B.formation(s,q,f),true,f);
 a.equal(B.formation(s,horse,'wedge'),true);
 a.equal(B.formation(s,ward,'wedge'),false);
 a.equal(B.formation(s,rival,'wedge'),false);
 a.equal(B.formation(s,horse,'testudo'),false);
});
test('formation geometry has narrow columns, a triangular wedge, and outward square faces',()=>{
 const s=B.fresh(),p=squad(s,'pike'),h=squad(s,'reserve');
 const line=B.footprint(p); B.formation(s,p,'column');const column=B.footprint(p);
 a.ok(column.width<line.width*.56);a.ok(column.depth>line.depth*1.6);
 B.formation(s,h,'wedge');a.equal(F.local(h,0,14).side,0);a.ok(F.local(h,0,14).forward>F.local(h,2,14).forward);
 B.formation(s,p,'square');
 a.equal(new Set(Array.from({length:p.n},(_,i)=>F.local(p,i,p.n).face)).size,4);
 a.ok(F.get('column').narrow>F.get('line').narrow);
});
test('a reforming or climbing squad cannot claim linked shields or a stationary spear brace',()=>{
 const q={role:'spears',formation:'line'}, s={mode:'battle',time:1};
 F.set(s,q,'testudo');a.equal(F.shield(s,q,false,true,.55),1);
 s.time=3;a.ok(F.shield(s,q,false,true,.55)<.55);
 q.travel={};a.equal(F.shield(s,q,true,true,.55),1);q.travel=null;
 F.set(s,q,'pike');s.time=5;
 a.equal(F.brace(s,q,true),true);a.equal(F.brace(s,q,false),false);
 q.moving=true;a.equal(F.brace(s,q,true),false);
 F.set(s,q,'square');s.time=8;q.moving=false;a.equal(F.brace(s,q,false),true);
});
test('front contact holds a line, exposes live pressure and accepts rally via the replay command',()=>{
 const session=O.create(),s=session.state, b=squad(s,'ward'),r=squad(s,'redgate');
 const alive=[b,r];s.squads=s.squads.filter(q=>alive.includes(q));
 // Freeze the scenario commander for this drill; both sides get ordinary attack orders.
 s.nextAI=Infinity;
 b.x=196;b.y=310;b.node='field';r.x=278;r.y=310;r.node='field';
 for(const q of alive)for(const [i,u] of q.units.entries()){u.x=q.x+(Math.floor(i/7)-1)*7;u.y=q.y+(i%7-3)*7;u.hp=30;}
 O.issue(session,{type:'start'});
 O.issue(session,{type:'command',squad:b.id,target:r.id});
 B.issueOrder(s,r,{type:'ATTACK',params:{target:b.id}});
 let crossed=0,sampled=0,last=1,slipped=false;
 for(let i=0;i<510;i++){
  O.step(session);
  const m=B.clash(s,b);
  if(m){sampled++;last=m.integrity;if(b.x>r.x+6)crossed++;if(b.integrity<.76&&b.units[0].hp>0&&!b.rout){const pre=b.integrity;
    a.equal(O.issue(session,{type:'rally',squad:b.id}),true);a.ok(b.integrity>pre);slipped=true;break;}}
 }
 a.ok(sampled>80,'live pressure should persist through multiple hits');a.equal(crossed,0,'anchors should not slide through each other');a.ok(last<.92,'contact wears the formation');a.ok(slipped,'there should be time to rally the surviving line');
});