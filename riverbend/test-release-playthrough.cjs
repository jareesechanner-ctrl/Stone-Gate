'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const C=require('./src/campaign/campaign-state.js'),S=require('./src/campaign/succession/succession-state'),Q=require('./src/campaign/claim/claim-state');
const Company=require('./src/campaign/camp/company'),E=require('./src/campaign/camp/daily-echo'),Locations=require('./src/campaign/camp/location-data');
const values=new Map(),store={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
const put=(key,v)=>store.setItem(key,JSON.stringify(v));
const get=key=>JSON.parse(store.getItem(key));
let serial=0;
const callbackChoice=process.argv[2];
const Roads=require('./src/campaign/road-ledger'),Travel=require('./src/campaign/travel'),People=require('./src/campaign/people-first'),Save=require('./src/campaign/save-safety');
if(callbackChoice)global.RiverRoad=Roads;
const filed=[];
function travelFor(map,late=false){
 let c=Company.read(store.getItem(Company.SAVE));const key='test-'+id(), pick=()=>Travel.get(c,key);
 c=Travel.offer(c,key,map,map,'/');
 c=Travel.forecast(c,key,late?'time':'crossing');
 if(late)c=Travel.end(Travel.end(c,key),key);
 c=Travel.depart(c,key,'full');
 for(let n=0;n<10&&pick()?.phase==='road';n++){
  c=Travel.end(c,key);const scene=Travel.sceneFor(pick());
  if(scene){const choice=scene.choices.find(o=>o[0]==='toll'&&c.coin>0)??scene.choices.find(o=>o[2]===0&&o[3]>=0)??scene.choices.at(-1);c=Travel.choose(c,key,choice[0]);}
 }
 c=Travel.close(c,key);put(Company.SAVE,c);
 assert.equal(pick().phase,'ready');if(late)assert.equal(pick().result,'late');
 return Travel.packet(pick(),c);
}
function addTrip(s,late=false){
 if(callbackChoice)s.pending.travel=travelFor(s.pending.map,late);
 return s;
}
function nurseRook(){
 let c=Company.read(store.getItem(Company.SAVE)),p=c.roster.find(p=>p.name==='Rook');
 if(p?.state==='wounded'){
  const healed=Company.act(c,{type:'treat',id:p.id});assert(healed.ok);put(Company.SAVE,healed.state);c=healed.state;
 }
 return c;
}
function readRook(){return Company.read(store.getItem(Company.SAVE));}
const id=()=>'00000000-0000-4000-8000-'+String(++serial).padStart(12,'0');
const read=p=>fs.readFileSync(p,'utf8');
const load=(root,code)=>new Function('window','module','require',code)(root,undefined,undefined);
const engine=read('dist/campaign-field/engine.js').split('/* Authored Short Kings rigs')[0];
const siege={};
for(const [,s] of read('dist/Break-the-Line-Hold-Riverbend.html').matchAll(/<script>([\s\S]*?)<\/script>/g)){
 load(siege,s);if(siege.StoneOrders)break;
}
const O=siege.StoneOrders;
function field(s,key){
 put(key,s); const p=s.pending;
 global.RiverCompany=Company;global.RiverDailyEcho=E;
 const receipt=require('./src/campaign-field/receipt');
 const orders=receipt.active(store,p.runId,p.map);
 assert(orders&&orders.company,'live company must make it into the actual engine');
 const root={location:{search:'?map='+p.map},URLSearchParams};
 for(const code of [read('dist/campaign-field/maps.js'),engine,read('dist/campaign-field/succession.js'),read('dist/campaign-field/game.js')])load(root,code);
 const F=root.CampaignField,m=F.make(orders.stance,orders.prep,orders);
 assert(m.record.ready>0&&m.goals.length);
 if(s.stage===1&&key===C.SAVE&&p.map==='oakenshield')assert.equal(orders.riverWarning,true,'purchased warning travels through real receipt bridge');
 m.mode='running';
 const blue=m.s.squads.filter(q=>q.team==='blue'&&q.units.length);
 const line=blue.find(q=>q.units.some(u=>u.name==='Rook'));
 if(callbackChoice&&line)F.issue(m,line.id,'Move',root.CampaignTerrain?.p?.([105,325])??{x:line.x-115,y:line.y+110});
 const active=callbackChoice?blue.filter(q=>q!==line):blue;
 assert(F.issue(m,(active[0]??blue[0]).id,'Move',m.goals[0].pt),'the field accepts a real player order');
 if(callbackChoice&&(s.stage===1&&key===C.SAVE||s.stage>=1&&key!==C.SAVE)){
  for(let i=0;i<90&&!m.done;i++)F.next(m,1/45);
  if(!m.done)F.withdraw(m);
 }
 let n=0;
 while(!m.done&&n++<15000){
  if(n%420===1){const q=active.find(q=>q.units.some(u=>u.hp>0));const goal=m.goals[m.objective];if(q&&goal)F.issue(m,q.id,'Move',goal.pt);}
  F.next(m,1/45);
  if(m.roadParley?.status==='offered')assert(F.answerRoadParley(m,'spared'));
  if(m.playerBreak?.pending)assert(F.answerPlayerBreak(m,'tighten'));
 }
 assert(m.done&&['won','lost'].includes(m.done.outcome),'native objective/defeat/clock must end the mission');
 assert.equal(receipt.save(store,p.runId,p.map,m.done),'saved');
 const exact=get(C.resultKey(p.runId));assert.equal(exact.elapsedSeconds,m.done.elapsedSeconds);
 return exact;
}
function siegeRun(scenario,contract){
 const g=O.create({scenario}),s=g.state;
 assert(O.issue(g,{type:'foundation',action:'enable',...(contract?{campaignPrep:contract.pending.prep}:{})}));
 if(contract)put(C.SAVE,contract);
 assert(O.issue(g,{type:'start'}));
 if(scenario==='assault')assert(O.issue(g,{type:'ramCrew',squad:'ward'}));
 for(let i=0;i<16000&&s.mode==='battle';i++){
  if(scenario==='assault'&&i%700===0){
   const team=s.squads.filter(q=>q.team==='blue'&&q.id!=='ward'&&!q.rout&&q.units.some(u=>u.hp>0));
   for(const q of team)O.issue(g,{type:'command',squad:q.id,target:s.gates.outer>0?'gatehouse':s.gates.inner>0?'inner':'keep'});
   if(s.gates.outer<=0)O.issue(g,{type:'command',squad:'ward',target:s.gates.inner>0?'inner':'keep'});
  }
  O.step(g);
  if(siege.RiverChampions.pending(s)&&s.champions.stage==='offer')assert(O.issue(g,{type:'foundation',action:'championsReply',choice:'decline'}));
 }
 assert.equal(s.mode,'ended',scenario+' has a real conclusion');
 const packet=require('./src/riverbend-campaign-result').packet(g,id());
 if(contract){
  assert(require('./src/riverbend-campaign-return').save(store,contract.pending.runId,packet));
  return get(C.resultKey(contract.pending.runId));
 }
 assert(['taken','lost'].includes(packet.outcome));return packet;
}
let one=C.fresh();
const Briar=require('./src/campaign/briar-story');
if(callbackChoice){one=Briar.take(one,'decline');one={...one,briar:{...one.briar,acknowledged:true}};}
for(let i=0;i<C.prologue.length;i++)one=C.advancePrologue(one,i);
if(callbackChoice){one=Briar.bid(one,'principled');one={...one,elaraBid:{...one.elaraBid,acknowledged:true}};}
one=C.answerOpening(C.answerOpening(one,'company','neighbors'),'principles','safe-passage');
one=C.signOpening(one);put(C.SAVE,one);
let co=Company.fresh(11);
const location=Locations.projection(store,'one',co,'camp');
co=E.update(co,location,null,'camp').company;
co=E.update(co,location,null,'camp','pay').company;put(Company.SAVE,co);
assert(E.knows(co,'knows_sable_took_river',one,1,'one'));
one=C.launch(C.decide(one,'guides'),'oakenshield',id());assert(one);addTrip(one,callbackChoice==='break');
one=C.accept(one,field(one,C.SAVE));assert.equal(one.stage,2);
one=C.launch(C.decide(one,'rally'),'riverbend',id());assert(one);addTrip(one);
one=C.accept(one,siegeRun('defense',one));assert.equal(one.stage,3);
one=C.launch(C.decide(one,'charter'),'ashenford',id());assert(one);addTrip(one);
one=C.accept(one,field(one,C.SAVE));assert.equal(one.stage,4);assert(C.ending(one));put(C.SAVE,one);
assert(S.importable(one));
let two=S.signal(S.fresh(one,true),'free');assert(two?.crisis?.signal);
const twoKey='riverbend.campaign.succession.crisis.v1';
for(const order of ['patronage','watch','listen']){
 if(callbackChoice&&two.stage===1){
  const co=nurseRook();assert(People.canOffer(two,co),'Rook available for Sable offer');
  const silver=two.silver;two=People.choose(two,co,callbackChoice);
  assert.equal(two.silver,silver+(callbackChoice==='break'?4:callbackChoice==='relief'?-2:0));
 }
 two=S.launch(S.select(two,order),id());assert(two,order);addTrip(two);
 two=S.accept(two,field(two,twoKey));assert(two,order+' real receipt');
}
assert(S.done(two)&&S.settlement(two).summary);put(twoKey,two);
let three=Q.start(Q.previous(store,true));
for(const pick of ['verify','reserve','compact']){three=Q.decide(three,pick);assert(three,pick);}
three=Q.setMap(three,'millbrook');three=Q.launch(three,id());assert(three);addTrip(three);
const threeKey='riverbend.campaign.claim.crisis.v1';
const packet=field(three,threeKey);
if(callbackChoice)nurseRook();
three=Q.accept(three,packet,readRook());assert(three?.final?.title);put(threeKey,three);
if(callbackChoice){
 if(!three.final.peopleFirst)console.log(JSON.stringify({callback:three.peopleFirst,rook:readRook().roster.find(p=>p.name==='Rook')}));
 assert.equal(three.final.peopleFirst?.vouch,callbackChoice!=='break','real Rook callback reached verdict');
 const rows=[...one.records,...two.records,...three.records];
 assert(rows.every(r=>r.shot&&typeof r.shot.actual==='string'),'all filed jobs have a report');
 if(callbackChoice==='break')assert(rows[0].shot.events.some(x=>/Road clock/.test(x)));
 const packed=Save.backup({length:values.size,key:i=>[...values.keys()][i],getItem:store.getItem});
 const parsed=Save.parse(packed);assert(parsed.some(([k])=>k===threeKey));
 console.log(JSON.stringify({branch:callbackChoice,missions:rows.length,unclear:rows.filter(r=>r.shot.actual.startsWith('No clear cause recorded')).length,results:rows.map(r=>[r.map,r.outcome,r.shot.actual,r.shot.events]),rookVouched:three.final.peopleFirst.vouch}));
}
assert(!Q.accept(three,get(C.resultKey(three.records[0].runId))));
const assault=siegeRun('assault');
console.log('PASS full campaign: hire, buy a real warning, 7 native battles with receipts, all 3 chapters and council verdict. Standalone Assault reached '+assault.outcome+'.');
console.log(JSON.stringify({one:one.records.map(r=>[r.map,r.outcome]),two:two.records.map(r=>[r.map,r.outcome]),final:three.final.title}));
