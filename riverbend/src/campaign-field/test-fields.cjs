'use strict';
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const here=__dirname;
const {execFileSync}=require('node:child_process'), os=require('node:os');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'riverbend-fields-'));
execFileSync('python3',[path.join(here,'build-field.py'),temp]);
const engine=fs.readFileSync(path.join(temp,'engine.js'),'utf8').split('/* Authored Short Kings rigs')[0];
fs.rmSync(temp,{recursive:true,force:true});
function load(id){
 const root={location:{search:'?map='+id},URLSearchParams,RiverWar:require('../campaign/war/state.js')};
 for(const script of [fs.readFileSync(path.join(here,'maps.js'),'utf8'),engine,fs.readFileSync(path.join(here,'succession.js'),'utf8'),fs.readFileSync(path.join(here,'game.js'),'utf8')])
  new Function('window','module','require',script)(root,undefined,undefined);
 return root;
}
for(const id of ['millbrook','oakenshield','frostcrag','ashenford']){
 const {CampaignField:A,CampaignTerrain:T,RiverGeometry:G}=load(id);
 const g=A.make('cautious'), s=g.s, foot=s.squads[0],goal=g.goals[0];
 const charter=A.make('cautious','charter');
 assert.equal(charter.limit,g.limit+18);assert.equal(charter.s.squads.find(q=>q.id==='blue-pikes').units.length,7);
 assert.equal(charter.s.squads.find(q=>q.id==='red-pikes').units.length,6);
 assert.equal(s.squads.length,8);
 assert(s.squads.every(q=>q.units.length>=5&&q.units.length<=8));
 assert(s.squads.every(q=>q.units.every(u=>T.media(q,u.x,u.y))),'all initial soldier positions accessible');
 const from={...foot};
 assert(A.issue(g,foot.id,'Move',goal.pt),'able to route to map objective: '+id);
 g.mode='running';
 for(let i=0;i<45*17;i++)A.next(g,1/45);
 assert(Math.hypot(from.x-foot.x,from.y-foot.y)>30,'real movement on map');
 const red=s.squads.filter(q=>q.team==='red');
 assert(red.some(q=>q.aiPlan||q.contactRead?.engaged),'active rival reacts to the objective');
 // Refuse terrain impossible for the unit, even when ordered directly.
 const impossible={millbrook:[791,515],oakenshield:[53,129],frostcrag:[1190,606],ashenford:[822,525]}[id];
 assert(!A.issue(g,foot.id,'Move',T.p(impossible)));
 if(id==='ashenford'){assert.equal(g.goals.length,2);assert.equal(T.media(s.squads[3],...([908*.75,274*.75])),false,'painted rubble throat excludes cavalry');}
 if(id==='millbrook'){const a=T.p([426,545]), b=T.p([926,475]);assert(!T.direct(foot,a,b));assert(T.path(foot,a,b)?.length>1,'path bends to the bridge instead of crossing below it');}
 if(id==='oakenshield'){
  assert(T.cover(405*.75,153*.75),'brush pockets activate actual concealment');
  const u={...T.p([1066,484]),hp:18},b={x:u.x-80,y:u.y,hp:18},blue={team:'blue',units:[b]},red={team:'red',units:[u]};
  const state={squads:[blue,red],playerTeam:'blue'};
  assert(!G.visible(state,red,u),'baseline does not see through this brush at 80 units');
  const rivalBaseline=G.visible(state,blue,b,'red');
  state.campaignPrep='guides';
  assert(G.visible(state,red,u),'guides now see the same opponent');
  assert.equal(G.visible(state,blue,b,'red'),rivalBaseline,'red visibility does not inherit the campaign guides');
  assert(!G.reach(state,b,u,true),'guides do not permit arrows through brush from beyond ordinary range');
 }
 if(id==='frostcrag')assert(T.pace({x:392*.75,y:524*.75})>.90&&T.pace({x:530*.75,y:510*.75})<.85,'snow slows shoulder movement vs the stone road');
 const g2=A.make('aggressive');g2.mode='running'; A.next(g2,1/45);A.withdraw(g2);
 assert.equal(g2.done.outcome,'lost');
 const g3=A.make();g3.mode='running';
 // Native ground result from the objective plus true occupancy; remove rival pressure for this fixed scenario.
 g3.s.squads.filter(q=>q.team==='red').forEach(q=>q.units.forEach(u=>u.hp=0));
 for(const [j,z] of g3.goals.entries()){
  const company=g3.s.squads[0];assert(A.issue(g3,company.id,'Move',z.pt));
  for(let n=0;n<45*100&&!g3.done&&g3.objective===j;n++)A.next(g3,1/45);
 }
 assert.equal(g3.done?.outcome,'won','native movement can satisfy every victory objective');
 assert.equal(g3.done.objectives.total,g3.done.objectives.stages);assert.equal(g3.done.objectives.bestHoldSeconds,g3.goals.at(-1).hold);
 console.log('PASS',id,'terrain, native move/combat loop, adaptive rivals, objective and retreat');
}
const receipt=require('./receipt.js');
const storage=new Map();storage.getItem=k=>storage.has(k)?storage.get(k):null;storage.setItem=(k,v)=>storage.set(k,v);
const run='campaign-verify-0123',chapter='riverbend.campaign.chapter-one.v1',result='riverbend.campaign.result.'+run;
const data={outcome:'won',elapsedSeconds:10,reason:'Tested',objectives:{stages:1,total:1}};
assert.equal(receipt.save(storage,run,'oakenshield',data),'trial');
storage.setItem(chapter,JSON.stringify({version:1,records:[],pending:{runId:run,map:'oakenshield',prep:'guides',stance:'cautious'}}));
assert.equal(receipt.save(storage,'short','oakenshield',data),'trial');
assert.equal(receipt.save(storage,run,'millbrook',data),'trial');
assert.equal(receipt.active(storage,run,'oakenshield').prep,'guides');
assert.equal(receipt.save(storage,run,'oakenshield',data),'saved');
assert.equal(receipt.save(storage,run,'oakenshield',{...data,outcome:'lost'}),'existing');
assert.equal(JSON.parse(storage.getItem(result)).outcome,'won');
assert.equal(JSON.parse(storage.getItem(result)).objectives.total,1);
storage.setItem(chapter,JSON.stringify({version:1,records:[{runId:run}],pending:{runId:run,map:'oakenshield'}}));
assert.equal(receipt.save(storage,run,'oakenshield',data),'trial');
console.log('PASS standalone trials cannot report; active route records once and preserves first outcome');
function noEnemies(m){m.s.squads.filter(q=>q.team==='red').forEach(q=>q.units.forEach(u=>u.hp=0));m.mode='running';}
function put(q,p){q.x=p.x;q.y=p.y;for(const u of q.units){u.x=p.x;u.y=p.y;}}
function toNext(A,m,seconds,stop){for(let i=0;i<45*seconds&&!m.done&&!stop?.();i++)A.next(m,1/45);}
{
 const {CampaignField:A,SuccessionField:X}=load('oakenshield');
 const m=A.make('cautious','guides',{chapter:'succession',hero:'mara',investment:'train'});
 const front=m.s.squads[0],pike=m.s.squads[1],foe=m.s.squads[4],x=m.special;
 assert.equal(m.special.type,'linked');assert.equal(front.units[0].name,'Mara');
 assert.equal(X.benefits.casualty(pike),.75);assert.equal(X.benefits.casualty(foe),1);
 m.s.time=3;assert.equal(X.benefits.guard(front,m.s,true),.8);assert.equal(X.benefits.guard(front,m.s,false),1);
 front.units[0].hp=0;assert.equal(X.benefits.guard(front,m.s,true),1);front.units[0].hp=25;
 assert(X.priorities(m,[],m.s.squads.slice(4)).size>=3,'opposition reserves cover approach zones separately');
 noEnemies(m);
 assert(A.issue(m,front.id,'Move',x.zones[0].pt));
 toNext(A,m,18);assert(!m.done&&m.progress===0,'crossroads alone is insufficient');
 assert(A.issue(m,pike.id,'Move',x.zones[1].pt));
 toNext(A,m,30);assert.equal(m.done?.outcome,'won');assert(m.done.objectives.peakLinkedZones>=2);
 const ch1=A.make('cautious','',{hero:'mara',investment:'train'});assert(!ch1.special&&!ch1.s.squads[0].fieldHero);
}
{
 const {CampaignField:A,SuccessionField:X}=load('millbrook');
 const m=A.make('cautious','',{chapter:'claim',hero:'edwin',investment:'hire'}),x=m.special,front=m.s.squads[0],foe=m.s.squads[4],bow=m.s.squads[2];
 assert.equal(x.type,'escort');assert.equal(bow.n,7);
 assert.equal(X.benefits.recovery(front,{time:1},false),.82);
 assert.equal(X.benefits.recovery(front,{time:12},false),.82);
 assert.equal(X.benefits.recovery(front,{time:14},false),1);
 const river=x.road[3];put(front,river);put(foe,river);Object.assign(x.wagon,{...river,i:4,status:'Escorted'});
 const before=x.wagon.distance;X.update(m,1,[front],[foe],()=>{});
 assert.equal(x.wagon.distance,before);assert.equal(x.wagon.stops,1);
 const fresh=A.make('cautious','',{chapter:'claim'});noEnemies(fresh);
 const escort=fresh.s.squads[0];
 assert(A.issue(fresh,escort.id,'Escort caravan'));
 toNext(A,fresh,120);
 assert.equal(fresh.done?.outcome,'won','native foot squad can actually escort slowly across the bridge');
 assert.equal(fresh.done.objectives.wagonPercent,100);
}
{
 const {CampaignField:A,SuccessionField:X}=load('ashenford'),m=A.make('cautious','',{chapter:'succession'}),pike=m.s.squads[1],horse=m.s.squads[3];
 noEnemies(m);
 assert(A.issue(m,pike.id,'Move',m.goals[0].pt));
 toNext(A,m,35,()=>m.objective>0);
 assert.equal(m.objective,1);
 put(horse,m.goals[1].pt);X.update(m,20,[horse],[],()=>{});
 assert.equal(m.objective,1,'cavalry cannot pick up the dispatch even at the packet');
 assert(A.issue(m,pike.id,'Move',m.goals[1].pt));
 toNext(A,m,50,()=>m.objective>1);
 assert.equal(m.special.dispatch.pickup?.q,pike.id);
 assert(A.issue(m,pike.id,'Move',m.goals[2].pt));
 toNext(A,m,50);assert.equal(m.done?.outcome,'won','native infantry pickup can be brought back across canyon bridge');
 assert.equal(m.done.objectives.dispatchExtracted,true);
}
console.log('PASS Succession and Claim only: native linked control, escorted wagon, foot pickup/extraction; announced hero and investment modifiers');
{
 const {CampaignField:A,CampaignFieldBow:Y,FieldArchers,CampaignTerrain:T}=load('oakenshield');
 const game=A.make('cautious',''),q=game.s.squads.find(a=>a.id==='blue-bows'),target=game.s.squads.find(a=>a.id==='red-line');
 game.mode='running';game.nextAI=Infinity;
 const aim=T.p([513,438]),foe=T.p([620,438]);
 const park=(a,p,face)=>{
  put(a,p);a.face=a.wanted=face;a.orders[0].base=face;a.orders[0].params.facing=face;
  for(const [i,u] of a.units.entries()){u.y+=(i-(a.n-1)/2)*5;u.cd=0;u.angle=face;}
 };
 park(q,aim,0);park(target,foe,Math.PI);
 for(const a of game.s.squads.filter(a=>a!==q&&a!==target)){const p=T.p(a.team==='blue'?[312,575]:[1114,270]);put(a,p);}
 assert.equal(A.unitActions().archers.length,3);
 const ammo=q.ammo;
 assert(A.issue(game,q.id,'skill',{name:'archer-aim'}));
 assert.equal(Y.read(game,q).title,'Aimed fire');
 A.next(game,1/45);
 assert(q.units.some(u=>FieldArchers.aimPose(u,game.s.time)),'aim option actually draws and delays a shot');
 assert.equal(q.ammo,ammo);
 toNext(A,game,1);
 assert(q.ammo<ammo,'aimed fire actually launches native arrows');
 for(const u of q.units)u.cd=0;
 assert(A.issue(game,q.id,'skill',{name:'archer-volley'}));
 assert(Y.read(game,q).busy);
 toNext(A,game,3);
 assert(q.bowVolleyAgain>game.s.time,'volley fires and activates its real cooldown');
 const before={x:q.x,y:q.y};
 park(target,{x:q.x+36,y:q.y},Math.PI);
 assert(A.issue(game,q.id,'skill',{name:'archer-skirmish'}));
 toNext(A,game,2);
 assert(q.archerFallAgain>game.s.time&&Math.hypot(q.x-before.x,q.y-before.y)>8,'skirmish mode executes fallback');
}
console.log('PASS Aimed Fire draws and fires, Volley waits and fires, and Skirmish gives ground');
{
 const {CampaignField:A,CampaignFieldBow:Y,CampaignTerrain:T}=load('oakenshield');
 const m=A.make(),get=id=>m.s.squads.find(q=>q.id===id);
 const bow=get('blue-bows'), ally=get('blue-line'), near=get('red-line'), other=get('red-pikes');
 m.mode='running';m.nextAI=Infinity;
 const park=(q,x,y)=>{
  put(q,T.p([x,y]));q.face=q.wanted=0;q.orders[0].params.facing=0;
  for(const [i,u] of q.units.entries()){u.y+=(i-(q.n-1)/2)*5;u.angle=0;u.cd=0;}
 };
 park(bow,513,438);park(ally,565,468);park(near,620,438);park(other,351,438);
 for(const q of m.s.squads.filter(q=>![bow,ally,near,other].includes(q)))park(q,q.team==='blue'?307:1110,q.team==='blue'?572:279);
 assert(!A.issue(m,bow.id,'Cover squad',{target:near.id}),'cannot cover an enemy');
 assert(A.issue(m,bow.id,'Cover squad',{target:ally.id}));
 assert.equal(A.coverTarget(m,bow),ally);
 assert(Y.allows(m.s,bow,bow.units[0],{q:near,u:near.units[0]}));
 assert(!Y.allows(m.s,bow,bow.units[0],{q:other,u:other.units[0]}));
 const ammo=bow.ammo;
 toNext(A,m,1.25);
 assert(bow.ammo<ammo,'cover fire spends real arrows');
 const x=bow.x;
 park(ally,690,468);
 toNext(A,m,2.3);
 assert(bow.x>x+5,'bow squad follows its assigned friend');
 assert(A.issue(m,bow.id,'Hold'));assert.equal(bow.fieldCover,null);
 assert(A.issue(m,bow.id,'Cover squad',{target:ally.id}));
 for(const u of ally.units)u.hp=0;
 A.next(m,1/45);
 assert.equal(bow.fieldCover,null,'invalid cover ends without chasing');
 console.log('PASS cover squad: valid targets, restricted live fire, following and cancellation');
}
{
 const {CampaignField:A,CampaignTerrain:T,StoneBattle:B}=load('oakenshield');
 const m=A.make(), q=m.s.squads.find(a=>a.id==='blue-line'),p=m.s.squads.find(a=>a.id==='blue-pikes'),bow=m.s.squads.find(a=>a.id==='blue-bows');
 m.mode='running';m.nextAI=Infinity;
 for(const e of m.s.squads.filter(a=>a.team==='red'))put(e,T.p([1120,275]));
 put(q,T.p([458,398]));put(p,T.p([458,455]));put(bow,T.p([402,439]));
 assert(A.issue(m,bow.id,'Cover squad',{target:q.id}));
 assert(A.groupMove(m,[q.id,p.id],T.p([660,426])));
 const order=q.fieldGroup;
 assert.equal(order,p.fieldGroup);assert(!order.serial);
 assert.equal(q.orders[0].params.pace,Math.min(B.pace(p),B.pace(q)));
 assert(q.follow.goal.y!==p.follow.goal.y,'parallel squad destinations never stack');
 const x=q.x;
 toNext(A,m,1.25);assert(q.x>x+4);assert.equal(A.coverTarget(m,bow),q);
 assert(A.issue(m,p.id,'Regroup here',T.p([404,477])));
 assert.equal(p.fieldGroup,null);assert.equal(q.fieldGroup,order,'pulling one squad out leaves the others moving');
 assert.equal(p.orders[0].type,'RETREAT');toNext(A,m,8);
 assert(!p.fieldRegroup&&p.orders[0].type==='HOLD','retreat ends with reform at the chosen point');
 const route=[T.p([411,520]),T.p([480,533]),T.p([545,509])];
 assert(A.issue(m,p.id,'Waypoints',{points:route}));
 for(const pt of route)assert(p.follow.path.some(x=>x.x===pt.x&&x.y===pt.y));
 assert(!A.issue(m,p.id,'Waypoints',{points:[T.p([-500,520])]}));
 assert.equal(p.follow.goal,route.at(-1),'an invalid draft leaves the committed route intact');
}
{
 const {CampaignField:A,CampaignTerrain:T}=load('millbrook');
 const m=A.make(), q=m.s.squads.find(a=>a.id==='blue-line'),p=m.s.squads.find(a=>a.id==='blue-pikes');
 m.mode='running';m.nextAI=Infinity;
 for(const e of m.s.squads.filter(a=>a.team==='red'))put(e,T.p([1180,220]));
 put(q,T.p([408,546]));put(p,T.p([382,570]));
 assert(A.groupMove(m,[q.id,p.id],T.p([942,515])));
 const group=q.fieldGroup;assert(group.serial,'narrow route uses a queue');
 const [first,second]=group.rows;
 assert(first.started&&!second.started);assert.equal(second.q.orders[0].type,'HOLD');
 toNext(A,m,55,()=>second.started);
 assert(first.done&&second.started,'second squad is released once the crossing is clear');
}
console.log('PASS group pace and spacing, queued crossing, independent regroup, and three-point route validation');


