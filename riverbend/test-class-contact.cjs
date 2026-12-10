const assert=require('node:assert/strict'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
const bundle=fs.readFileSync('dist/index.html','utf8');
let previous;
if(process.env.RIVERBEND_BASELINE_HTML)previous=fs.readFileSync(process.env.RIVERBEND_BASELINE_HTML,'utf8');
else try{previous=execFileSync('git',['show','4bc5b6c:dist/index.html'],{encoding:'utf8',maxBuffer:16*1024*1024,stdio:['ignore','pipe','ignore']});}catch{}
function read(html){
 const root={},doc={currentScript:{src:'http://example.test/short-kings-signatures.js'}};
 class Image{constructor(){this.complete=true;this.naturalWidth=1;}addEventListener(){}}
 const run=s=>new Function('window','Image','document','URL','module','require',s)(root,Image,doc,URL,undefined,undefined);
 for(const name of ['short-kings-atlas.js','longsword-atlas.js','short-kings-signatures.js'])run(fs.readFileSync('dist/'+name,'utf8'));
 for(const [,s] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)){run(s);if(root.StoneOrders)break;}
 run(fs.readFileSync('src/riverbend-angle-art.js','utf8'));
 run(fs.readFileSync('src/riverbend-presentation.js','utf8'));
 run(fs.readFileSync('src/render-rig-motion.js','utf8'));
 return root;
}
const r=read(bundle), prior=previous?read(previous):null, state={time:0};
function fighter(role,team='red',extra={}){
 const u={i:2,hp:18,cd:1,x:0,y:0,z:0,angle:0,disorder:0,...extra},
 q={role,team,face:0,formation:'line',units:[u]};
 return {q,u,at(t){return r.RigMotion.frameFor(q,u,t,0,0,view,{...state,time:t})}};
}
const view={projectVector:(x,y)=>({x,y}),heading:'N',slope:1,skew:0};
const note=(f,kind,t,data)=>r.RiverAngleArt.note(f.u,kind,t,data);
const bow=fighter('archers');
const actualArchers=r.FieldArchers;
r.FieldArchers={aimPose:(u,t)=>u===bow.u&&t<1?{start:.5,until:1,angle:0}:null};
assert.equal(bow.at(.99).phase,2);
note(bow,'hit',.97,{facing:Math.PI});
note(bow,'shot',1,{facing:0});
assert.equal(bow.at(1).phase,3);
assert.equal(bow.at(1.11).phase,4);
assert.equal(bow.at(1.21).phase,5);
const shield=fighter('swords','blue'), stray={}, cover={};
note({u:stray},'shieldedFlight',1);
note({u:stray},'arrowArrival',1.5,{state,landed:false,x:20,y:20,z:0});
assert.notEqual(shield.at(1.5).contact,'block','a ground miss does not animate a defender');
note({u:cover},'shieldedFlight',1);
note({u:cover},'arrowImpact',2,{unit:shield.u,facing:Math.PI});
note(shield,'hit',2,{facing:Math.PI});
assert.equal(shield.at(2).contact,'block');
assert.equal(shield.at(2).dir,0);
const spear=fighter('spears');
assert.equal(spear.at(.8).key,'pikeReady');
note(spear,'strike',1,{facing:0});
assert.equal(spear.at(1).phase,3);assert.equal(spear.at(1.12).phase,4);assert.equal(spear.at(1.25).phase,5);
note(spear,'hit',1.26,{facing:0});
assert.equal(spear.at(1.27).contact,'hit');assert(spear.at(1.27).hitProgress>0);
for(const team of ['red','blue']){
 const hero=fighter('swords',team,{longSword:true});
 const slices=new Set();
 for(let i=0;i<8;i++){
  const angle=i*Math.PI/4,t=2+i*3;
  note(hero,'covered',t,{facing:angle});
  let p=hero.at(t);assert.equal(p.key,'crescent');assert.equal(p.phase,6);slices.add(p.index);
  note(hero,'strike',t+.55,{facing:angle});
  assert.equal(hero.at(t+.55).key,'cut','regular attacks are not the signature');
  hero.u.heroEvent={key:'hero:last-stand',t:t+1.01};
  note(hero,'strike',t+1.01,{facing:angle});
  p=hero.at(t+1.01);assert.equal(p.key,'comet');assert.equal(p.phase,3);slices.add(p.index);
  note(hero,'strike',t+1.7,{facing:angle});
  assert.equal(hero.at(t+1.7).key,'cut','previous signature is not replayed on a new ordinary hit');
 }
 assert.equal(slices.size,16);
}
const arrow={x:10,y:0,tx:90,ty:0};
assert.equal(r.RiverPresentation.flight(arrow,0,11,7,undefined,4.6).x,14.6);
assert.equal(r.RiverPresentation.flight(arrow,1,11,7,undefined,4.6).x,90);
console.log('PASS nock → release → recovery, protected arrow vs miss, pike thrust, recoil, and distinct ordinary/special poses (two teams × eight facings)');

r.FieldArchers=actualArchers;
if(prior){
for(const scenario of ['defense','assault']){
 function replay(root,render){
  const O=root.StoneOrders,game=O.create({scenario});
  assert(O.issue(game,{type:'foundation',action:'enable'}));
  assert(O.issue(game,{type:'start'}));
  let i=0;
  for(;i<3000&&game.state.mode==='battle';i++){
   O.step(game);
   if(render&&i%3===0)for(const q of game.state.squads)for(const u of q.units)
    root.RigMotion.frameFor(q,u,game.state.time,0,0,view,game.state);
  }
  return {i,time:game.state.time,outcome:game.state.outcome,actors:game.state.squads.map(q=>[q.morale,q.integrity,q.ammo,q.orders,q.units.map(u=>[u.hp,u.x,u.y,u.angle,u.cd])]),heroes:game.state.heroEvents,gates:game.state.gates,flights:game.state.projectiles.map(a=>[a.x,a.y,a.tx,a.ty,a.time,a.life,a.amount,a.opp.id,a.v.i])};
 }
 assert.deepEqual(replay(r,true),replay(prior,false),scenario+' baseline unchanged');
}
console.log('PASS Hold and Assault baseline parity, including rendered cues, health, roster positions, hero events and gates');
}else console.log('SKIP prior-build parity: set RIVERBEND_BASELINE_HTML to the tested prior Hold build.');
