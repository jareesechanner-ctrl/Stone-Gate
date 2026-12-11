'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const C=require('./src/campaign/campaign-state.js'),S=require('./src/campaign/succession/succession-state'),Q=require('./src/campaign/claim/claim-state');
const Company=require('./src/campaign/camp/company'),E=require('./src/campaign/camp/daily-echo'),Locations=require('./src/campaign/camp/location-data');
const values=new Map(),store={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
const put=(key,v)=>store.setItem(key,JSON.stringify(v));
const get=key=>JSON.parse(store.getItem(key));
let serial=0;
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
 assert(F.issue(m,blue[0].id,'Move',m.goals[0].pt),'the field accepts a real player order');
 let n=0;
 while(!m.done&&n++<15000){
  if(n%420===1){const q=blue.find(q=>q.units.some(u=>u.hp>0));const goal=m.goals[m.objective];if(q&&goal)F.issue(m,q.id,'Move',goal.pt);}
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
for(let i=0;i<C.prologue.length;i++)one=C.advancePrologue(one,i);
one=C.answerOpening(C.answerOpening(one,'company','neighbors'),'principles','safe-passage');
one=C.signOpening(one);put(C.SAVE,one);
let co=Company.fresh(11);
const location=Locations.projection(store,'one',co,'camp');
co=E.update(co,location,null,'camp').company;
co=E.update(co,location,null,'camp','pay').company;put(Company.SAVE,co);
assert(E.knows(co,'knows_sable_took_river',one,1,'one'));
one=C.launch(C.decide(one,'guides'),'oakenshield',id());assert(one);
one=C.accept(one,field(one,C.SAVE));assert.equal(one.stage,2);
one=C.launch(C.decide(one,'rally'),'riverbend',id());assert(one);
one=C.accept(one,siegeRun('defense',one));assert.equal(one.stage,3);
one=C.launch(C.decide(one,'charter'),'ashenford',id());assert(one);
one=C.accept(one,field(one,C.SAVE));assert.equal(one.stage,4);assert(C.ending(one));put(C.SAVE,one);
assert(S.importable(one));
let two=S.signal(S.fresh(one,true),'free');assert(two?.crisis?.signal);
const twoKey='riverbend.campaign.succession.crisis.v1';
for(const order of ['patronage','watch','listen']){
 two=S.launch(S.select(two,order),id());assert(two,order);
 two=S.accept(two,field(two,twoKey));assert(two,order+' real receipt');
}
assert(S.done(two)&&S.settlement(two).summary);put(twoKey,two);
let three=Q.start(Q.previous(store,true));
for(const pick of ['verify','reserve','compact']){three=Q.decide(three,pick);assert(three,pick);}
three=Q.setMap(three,'millbrook');three=Q.launch(three,id());assert(three);
const threeKey='riverbend.campaign.claim.crisis.v1';
three=Q.accept(three,field(three,threeKey));assert(three?.final?.title);put(threeKey,three);
assert(!Q.accept(three,get(C.resultKey(three.records[0].runId))));
const assault=siegeRun('assault');
console.log('PASS full campaign: hire, buy a real warning, 7 native battles with receipts, all 3 chapters and council verdict. Standalone Assault reached '+assault.outcome+'.');
console.log(JSON.stringify({one:one.records.map(r=>[r.map,r.outcome]),two:two.records.map(r=>[r.map,r.outcome]),final:three.final.title}));
