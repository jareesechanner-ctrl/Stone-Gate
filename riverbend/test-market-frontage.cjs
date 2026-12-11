const fs=require('fs'),assert=require('node:assert/strict'),root={};
for(const [,s] of fs.readFileSync('dist/Break-the-Line-Hold-Riverbend.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)){
 new Function('window','module','require',s)(root,undefined,undefined);
 if(root.StoneOrders)break;
}
const B=root.StoneBattle,O=root.StoneOrders,G=root.RiverGeometry,M=root.StoneMap;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const at=(s,id)=>s.squads.find(q=>q.id===id);
function put(q,x,y,node,face){
 const dx=x-q.x,dy=y-q.y;
 Object.assign(q,{x,y,node,z:0,face,wanted:face,travel:null,path:[],orders:[],explicitHold:false,playerUntil:0});
 for(const u of q.units)Object.assign(u,{x:u.x+dx,y:u.y+dy,z:0,angle:face,vx:0,vy:0});
}
function open(){
 const a=O.create({scenario:'assault'});
 O.issue(a,{type:'foundation',action:'enable'});
 O.issue(a,{type:'start'});
 a.state.nextAI=Infinity;
 return a;
}
const game=open(),s=game.state;
s.gates.outer=0;s.gates.inner=150;
for(const t of M.marketStaging.slots){
 assert(!G.obstructed(s,at(s,'pike'),t.x,t.y));
 assert(B.route(s,'lg',t.key,at(s,'pike')).some(e=>e.kind==='outer'));
 assert(B.route(s,'lg',t.key,at(s,'reserve')).some(e=>e.kind==='outer'));
}
assert.equal(B.route(s,'alley','keep',at(s,'reserve')).length,0,'the keep cannot be reached through a closed gate or foot-only route');
s.gates.outer=175;
assert.equal(B.route(s,'lg','marketNorth',at(s,'reserve')).length,0,'the new posts do not bypass the closed outer gate');
s.gates.outer=0;
const lead=at(s,'redgate'),second=at(s,'chief'),bows=at(s,'redbow');
put(lead,529,419,'hold',Math.PI);put(second,488,419,'gw',Math.PI);put(bows,574,425,'yard',Math.PI);
for(const q of [lead,second,bows])assert(B.issueOrder(s,q,{type:'MOVE',params:{key:'hold',x:533,y:419}}));
O.step(game);
assert.equal(B.marketPost(s,lead),null);
const one=B.marketPost(s,second),two=B.marketPost(s,bows);
assert(one&&two&&!one.waiting&&!two.waiting&&one.key!==two.key,'two followers get different real posts');
for(let i=0;i<162;i++)O.step(game);
assert(dist(second,bows)>32,'followers actually hold distinct approaches');
assert(dist(lead,second)>27,'reserve stays off the front center');
const old=s.gatehouse;s.gatehouse=1;assert.equal(B.marketPost(s,second),null,'staging does not override the next objective');
s.gatehouse=old;
const front=at(s,'ward'),res=at(s,'pike'),extra=at(s,'bow');
put(front,532,427,'hold',0);put(res,477,427,'hold',0);put(extra,465,445,'hold',0);
assert(O.issue(game,{type:'guard',squad:res.id,friend:front.id,reinforce:true}));
assert(O.issue(game,{type:'guard',squad:extra.id,friend:front.id,reinforce:true}));
assert.equal(B.marketPost(s,res),null,'reinforce is separate, not an automatic market choice');
const r1=B.reinforcePost(s,res,front),r2=B.reinforcePost(s,extra,front);
assert(r1.x<front.x-30&&r2.x<front.x-30&&dist(r1,r2)>22,'two explicit supports take different places behind');
front.brokenFormation=true;
const rel=[res,extra].map(q=>B.reinforcePost(s,q,front));
assert(rel.filter(x=>x.relief).length===1&&rel.some(x=>x.x>front.x),'only the first reserve fills the open front');
assert(O.issue(game,{type:'move',squad:res.id,x:493,y:377}));
assert.equal(B.marketPost(s,res),null,'a direct relocation keeps its actual destination');
console.log('PASS independent market posts, live movement separation, closed gates, relief order and direct-order priority');
function volley(d,evade){
 const a=open(),s=a.state,q=at(s,'bow'),target=at(s,'redgate'),arrivals=[];
 root.RiverAngleArt={note(projectile,kind,time,data){if(kind==='arrowArrival')arrivals.push({...data,time});}};
 for(const squad of s.squads)for(const u of squad.units)if(squad!==q&&squad!==target||u.i>0)u.hp=0;
 put(q,224,428,'field',0);put(target,224+d,428,'field',Math.PI);
 const u=q.units[0],v=target.units[0];Object.assign(u,{x:224,y:428,cd:0,vx:0});Object.assign(v,{x:224+d,y:428,cd:20,vx:0});
 O.issue(a,{type:'guard',squad:q.id,x:224,y:428});
 const hp=v.hp;
 for(let i=0;i<90&&!s.projectiles.length;i++)O.step(a);
 assert(s.projectiles.length>0,'a real bow launch occurred');
 const arrow=s.projectiles[0];
 if(evade){v.y+=35;target.y+=35;}
 for(let i=0;i<45&&!arrivals.length;i++)O.step(a);
 if(!arrivals.length)for(let i=0;i<45&&!arrivals.length;i++)O.step(a);
 assert(arrivals.length&&Math.abs(arrow.time-arrow.life)<O.TICK+1e-8,'impact resolves on the flight clock');
 assert(evade?hp===v.hp:v.hp<hp,'long shots hit held targets, not those who left the landing point');
 return arrow.life;
}
assert(B.arrowSeconds(35)<.25&&B.arrowSeconds(165)>.69);
const short=volley(42,false),long=volley(162,false);
assert(long>short+.37);volley(162,true);
console.log('PASS genuine flights and damage: short '+short.toFixed(2)+'s, long '+long.toFixed(2)+'s, clean evade');
function shove(formation){
 const a=open(),s=a.state,q=at(s,'ward'),r=at(s,'redgate');
 for(const squad of s.squads)for(const u of squad.units)if(squad!==q&&squad!==r||u.i>0)u.hp=0;
 put(q,216,410,'field',0);put(r,227,410,'field',Math.PI);r.formation=formation;r.moving=false;r.reformUntil=0;
 const u=q.units[0],v=r.units[0];
 Object.assign(u,{x:216,y:410,frontRank:true,cd:20});Object.assign(v,{x:227,y:410,cd:20});
 v.y+=17;assert(!O.issue(a,{type:'shieldPush',squad:q.id}),'no push outside contact');
 v.y-=17;
 assert(O.issue(a,{type:'shieldPush',squad:q.id}),'front contact accepts shield push');
 assert(!O.issue(a,{type:'shieldPush',squad:q.id}),'cannot spam a push');
 const hp=v.hp;
 for(let i=0;i<18;i++)O.step(a);
 assert.equal(v.hp,hp,'a shove does not replace a damage swing');
 return {x:v.x,shoved:v.shovedUntil!==undefined};
}
const loose=shove('line'),pike=shove('pike');
assert(loose.shoved&&loose.x>231&&!pike.shoved,'real displacement against line; braced pikes hold');
console.log('PASS shield push displaces a rival without damage, respects brace and cooldown');