{
 const {CampaignField:A,CampaignDiscipline:D,StoneConfig:C,StoneForm:F}=load('millbrook');
 const roster=[{slot:'line:0',name:'Alis',state:'wounded'},{slot:'line:1',name:'Ivo',state:'dead'},
  {slot:'line:2',name:'Rowan',state:'ready'},{slot:'pikes:6',name:'Contract Tamsin',state:'dead'},
  {slot:'bows:6',name:'Contract Rafe',state:'ready'}];
 const active={chapter:'succession',hero:'edwin',investment:'hire',company:{roster,trust:4,drill:5}};
 const m=A.make('cautious','charter',active),s=m.s, line=s.squads[0],q=s.squads[1],bows=s.squads[2],red=s.squads[4];
 assert.deepEqual(line.units.map(u=>u.i),[2,3,4,5,6,7]);
 assert.equal(line.units[0].name,'Rowan','do not give a surviving soldier the absent officer identity');
 assert(!m.heroActive&&!line.fieldHero);
 assert(!q.units.some(u=>u.i===6),'a repeat charter may not respawn a fallen contractor');
 assert.equal(bows.units.length,7);assert.equal(bows.units.at(-1).name,'Contract Rafe');
 assert.equal(red.units.length,8);assert.equal(D.casualty(q),.9);assert.equal(D.settle(q),.8);assert.equal(D.casualty(red),1);
 assert(F.set(s,q,'guard'));assert(Math.abs(q.reformUntil-F.get('guard').settle*.8)<.00001,'actual formation settlement uses camp drill');
 assert.equal(D.settle(red),1);
 m.mode='running';m.nextAI=Infinity;
 const one=q.units.at(-1),two=q.units.at(-2), healthy=q.units[0],morale=q.morale;
 const shot=(v,amount)=>({x:v.x-10,y:v.y,tx:v.x,ty:v.y,time:0,life:.001,v,opp:q,wind:false,amount});
 s.projectiles.push(shot(one,one.hp*.7),shot(two,two.hp+2));A.next(m,1/45);
 assert(one.hp>0&&one.hp<one.fieldMaxHp*.4);assert.equal(two.hp,0);
 assert(Math.abs(q.morale-(morale-C.morale.soldierLost*.9))<.001,'actual native casualty uses camp trust');
 assert(healthy.hp>healthy.fieldMaxHp*.4);
 A.withdraw(m);
 assert.deepEqual(m.done.personnel.find(p=>p.slot===one.companySlot),{slot:one.companySlot,name:one.name,state:'wounded'});
 assert.equal(m.done.personnel.find(p=>p.slot===two.companySlot).state,'dead');
 assert.equal(m.done.personnel.find(p=>p.slot===healthy.companySlot).state,'ready');
 assert(!m.done.personnel.some(p=>['line:0','line:1','pikes:6'].includes(p.slot)),'absent figures not rewritten');
 assert.equal(m.done.personnel.length,new Set(m.done.personnel.map(p=>p.slot)).size);
 assert.equal(m.done.casualties.company,1);
 const Camp=require('../campaign/camp/company.js');
 const fled=Camp.fresh(8);
 const fieldRoster=new Map(m.done.personnel.map(p=>[p.slot,p]));
 fled.roster=fled.roster.map(p=>fieldRoster.has(p.slot)?{...p,name:fieldRoster.get(p.slot).name}:p);
 const report={...m.done,map:'millbrook',runId:'native-wounds-0001'};
 const medical=Camp.filed(fled,report);
 for(const u of [one,two]){
  const row=medical.roster.find(p=>p.slot===u.companySlot);
  assert.equal(row.state,'wounded','both native injuries are survivable in campaign');
  assert.equal(row.injuryStreak,1);
 }

 const later=A.make('cautious','',{chapter:'claim',hero:'mara',company:{roster:roster.map(p=>p.slot==='line:0'?{...p,state:'ready'}:p),trust:0,drill:0}});
 assert.equal(later.s.squads[0].units[0].name,'Alis','healing restores the same officer and name');
 assert.equal(later.s.squads[0].fieldHero,'mara');assert.equal(later.s.squads[2].units.at(-1).name,'Contract Rafe','ready hire persists without a second payment');
 const standalone=A.make();standalone.mode='running';A.next(standalone,1/45);A.withdraw(standalone);
 assert(!Object.hasOwn(standalone.done,'personnel'),'standalone never reports campaign injuries');
 const all=standalone.s.squads.filter(q=>q.team==='blue').flatMap(q=>q.units.map(u=>({slot:u.companySlot,name:u.name,state:'dead'})));
 const unavailable=A.make('cautious','',{chapter:'claim',company:{roster:all}});
 assert.equal(A.available(unavailable.s,'blue').length,0);
 assert(unavailable.s.squads.filter(q=>q.team==='red').every(q=>q.units.length>=5));
}
console.log('PASS actual native hits create wound/death receipts; muster, drill/trust and persistent contracts respect slot identity');

