(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./crisis.js'));else root.Succession=factory(root.RiverCrisis);})(globalThis,W=>{
'use strict';
const SAVE='riverbend.campaign.succession.v1', PREVIOUS='riverbend.campaign.chapter-one.v1', receipt=id=>'riverbend.campaign.result.'+id;
const names={oakenshield:'Oakenshield Glade',millbrook:'Millbrook Ford',ashenford:'Ashenford Canyon'};
const maps=Object.keys(names);
const cast={
 rowan:['Captain Rowan','The middle claimant the court forgot','♜'],
 elara:['Lady Elara','Elder sibling · Keeper of the seal','✦'],
 cael:['Prince Cael','Sibling · Patron of the army','♞'],
 iona:['Lady Iona','Reedmark · Keeper of the river accounts','◇'],
 mara:['Mara','Greenwatch · Steadies the line','✚'],
 edwin:['Edwin','Emberheart · Two-handed sword','♥'],
 sable:['Captain Sable','Grey Company · Rival contractor','⚒']
};
const scenes=[
 {map:maps[0],title:'The Company at the Door',speaker:'elara',model:'Find the bottleneck',question:'What stands between the company and reliable information: an unsafe road or no one willing to talk?',
 text:'“Our father’s seal needs no sword,” Elara says. Cael laughs. Outside, the aldermen have put their scouts behind locked doors. They recognize your coat, Rowan. They don’t know whose orders you carry.',
 choices:[{id:'rescue',title:'Take the refugees under your banner',details:'Pay 2 silver. Gain 2 Greenwatch trust and hire local guides. The rescued families may speak for you later.',prep:'guides'},
 {id:'patronage',title:'Accept Cael’s escort and charter',details:'Gain 3 silver and 2 Emberheart trust. The charter lends a pikeman and 18 seconds. Cael expects you to remember who opened the gate.',prep:'charter'}],
 forecast:[['sight','The danger is what we cannot see'],['time','The danger is running out of time']]},
 {map:maps[1],title:'The Lowest Bid',speaker:'sable',model:'Find the bottleneck',question:'What makes the contract viable: a paid advance, better local information, or a company that can afford to walk away?',
 text:'“The city will pay the company that can keep the ford open,” says Sable. She isn’t bluffing. Her men are already drilling on the shore. Iona has the ferrymen’s accounts, but she refuses to sell a promise she can’t keep.',
 choices:[{id:'undercut',title:'Match the Grey Company’s low bid',details:'Pay 2 silver and earn 9 silver if you win, 3 if you lose. Take local guides. The margin is thin, but you own the contract.',prep:'guides'},
 {id:'premium',title:'Ask for an advance and better terms',details:'With 2 renown or 2 Reedmark trust, win a 4-silver advance and the charter. Otherwise Sable wins the contract, but Iona offers a smaller river watch job.',prep:'charter'},
 {id:'watch',title:'Let Sable take the contract',details:'Take an independent river watch job with guides instead. Pay 2 silver less than the low bid; get 5 silver if you win or 3 if you lose. Gain Reedmark trust.',prep:'guides'}],
 forecast:[['money','The company’s cash is the constraint'],['position','Position at the crossing is the constraint']]},
 {map:maps[2],title:'The Witnesses at Ashenford',speaker:'iona',model:'Find the bottleneck',question:'Which piece must make it out of the canyon: a safer route or the ability to stay long enough to secure it?',
 text:'“Both siblings have promised protection,” Iona says, turning a sealed account over in her hands. “Only one asked what people here needed. Get through the canyon and we can read the terms in public.”',
 choices:[{id:'listen',title:'Send local guides ahead',details:'Take a charted approach and better detection in cover. Save company supplies for the crossing.',prep:'guides'},
 {id:'muster',title:'Provision the reserve pike',details:'Spend 1 supply. Muster one extra pikeman and buy 18 more seconds before relief reaches the rival.',prep:'charter'}],
 forecast:[['sight','Surprise is our greatest risk'],['recovery','An extra file and time matter more']]}
];
const token=x=>typeof x==='string'&&/^[A-Za-z0-9-]{16,64}$/.test(x);
const nn=x=>Number.isSafeInteger(x)&&x>=0;
const cap=(x,d=0)=>nn(x)?Math.min(999,x):d;
function importable(a){return a?.version===1&&a.stage===4&&a.records?.length===3&&['millbrook','oakenshield'].includes(a.records[0]?.map)&&a.records[1]?.map==='riverbend'&&['frostcrag','ashenford'].includes(a.records[2]?.map);}
function fresh(previous,crisis=false){
 const linked=importable(previous);
 const road=globalThis.RiverRoad?.carry(linked||previous?.road?.contract==='declined'?previous:null);
 const record=linked?previous.records.map(r=>({map:r.map,outcome:r.outcome,choice:r.lesson?.label||null,
  keep:r.objectives?.keepCaptured===true,contract:r.contract?{pct:r.contract.pct,partial:r.contract.partial===true,asked:r.contract.asked===true}:null,
  ...(typeof r.objectives?.marketCaptured==='boolean'?{market:r.objectives.marketCaptured}:{}),
  ...(Number.isSafeInteger(r.objectives?.stages)?{stages:r.objectives.stages}:{})})):null;
 return {version:1,stage:0,silver:linked?cap(previous.silver,12):12,supply:linked?cap(previous.supply,3):3,
  renown:linked?cap(previous.renown):0,trust:{greenwatch:linked&&previous.elaraLedger?.outcome==='intact'?1:0,emberheart:0,reedmark:0},
  ...(linked&&previous.briar?{briar:previous.briar}:{}),...(linked&&previous.elaraLedger?{elaraLedger:previous.elaraLedger}:{}),...(linked&&previous.rodericIntel?.observation==='guild-iron'?{rodericIntel:{...previous.rodericIntel}}:{}),
  hero:null,investment:null,trained:false,bond:0,married:false,pledge:'free',opening:null,
  joined:null,choice:null,forecast:null,contract:null,previous:record,records:[],pending:null,relationship:null,...(road?{road}:{}),...(crisis?{crisis:W.fresh(linked?previous:null)}:{})};
}
function load(x){try{const s=JSON.parse(x);return s?.version===1&&nn(s.stage)&&s.stage<=3&&s.records?.length===s.stage&&nn(s.silver)&&nn(s.supply)&&nn(s.renown)&&s.trust&&(!s.crisis||W.valid(s.crisis)&&s.crisis.day===s.stage)&&(!s.pending||token(s.pending.runId)&&s.pending.map===(s.crisis?W.route(s):maps[s.stage]))?s:null;}catch{return null;}}
const done=s=>s?.version===1&&s.stage===3&&s.records?.length===3;
function mutate(s,changes){return {...s,...changes};}
function trust(s,house,n){return {...s.trust,[house]:(s.trust[house]||0)+n};}
function choice(s,id){return scenes[s.stage]?.choices.find(c=>c.id===id);}
function canChoose(s,id){return !!choice(s,id)&&!s.pending&&!done(s)&&(!(id==='rescue'||id==='undercut')||s.silver>=2)&&(id!=='muster'||s.supply>=1||s.crisis?.pact===true);}
function select(s,id){return canChoose(s,id)?mutate(s,{choice:id}):s;}
function forecast(s,id){return !s.pending&&scenes[s.stage]?.forecast.some(([k])=>k===id)?mutate(s,{forecast:id}):s;}
function hero(s,id){
 if(s.pending||done(s)||!['mara','edwin',null].includes(id))return s;
 if(id&&s.trust[id==='mara'?'greenwatch':'emberheart']<2)return s;
 return mutate(s,{hero:id});
}
function invest(s,id){
 if(s.pending||done(s)||!['train','hire'].includes(id)||s.investment===id||s.investment==='hire'&&id==='train')return s;
 const cost=id==='train'?3:2;
 if(s.silver<cost||id==='train'&&s.trained)return s;
 return mutate(s,{silver:s.silver-cost,investment:id,trained:id==='train'||s.trained});
}
function speak(s,id){
 if(s.pending||s.stage!==1||s.relationship)return s;
 if(id==='assign')return mutate(s,{bond:Math.min(3,s.bond+1),relationship:id,trust:trust(s,'reedmark',2)});
 if(id==='court')return mutate(s,{bond:Math.min(3,s.bond+2),relationship:id});
 if(id==='business')return mutate(s,{relationship:id});
 return s;
}
function followCourt(s,id){
 if(!s.crisis||s.stage!==2||s.pending||s.relationship!=='court'||s.privateReply||s.proposal||!['honest','quiet'].includes(id))return s;
 return mutate(s,{privateReply:id,bond:Math.min(3,s.bond+(id==='honest'?1:0))});
}
function marriage(s,id){
 if(s.pending||s.stage!==2||s.married||s.proposal||!['propose','leave'].includes(id)||s.bond<2)return s;
 if(id==='leave')return mutate(s,{proposal:'not now'});
 // Iona's consent is hers: continued interest and mutual commitment are both necessary.
 if(s.bond<3||s.pledge==='cael')return mutate(s,{proposal:'declined',proposalReason:s.pledge==='cael'?'oath':'time'});
 return mutate(s,{proposal:'accepted',married:true,trust:trust(s,'reedmark',2)});
}
function pledge(s,id){
 if(s.pending||s.stage!==2||s.pledge!=='free'||!['elara','cael'].includes(id)||s.married&&(!s.crisis||id==='cael'))return s;
 return mutate(s,id==='elara'?{pledge:id,renown:s.renown+1}:{pledge:id,silver:s.silver+3});
}
function terms(s){
 const c=choice(s,s.choice);if(!c||!canChoose(s,c.id))return null;
 let {silver,supply,renown}=s, t=s.trust, contract=s.contract, opening=s.opening, prep=c.prep, joined=s.joined;
 const notices=[];let patronageResult=s.patronageResult;
 if(c.id==='rescue'){silver-=2;t=trust(s,'greenwatch',2);opening='rescue';notices.push('Greenwatch’s families take shelter with your company before the clash. Your two silver paid for their food and bedding.');}
 if(c.id==='patronage'){silver+=3;t=trust(s,'emberheart',2);opening='patronage';notices.push('Cael’s advance goes in the ledger. So does his expectation of a public pledge.');}
 if(c.id==='undercut'){silver-=2;contract='low';}
 if(c.id==='watch'){contract='watch';t=trust(s,'reedmark',1);if(s.crisis)notices.push('You stand aside at Millbrook. Iona gives you the Ashenford dispatch instead.');}
 if(c.id==='premium'){
  if(s.renown>=2||s.trust.reedmark>=2){contract='premium';silver+=4;if(s.crisis)notices.push('Iona backs your bid. The advance is paid and your company takes the Millbrook convoy.');}
  else{contract='outbid';prep='guides';notices.push(s.crisis?'Sable takes the ford contract. Iona pays you to recover the river dispatch at Ashenford.':'Sable takes the rich contract. Iona offers a paid watch: the campaign goes on.');}
 }
 if(c.id==='muster')supply--;
 if(s.stage===2&&s.opening==='rescue'){
  t={...t,greenwatch:t.greenwatch+1};renown++;
  notices.push('The families from Oakenshield testify for you. +1 renown and +1 Greenwatch trust.');
 }
 if(s.stage===2&&s.opening==='patronage'){
  if(s.pledge==='cael'){supply++;patronageResult='honored';notices.push('Cael sends one supply under your public oath.');}
  else{const paid=Math.min(3,silver);silver-=paid;patronageResult=paid===3?'repaid':'outstanding';notices.push('No oath was sworn to Cael. He calls in his old advance: '+paid+' silver repaid'+(paid<3?'; '+(3-paid)+' still owed.':'.'));}

 }
 if(s.hero)joined=s.hero;
 return {silver,supply,renown,trust:t,opening,contract,prep,notices,joined,...(patronageResult?{patronageResult}:{})};
}
function regional(s,map){
 const owner=s.crisis?.posts?.[map];
 const friend=({elara:'greenwatch',cael:'emberheart'})[s.pledge!=='free'?s.pledge:s.crisis?.signal];
 const hostile=owner==='grey'||['emberheart','greenwatch'].includes(owner)&&owner!==friend;
 return owner?{owner,penalty:hostile?8:0}:null;
}
function roadReputation(s){
 return s?.road?.ch1_parley_pressed===true?'pressed':s?.road?.ch1_parley_spared===true?'spared':null;
}
function vennMemory(s){
 if(s?.road?.ch1_parley_pressed===true&&s.road.vennPressed===true)
  return 'At Millbrook you refused the patrol’s terms. Cael’s people have less reason to trust another offer.';
 if(s?.road?.vennSpared===true)
  return 'Venn walked out of Millbrook with his wounded. What you did there is something he can answer for himself.';
 return null;
}
function launch(s,runId){
 if(s.road?.ending||['alone','subordinate'].includes(s.road?.party)||s.pending||s.crisis&&!s.crisis.signal||!token(runId)||s.records.some(r=>r.runId===runId))return null;
 const t=terms(s);if(!t)return null;
 const {prep,notices,...next}=t;
 if(s.crisis?.pact&&s.stage===2){next.supply++;notices.push('Reedmark honors the river compact. One reserve supply is released.');}
 const canRetain=s.hero==null||next.trust[s.hero==='mara'?'greenwatch':'emberheart']>=2;
 const map=s.crisis?W.route(s,next.contract):maps[s.stage], reputation=roadReputation(s);
 return {...s,...next,pending:{runId,map,regional:regional(s,map),...(reputation?{roadReputation:reputation}:{}),prep,stance:prep==='charter'?'aggressive':'cautious',hero:canRetain?s.hero:null,
  investment:s.investment??(s.trained?'train':null),trained:s.trained,choice:s.choice,forecast:s.forecast,notices}};
}
function gameUrl(p){
 if(!p||!token(p.runId)||!maps.includes(p.map))return '';
 return '../../campaign-field/index.html?'+new URLSearchParams({map:p.map,run:p.runId,chapter:'succession'});
}
const shotEngine=()=>globalThis.RiverShot||(typeof module==='object'&&module.exports?require('../call-your-shot'):null);
const reportLedger=()=>globalThis.RiverDispatchLedger||(typeof module==='object'&&module.exports?require('../dispatch-ledger'):null);
function accept(s,r){
 const p=s.pending;
 if(!p||!r||p.runId!==r.runId||p.map!==r.map||!['won','lost'].includes(r.outcome)||!Number.isFinite(r.elapsedSeconds)||r.elapsedSeconds<0||s.records.some(q=>q.runId===r.runId))return null;
 const mode=r.objectives?.mode;
 if(s.crisis&&mode&&mode!==({millbrook:'escort',oakenshield:'linked',ashenford:'dispatch'})[p.map])return null;
 const won=r.outcome==='won',pay=s.stage===1?(won?({low:9,premium:11,watch:5,outbid:5}[s.contract]||5):3):(won?8:3);
 const battleRoad=(globalThis.RiverRoad||(typeof module==='object'&&typeof require==='function'?require('../road-ledger.js'):null))?.afterBattle(s,r)??s.road;
 const objective=r.objectives, reason=typeof r.reason==='string'?r.reason.slice(0,140):(won?'Objective resolved':'Objective not completed');
 const evidence=[reportLedger().formatTime(r.elapsedSeconds), reason];
 if(objective?.mode==='linked'&&Number.isFinite(objective.linkedHoldSeconds))evidence.push('linked zones held: '+objective.linkedHoldSeconds+'s');
 if(Number.isFinite(objective?.wagonPercent))evidence.push('wagon at '+Math.round(objective.wagonPercent)+'% of the route'+(Number.isSafeInteger(objective.wagonStops)?'; '+objective.wagonStops+' stops':''));
 if(typeof objective?.dispatchExtracted==='boolean')evidence.push(objective.dispatchExtracted?'dispatch extracted':objective.dispatchRecovered?'dispatch recovered but not extracted':'dispatch not recovered');
 if(Number.isFinite(objective?.bestHoldSeconds)&&objective.bestHoldSeconds>=0)evidence.push('best hold: '+Math.round(objective.bestHoldSeconds)+'s');
 if(r.companyAftermath)evidence.push(r.companyAftermath.wounded+' severely injured; '+r.companyAftermath.fallen+' fallen');
 else if(Number.isSafeInteger(r.casualties?.company)&&r.casualties.company>=0)evidence.push(r.casualties.company+' company soldiers down on the field');
 if(typeof objective?.lastObjective==='string')evidence.push('last objective: '+objective.lastObjective.slice(0,65));
 const scene=scenes[s.stage], lesson={model:scene.model,prediction:scene.forecast.find(([id])=>id===p.forecast)?.[1]??null,
  evidence:evidence.join(' · '),question:p.prep==='guides'?'Did the information change where you committed? If it didn’t, what other constraint mattered more?':'Did the extra file or time address the constraint? What could a guide have revealed before you spent resources?'};
 const crisis=s.crisis?W.advance(s,r):null;
 const parley=objective?.roadParley;
 const sableSpared=p.regional?.owner==='grey'&&parley?.opponent==='sable'&&parley.reply==='spared'&&
  Number.isSafeInteger(parley.survivors)&&parley.survivors>=1&&parley.survivors<=32&&typeof parley.leaderAlive==='boolean';
 const rec={objectives:reportLedger().objectiveEvidence(objective),shot:shotEngine()?.compare(p.travel,r),runId:p.runId,map:p.map,outcome:r.outcome,reason,elapsedSeconds:r.elapsedSeconds,pay,lesson,choice:choice(s,p.choice)?.title,prep:p.prep,events:p.notices,...(sableSpared?{sableSpared:true}:{}),...(s.crisis?{dossier:W.dossier(r.map,r.outcome,objective)}:{})};
 const bond=Math.min(3,s.bond+(!s.crisis&&s.stage===1&&s.relationship==='court'&&won?1:0));
 return {...s,stage:s.stage+1,pending:null,choice:null,forecast:null,silver:s.silver+pay,supply:s.supply+(won?1:0),renown:s.renown+(won?1:0),bond,
  investment:s.trained?'train':null,records:[...s.records,rec],...(battleRoad||sableSpared?{road:{...battleRoad,...(sableSpared?{sableSpared:true}:{})}}:{}),...(crisis?{crisis}:{})};
}
function finalDossier(s){
 const r=s?.records?.[2];return r?.map?(r.dossier??W.dossier(r.map,r.outcome)):null;
}
function settlement(s){
 if(!done(s))return null;
 const victory=s.records[2].outcome==='won', item=finalDossier(s);
 return {victory,leverage:s.renown+(s.married?2:0)+(victory?2:0),heir:s.married?'Reedmark household':null,
  dossier:item,summary:(item?.copy||'The frontier report reaches the council.')+' Elara and Cael still dispute the seal. '+(s.married?'Iona joins the hearing in her own right. ':'')+'No crown has changed hands.'};
}
return {SAVE,PREVIOUS,receipt,names,maps,cast,scenes,importable,fresh,load,done,choice,canChoose,select,forecast,hero,invest,speak,followCourt,marriage,pledge,terms,finalDossier,launch,gameUrl,accept,settlement,vennMemory,route:s=>W.route(s,terms(s)?.contract??s.contract),signal:W.signal,pact:W.pact,regional};
});
