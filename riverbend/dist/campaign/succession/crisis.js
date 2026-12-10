/* One political turn per filed battle. Bids, patrols and stores are finite. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RiverCrisis=api;})(globalThis,()=>{
'use strict';
const SAVE='riverbend.campaign.succession.crisis.v1';
const titles={greenwatch:'Elara · Greenwatch',emberheart:'Cael · Emberheart',reedmark:'Iona · Reedmark',grey:'Sable · Grey Company',rowan:'Rowan’s company',open:'Unclaimed'};
const places={oakenshield:'Oakenshield',millbrook:'Millbrook',ashenford:'Ashenford',riverbend:'Riverbend'};
const seats=['greenwatch','emberheart','reedmark','grey'];
const limit=(n)=>Math.max(0,Math.min(6,n));
function fresh(previous){
 const riverHeld=previous?.records?.[1]?.outcome==='won';
 return {version:1,day:0,signal:null,pact:false,stocks:{greenwatch:2,emberheart:3,reedmark:riverHeld?4:2,grey:2},
  posts:{oakenshield:'open',millbrook:'reedmark',ashenford:'open',riverbend:riverHeld?'reedmark':'open'},log:[]};
}
function valid(w){return w?.version===1&&Number.isInteger(w.day)&&w.day>=0&&w.day<=3&&
 (w.signal===null||['elara','cael','free'].includes(w.signal))&&typeof w.pact==='boolean'&&Array.isArray(w.log)&&
 seats.every(k=>Number.isInteger(w.stocks?.[k])&&w.stocks[k]>=0&&w.stocks[k]<=6)&&Object.keys(places).every(k=>Object.hasOwn(titles,w.posts?.[k]));}
function signal(s,id){
 if(!s.crisis||s.stage!==0||s.pending||s.crisis.signal||!['elara','cael','free'].includes(id))return s;
 return {...s,crisis:{...s.crisis,signal:id}};
}
function pact(s){
 if(!s.crisis||s.pending||s.stage!==2||s.crisis.pact||s.trust.reedmark<2||s.silver<2||s.crisis.stocks.reedmark<1)return s;
 return {...s,silver:s.silver-2,crisis:{...s.crisis,pact:true,stocks:{...s.crisis.stocks,reedmark:s.crisis.stocks.reedmark-1},log:[...s.crisis.log,{day:s.crisis.day,actor:'reedmark',text:'Iona signs a river compact. Rowan pays 2 silver for a guaranteed reserve supply. No marriage or oath is required.'}]}};
}
function route(s,contract=s.contract){
 const w=s.crisis;
 if(!w)return ['oakenshield','millbrook','ashenford'][s.stage];
 if(s.stage===0)return 'oakenshield';
 if(s.stage===1)return ['watch','outbid'].includes(contract)?'ashenford':'millbrook';
 if(s.stage===2){
  if(s.choice==='muster')return 'oakenshield';
  return s.records[1]?.map==='ashenford'?'millbrook':'ashenford';
 }
 return null;
}
const objectives={
 oakenshield:{label:'Hold linked zones',goal:'Hold the crossroads and one approach at the same time.',win:'The crossroads and an approach held long enough for the travelers to pass.',loss:'The travelers waited: the crossroads and an approach did not remain secure together.'},
 millbrook:{label:'Escort the wagon',goal:'Get the wagon to the far bank. It needs two foot soldiers nearby and a clear route.',win:'The wagon reached the far bank.',loss:'The wagon did not reach the far bank.'},
 ashenford:{label:'Recover the dispatch',goal:'Secure the landing, then carry the dispatch back to the west-road exit.',win:'The dispatch reached the west-road exit.',loss:'The dispatch did not reach the west-road exit.'}
};
function fieldStory(map,outcome,e={}){
 const o=objectives[map];if(!o)return '';
 if(outcome==='won')return o.win;
 if(map==='millbrook'&&Number.isFinite(e.wagonPercent))return 'The wagon reached '+Math.floor(e.wagonPercent)+'% of the route, not the far bank.';
 if(map==='ashenford'&&e.dispatchRecovered===true)return 'The company recovered the dispatch but could not get it out.';
 return o.loss;
}
function dossier(map,outcome,e={}){
 const won=outcome==='won';
 return {map,outcome,copy:fieldStory(map,outcome,e),kind:map==='ashenford'?(won?'dispatch':e.dispatchRecovered?'not-extracted':'dispatch-missing'):
 map==='millbrook'?(won?'wagon':'wagon-stalled'):(won?'crossroads':'crossroads-unheld')};
}
function advance(s,report){
 const w=s.crisis;if(!valid(w)||w.day!==s.stage||w.day>=3)return s.crisis;
 const day=w.day+1,stocks={...w.stocks},posts={...w.posts},log=[...w.log];
 const say=(actor,text)=>log.push({day,actor,text});
 const bank=(actor)=>{stocks[actor]=limit(stocks[actor]+1);};
 function spend(actor,amount){if(stocks[actor]<amount)return false;stocks[actor]-=amount;return true;}
 const ourWin=report.outcome==='won',at=report.map;
 if(ourWin){posts[at]='rowan';say('rowan',fieldStory(at,'won',report.objectives)+' Rowan posts a company watch at '+places[at]+'.');}
 else {const prior=posts[at];if(prior==='rowan')posts[at]='open';say('rowan',fieldStory(at,'lost',report.objectives)+(prior==='rowan'?' Rowan’s watch pulls back as well.':' The council still sits.'));}
 const hold=(actor,place,cost,text)=>{
  if(posts[place]!=='open'||!spend(actor,cost))return false;
  posts[place]=actor;say(actor,text);return true;
 };
 if(day===1){
  if(w.signal==='elara'&&posts.oakenshield==='rowan'&&spend('greenwatch',1)){
   posts.oakenshield='greenwatch';say('greenwatch','Elara spends a supply to take over Rowan’s Oakenshield watch. She holds the crossroads while his company marches.');
  }else if(!hold('greenwatch','oakenshield',1,'Elara spends a supply to staff the abandoned crossroads.')){
   bank('greenwatch');say('greenwatch','Elara stores one supply rather than contest a held crossroads.');
  }
  const cost=w.signal==='cael'?1:2;
  if(!hold('emberheart','ashenford',cost,'Cael spends '+cost+' supply'+(cost===1?'':' crates')+' to post his own watch at Ashenford.')){
   bank('emberheart');say('emberheart','Cael stores a supply rather than force the crossing.');
  }
  bank('reedmark');say('reedmark','Iona stocks the ferry sheds before the bidding.');
  bank('grey');say('grey','Sable takes a paid quay watch and puts one supply aside for the Millbrook bid.');
 }else if(day===2){
  if(!['watch','outbid'].includes(s.contract)){
   bank('grey');say('grey','Sable loses the bid. She saves her money and takes a small quay watch instead.');
  }else if(posts.millbrook!=='rowan'&&spend('grey',2)){
   posts.millbrook='grey';say('grey','Sable spends 2 supplies on her escort contract and leaves a Grey Company watch at Millbrook.');
  }else {bank('grey');say('grey','Sable keeps her provisions rather than contest a staffed ford.');}
  if(!hold('greenwatch','riverbend',1,'Elara pays to staff the vacant Riverbend storehouses.')){
   bank('greenwatch');say('greenwatch','Elara keeps her supply in reserve. The Riverbend storehouses already have a watch.');
  }
  bank('emberheart');say('emberheart','Cael collects one supply from his patrons for the next session.');
  if(posts.millbrook==='grey'){
   bank('reedmark');say('reedmark','Iona counts her stores rather than send a second escort through Sable’s ford.');
  }else if(!hold('reedmark','millbrook',1,'Iona pays to restore the ferry watch.')){
   bank('reedmark');say('reedmark','Iona adds a supply at the ferry while the ford remains staffed.');
  }
 }else {
  for(const actor of seats){
   const post=Object.keys(places).find(site=>posts[site]===actor);
   if(post&&spend(actor,1))say(actor,titles[actor].split(' · ')[0]+' spends one supply keeping '+places[post]+' staffed through the council.');
   else if(post){posts[post]='open';say(actor,'The watch at '+places[post]+' leaves when its pay runs out.');}
  }
 }
 return {...w,day,stocks,posts,log:log.slice(-24)};
}
return {SAVE,titles,places,fresh,valid,signal,pact,route,advance,objectives,fieldStory,dossier};
});