{
 const Camp=require('../campaign/camp/company.js');
 const rows=Camp.view(Camp.fresh(12)).people;
 const orders={contract:{escort:true,terms:'staged',disposition:[{slot:'pikes:0',name:'Nessa',order:'reserve'},{slot:'bows:0',name:'Isel',order:'camp'}]},company:{roster:rows,trust:0,drill:0}};
 const {CampaignField:A,CampaignTerrain:T}=load('millbrook');
 const m=A.make('cautious','',orders),pikes=m.s.squads.find(q=>q.id==='blue-pikes');
 assert.equal(m.special.type,'escort');
 assert.equal(pikes.fieldDeputy.name,'Kite');
 assert(!pikes.units.some(u=>u.name==='Nessa'));
 assert(!A.commit(m,'pikes:0'),'reserve stays behind until battle begins');
 m.mode='running';m.nextAI=Infinity;
 const spawn=m.reserves[0].spawn;
 assert(A.commit(m,'pikes:0'));assert(!A.commit(m,'pikes:0'),'no duplicated reserve');
 const rider=pikes.units.find(u=>u.name==='Nessa');assert(rider);
 assert(Math.hypot(rider.x-spawn.x,rider.y-spawn.y)<=21&&T.media(pikes,rider.x,rider.y));
 assert(m.battleNotes.some(n=>n.text.includes('Nessa entered')));
 A.next(m,1/45);A.withdraw(m);
 assert(m.done.personnel.some(p=>p.name==='Nessa'));assert(!m.done.personnel.some(p=>p.name==='Isel'));
 const quiet=A.make('cautious','',orders);quiet.mode='running';A.withdraw(quiet);
 assert(!quiet.done.personnel.some(p=>['Nessa','Isel'].includes(p.name)));
 console.log('PASS real escort keeps reserves off field, commits once at muster, and files only actual deployments');
}

