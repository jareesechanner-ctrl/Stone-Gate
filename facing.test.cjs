// M1 frontage and facing: a flank works because the soldiers there cannot answer it, and
// soldiers neither walk through walls nor pile up in narrow places.
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.StoneCraft=require('./craft.js');
require('./battle.js');
const B=global.StoneBattle,O=require('./orders.js'),M=require('./map-data.js');

function battle(...reds){
 const session=O.create(),s=session.state;
 O.issue(session,{type:'start'});
 s.nextAI=Infinity;   // the defenders hold still unless a test moves them
 for(const q of s.squads)if(q.team==='red'&&!reds.includes(q.id))for(const u of q.units)u.hp=0;
 const squad=id=>s.squads.find(q=>q.id===id);
 const order=(type,id,detail)=>O.issue(session,{type,squad:id,...detail});
 const run=(seconds,each)=>{for(let i=0;i<seconds*60;i++){O.step(session);each?.();}};
 return {session,s,squad,order,run};
}
function place(q,node,x,y,face){
 Object.assign(q,{node,x,y,face});
 q.units.forEach((u,i)=>{u.x=x+(i%3)*.1;u.y=y+i*.1;u.angle=face;});
}
const living=q=>q.units.filter(u=>u.hp>0);
const turned=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
/** One soldier of each side, face to face or back to front, for a single exchange. */
function pair({victimFaces,guard=false}){
 const b=battle('redgate'),mine=b.squad('pike'),theirs=b.squad('redgate');
 for(const q of [mine,theirs])q.units.forEach((u,i)=>{if(i)u.hp=0;});
 place(mine,'field',200,300,0);place(theirs,'field',208,300,victimFaces);
 for(const [q,x] of [[mine,200],[theirs,208]])Object.assign(q.units[0],{x,y:300,cd:0,hp:1000});
 if(guard)theirs.formation='guard';
 return {...b,me:mine.units[0],them:theirs.units[0],mine,theirs};
}

test('a squad wheels toward its facing at a limited rate',()=>{
 const b=battle('redbow'),pike=b.squad('pike');
 b.order('face','pike',{angle:Math.PI});
 b.run(.5);
 assert.ok(turned(pike.face,0)>.8&&turned(pike.face,Math.PI)>.8,'half way round after half a second');
 assert.match(B.label(b.s,pike),/^Turning/);
 b.run(1.5);
 assert.ok(turned(pike.face,Math.PI)<.05);
});
test('a soldier struck from behind cannot answer until turned',()=>{
 const b=pair({victimFaces:0});        // their back is to my soldier
 b.run(.15);
 assert.ok(b.me.hp===1000&&b.them.hp<1000,'a free blow');
 b.run(2);
 assert.ok(b.me.hp<1000,'then they turn and fight');
 const front=pair({victimFaces:Math.PI});
 front.run(.15);
 assert.ok(front.me.hp<1000&&front.them.hp<1000,'face to face both strike at once');
});
test('shields cover only the front',()=>{
 const wound=(victimFaces,guard)=>{const b=pair({victimFaces,guard});b.run(.05);return 1000-b.them.hp;};
 assert.ok(wound(Math.PI,true)<wound(Math.PI,false),'guard turns a frontal blow');
 assert.equal(wound(0,true),wound(0,false),'guard does nothing for a blow in the back');
});
test('a flanking blow keeps the side bonus and has a faster opening windup',()=>{
 const wound=squadFace=>{const b=pair({victimFaces:Math.PI});b.theirs.face=squadFace;b.theirs.pinnedAt=b.s.time+9;b.run(.05);return 1000-b.them.hp;};
 const front=wound(Math.PI);
 for(const [name,face] of [['side',Math.PI/2],['rear',0]])assert.ok(Math.abs(wound(face)-front*1.5*.76/.58)<1e-9,name+' blow');
});
test('a blow from the side or rear disorders, and shows as Flanked',()=>{
 const b=pair({victimFaces:Math.PI/2});
 b.run(.1);
 assert.ok(b.them.disorder>b.s.time);
 const front=pair({victimFaces:Math.PI});
 front.run(.1);
 assert.ok(!(front.them.disorder>front.s.time));
 const crowd=battle('redgate'),theirs=crowd.squad('redgate');
 theirs.units.forEach(u=>{u.disorder=crowd.s.time+5;});
 assert.equal(B.condition(crowd.s,theirs),'flanked');
});
test('a squad engaged to its front cannot wheel',()=>{
 const b=battle('redgate'),pike=b.squad('pike'),theirs=b.squad('redgate');
 place(pike,'field',200,300,0);place(theirs,'field',222,300,Math.PI);
 b.order('command','pike',{target:'redgate'});
 b.run(1.5);
 const held=pike.face;
 b.order('face','pike',{angle:Math.PI});
 b.run(.7);
 assert.ok(turned(pike.face,held)<.05,'face moved while engaged');
});
const within=(u,r)=>u.x>r.x0+.01&&u.x<r.x1-.01&&u.y>r.y0+.01&&u.y<r.y1-.01;
const inWall=(s,q,u)=>u.z===0&&!q.travel&&M.walls.some(w=>within(u,w)&&!(w.gate&&(s.gates[w.gate]<=0||w.gate==='inner'&&q.team==='red'&&s.fallBack)));
test('no soldier is ever inside a wall',()=>{
 const b=battle('redbow');
 b.s.gates.outer=0;b.s.gates.inner=0;
 const trips=[['pike','keep'],['ward','gatehouse'],['vane','keep'],['reserve','gatehouse'],['bow','inner']];
 for(const [id,target] of trips)b.order('command',id,{target});
 let bad=null;
 b.run(22,()=>{for(const q of b.s.squads)for(const u of living(q))if(!bad&&inWall(b.s,q,u))bad=q.id+' at '+u.x.toFixed()+','+u.y.toFixed()+' t='+b.s.time.toFixed(1);});
 assert.equal(bad,null);
 for(const id of ['pike','ward','vane','reserve','bow'])assert.ok(living(b.squad(id)).every(u=>u.x>453),id+' got through the gate');
});
test('soldiers queue through a gate without bunching',()=>{
 const b=battle('redbow'),pike=b.squad('pike'),ward=b.squad('ward');
 b.s.gates.outer=0;
 b.order('command','pike',{target:'gatehouse'});b.order('command','ward',{target:'gatehouse'});
 let worst=Infinity;
 b.run(14,()=>{
  const near=[...living(pike),...living(ward)].filter(u=>u.x>380&&u.x<480);
  for(let i=0;i<near.length;i++)for(let j=i+1;j<near.length;j++)worst=Math.min(worst,Math.hypot(near[i].x-near[j].x,near[i].y-near[j].y));
 });
 assert.ok(worst>2.5,'two soldiers stood '+worst.toFixed(2)+' apart');
});
test('a move with a facing ends turned that way',()=>{
 const b=battle('redbow'),pike=b.squad('pike');
 b.order('move','pike',{x:280,y:300,face:Math.PI/2});
 b.run(6);
 assert.ok(turned(pike.face,Math.PI/2)<.05);
});