{
 const Camp=require('../campaign/camp/company.js');
 const rows=Camp.view(Camp.fresh(12)).people.map(p=>p.slot==='line:7'?{...p,state:'wounded'}:p);
 const {CampaignField:A}=load('briar');
 const m=A.make('cautious','',{side:true,company:{roster:rows}});
 const q=m.s.squads.find(q=>q.id==='blue-line');
 assert(!A.muster(m,q.id).some(p=>p.id==='line:7'),'wounded soldiers stay unavailable');
 assert.equal(A.assignMuster(m,q.id,'line:0','camp'),null);
 assert.equal(q.fieldDeputy.name,'Sera');
 assert.equal(A.assignMuster(m,q.id,'line:1','reserve'),null);
 assert.match(A.assignMuster(m,q.id,'line:2','reserve'),/Only one reserve/);
 for(const i of [2,3,4])assert.equal(A.assignMuster(m,q.id,'line:'+i,'camp'),null);
 assert.match(A.assignMuster(m,q.id,'line:5','camp'),/at least 2/);
 assert.equal(q.units.length,2);
 m.mode='running';assert.match(A.assignMuster(m,q.id,'line:0','field'),/locked/);
 assert(A.commit(m,'line:1')); A.withdraw(m);
 assert(m.done.personnel.some(p=>p.slot==='line:1'));
 assert(!m.done.personnel.some(p=>['line:0','line:7'].includes(p.slot)));
 console.log('PASS editable opening muster: live deployment, availability, limits and filed roster');
}

for(const mode of ['desert','turn']){
 const {CampaignField:A}=load('ashenford');
 const company={roster:[
  ...Array.from({length:6},(_,j)=>({slot:'bows:'+j,name:'Bow '+j,state:'ready'})),
  {slot:'horse:0',name:'Tarin',state:'ready'}
 ]};
 const betrayal={mode,rival:'Sable',members:company.roster.filter(p=>p.slot.startsWith('bows:'))};
 const game=A.make('cautious','',{chapter:'succession',company,betrayal});
 const squad=game.s.squads.find(q=>q.id==='blue-bows');
 assert.equal(squad.units.length,6);
 game.mode='running';
 for(let j=0;j<45*4;j++)A.next(game,1/45);
 assert.equal(squad.units.length,0);
 assert.equal(game.s.squads.filter(q=>q.id==='red-turncoat-bows').length,mode==='turn'?1:0);
 if(mode==='turn')assert.equal(game.s.squads.find(q=>q.id==='red-turncoat-bows').team,'red');
 assert.equal(A.issue(game,'blue-bows','Hold'),false);
 A.withdraw(game);
 assert.equal(game.done.betrayal.mode,mode);
 assert(!game.done.personnel.some(p=>p.slot.startsWith('bows:')));
}
const absent=load('oakenshield').CampaignField.make('cautious','',{chapter:'succession',company:{roster:[],departedRoles:['bows']},investment:'hire'});
assert.equal(absent.s.squads.find(q=>q.id==='blue-bows').n,0);
console.log('Betrayal changes the live roster, never counts as fallen, no phantom replacement archers');

const stepUntil=(A,m,accept)=>{for(let i=0;i<65&&!accept();i++)A.next(m,1/45);};
for(const answer of ['spared','disarmed','guarded','pressed']){
 const {CampaignField:A,StoneBattle:B}=load('millbrook');
 const m=A.make('cautious','',{chapterOne:true,contract:{escort:true}}), levy=m.s.squads.find(q=>q.id==='red-line');
 assert.equal(m.s.squads.filter(q=>q.team==='red').reduce((n,q)=>n+q.n,0),8);
 assert.equal(A.make('cautious','',{chapter:'succession'}).roadParley.policy,'house');
 assert.equal(A.make('cautious','',{}).roadParley,undefined);
 m.mode='running';A.next(m,1/45);assert.equal(m.roadParley.status,'ready');
 levy.units[0].hp*=.65;
 stepUntil(A,m,()=>m.roadParley.status==='offered');
 assert.equal(m.roadParley.status,'ready','a wounded leader does not end the fight');
 const rival=m.s.squads.find(q=>q.id==='red-pikes');
 assert.equal(rival.n,4,'the patrol uses staffmen instead of mounted knights');
 levy.units[1].hp=0;levy.morale=5;
 stepUntil(A,m,()=>m.roadParley.status==='offered');
 assert.equal(m.roadParley.status,'ready','one loss alone is not parley');
 assert(!levy.rout,'the base morale system must not send a single file running');
 levy.units[2].hp=0;
 stepUntil(A,m,()=>m.roadParley.status==='offered');
 assert.equal(m.roadParley.status,'ready','two of eight is only 25 percent');
 rival.units[1].hp=0;
 stepUntil(A,m,()=>m.roadParley.status==='offered');
 assert.equal(m.roadParley.status,'offered');assert.equal(m.roadParley.leaderAlive,true);assert.equal(m.roadParley.cause,'patrol-loss');
 const pause=m.s.time,progress=m.progress;
 for(let i=0;i<60;i++)A.next(m,1/45);
 assert.equal(m.s.time,pause,'parley does not advance time');
 assert(A.answerRoadParley(m,answer));assert(!A.answerRoadParley(m,answer));
 assert.equal(m.progress,progress,'cleared road is not a delivered wagon');
 assert.equal(B.count(levy),answer==='pressed'?2:0);
 A.next(m,1/45);assert(m.s.time>pause);
 A.withdraw(m);assert.equal(m.done.casualties.rival,3,'surviving troops were not marked fallen');
 assert.equal(m.done.objectives.roadParley.reply,answer);
}
{
 const {CampaignField:A}=load('millbrook');
 const m=A.make('cautious','',{chapterOne:true,contract:{escort:true}});
 m.mode='running';m.s.squads.find(q=>q.id==='red-line').units[0].hp=0;
 stepUntil(A,m,()=>m.roadParley.status==='offered');
 assert.equal(m.roadParley.status,'offered');assert.equal(m.roadParley.cause,'leader-down');assert(!m.roadParley.leaderAlive);
}
{
 const {CampaignField:A,StoneBattle:B}=load('millbrook');
 const m=A.make('cautious','',{chapterOne:true,contract:{escort:true}});
 m.mode='running';m.nextAI=Infinity;
 const rival=m.s.squads.find(q=>q.id==='red-line');
 const staff=m.s.squads.find(q=>q.id==='red-pikes');
 const blue=m.s.squads.filter(q=>q.team==='blue').flatMap(q=>q.units);
 for(const [i,u] of rival.units.entries()){u.x=rival.x-5;u.y=rival.y+i-2;}
 for(const u of staff.units){u.x=staff.x;u.y=staff.y;}
 for(const u of blue){u.x=rival.x-14;u.y=rival.y;}
 const step=B.step;
 B.step=(state,dt)=>{state.time+=dt;}; // Isolate sustained pressure from actual HP changes.
 try{
  for(let i=0;i<80;i++)A.next(m,1/45);
  assert.equal(m.roadParley.status,'ready','a short overlap is not sustained pressure');
  for(let i=0;i<160&&m.roadParley.status==='ready';i++)A.next(m,1/45);
  assert.equal(m.roadParley.status,'offered');assert.equal(m.roadParley.cause,'overwhelmed');
 }finally{B.step=step;}
}
{
 const {CampaignField:A}=load('oakenshield');
 const m=A.make('cautious','',{chapterOne:true,loanedLevy:true,company:{roster:[],trust:0}});
 m.mode='running';const loan=m.s.squads.find(q=>q.fieldOrigin==='loan');
 assert.equal(loan.n,4);loan.units.slice(0,2).forEach(u=>u.hp=0);
 stepUntil(A,m,()=>!!m.playerBreak.pending);
 assert.equal(m.playerBreak.pending?.id,loan.id);
 const at=m.s.time;A.next(m,1/45);assert.equal(m.s.time,at);
 assert(A.answerPlayerBreak(m,'yield'));assert(!A.answerPlayerBreak(m,'yield'));assert(loan.fieldYielded);
 A.withdraw(m);assert.equal(m.done.squadBreaks[0].reply,'yield');assert.equal(m.done.squadBreaks[0].origin,'loan');
 assert(!m.done.personnel.some(u=>u.name.startsWith('Loan levy')),'temporary levy is not filed into the company');
}
console.log('PASS native road parley and player break: verified pressure, actual pause, all replies and honest withdrawals');

{
 const {CampaignField:A}=load('ashenford');
 const roster=Array.from({length:6},(_,i)=>({slot:'bows:'+i,state:'ready',name:'Bow '+i}));
 const full=A.make('cautious','',{chapter:'claim',company:{roster}});
 const late=A.make('cautious','',{chapter:'claim',company:{roster},travel:{arrival:'late',rear:['bows:4','bows:5']}});
 assert.equal(late.limit,full.limit-8);
 const bow=late.s.squads.find(q=>q.id==='blue-bows');
 assert.equal(bow.n,4);
 assert(!bow.units.some(u=>['bows:4','bows:5'].includes(u.companySlot)));
 assert(roster.every(u=>u.state==='ready'),'detached bowmen stay in the campaign roster');
}

{
 const {CampaignField:A,StoneBattle:B}=load('briar');
 const m=A.make('cautious','',{side:true,chapterOne:true});
 assert.equal(m.roadParley.startCount,10);
 assert.equal(m.roadParley.policy,'briar');
 m.mode='running';
 const leader=m.s.squads.find(q=>q.id==='red-line').units[0];
 leader.hp*=.62;
 stepUntil(A,m,()=>m.roadParley.status==='offered');
 assert.equal(m.roadParley.cause,'leader-wounded');
 assert(A.answerRoadParley(m,'spared'));assert.equal(m.done.outcome,'won');
 assert.equal(m.done.objectives.roadParley.opponent,'briar');
 assert.equal(m.done.casualties.rival,0);
 const remnant=load('briar-remnant').CampaignField.make('cautious','',{side:true,chapter:'succession'});
 assert.equal(remnant.roadParley,undefined);
 assert.equal(remnant.special,null);
}
{
 const {CampaignField:A,SuccessionField:X}=load('millbrook');
 const m=A.make('cautious','',{chapterOne:true,contract:{escort:true,ledger:true}});
 const w=m.special.wagon;assert(m.special.ledger);
 const r={role:'swords',units:[{x:w.x,y:w.y,hp:1}]};
 X.update(m,1,[],[r],()=>{});
 assert(X.evidence(m).sealBroken);assert(!X.evidence(m).halDown);
 X.update(m,2,[],[r],()=>{});
 assert(X.evidence(m).halDown);
 assert(X.evidence(m).ledgerEscort);
}
console.log('PASS actual quarry parley, remnant without parley and contested ledger seal');

{
 const W=require('../campaign/war/state');
 const ambush=load('briar');
 const state=W.start(W.change(W.change(W.fresh(),'recruit','line'),'train','line'),'verified-native-war-001');
 const order=W.active(state,state.pending.runId,'briar');
 const battle=ambush.CampaignField.make('cautious','',order);
 const line=battle.s.squads.find(q=>q.team==='blue'&&q.warLevel===1);
 assert.equal(line.units.length,7);
 assert.equal(Number(line.units[0].fieldMaxHp.toFixed(1)),27.5);
 assert.equal(battle.s.squads.find(q=>q.id==='blue-pikes').units.length,5,'no template soldiers spawned');
 assert(battle.s.squads.every(q=>q.units.every(u=>ambush.CampaignTerrain.media(q,u.x,u.y))));
 const canyon=load('ashenford').CampaignField;
 const warAssault=canyon.make('cautious','',{...order,missionType:'Assault'});
 assert.equal(warAssault.special,null);
 assert.equal(warAssault.goals[1].name,'Ruined courtyard');
 const extraction=canyon.make('cautious','',{...order,missionType:'Recover and extract'});
 assert.equal(extraction.special.type,'dispatch');
 assert.equal(extraction.goals[2].name,'West-road extraction');
 console.log('PASS persistent War Mode roster and training drive the native engine with distinct assault and extraction objectives');
}
