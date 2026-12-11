(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CrownClaim=api;
})(globalThis,()=>{
 'use strict';
 const SAVE='riverbend.campaign.claim.v1', PREVIOUS='riverbend.campaign.succession.v1';
 const key=id=>'riverbend.campaign.result.'+id;
 const idOK=id=>typeof id==='string'&&/^[a-zA-Z0-9-]{16,64}$/.test(id);
 const lore={
   ash:{map:'ashenford',name:'Ashenford Canyon',short:'Dispatch road',pin:[74.3,79.3],detail:'Take the bridge landing, retrieve the dispatch, and carry it back to the west-road exit. The council can read it only if it comes out.'},
   oak:{map:'oakenshield',name:'Oakenshield Glade',short:'Forest road',pin:[8.5,53.5],detail:'Hold the crossroads and either approach together. A secured route lets witnesses reach the hearing.'},
   mill:{map:'millbrook',name:'Millbrook Ford',short:'Supply road',pin:[54.6,81.8],detail:'Escort the wagon to the far bank. The driver waits for two foot soldiers and a clear route.'}
 };
 const sites=Object.fromEntries(Object.values(lore).map(x=>[x.map,x]));
 const books=[
  {id:'intel',speaker:'Lady Elara',portrait:'elara',seal:'♛',title:'The missing toll book',model:'Value of information',
   quote:'Cael has sworn that he paid for the crossing. I have a receipt with no seal, a frightened clerk, and a council running out of patience. Do you buy proof, or keep that silver for your company?',
   explain:'Buy information only when it could change which road you take or what you promise on arrival.',
   choices:[
    {id:'verify',title:'Pay for the toll records',text:'Get the guides’ approach notes and corroborate the claim at council. Spend silver you could have used to train.',cost:2},
    {id:'conserve',title:'Keep the pay chest closed',text:'Skip private verification. The council lends its muster charter instead: a pikeman and 18 extra seconds, if the contracted slot is available.',cost:0}
   ]},
  {id:'pay',speaker:'Lady Iona of Reedmark',portrait:'iona',seal:'◆',title:'The last pay chest',model:'Find the bottleneck',
   quote:'We can buy another sword, or make the swords we have stand together. A filled order book won’t get the company home. Which shortage are we solving?',
   explain:'Name what is limiting the company, then spend there. Drill improves staying power; another recruit adds a body; keeping the pay chest may protect the aftermath.',
   choices:[
    {id:'train',title:'Drill the infantry',text:'Spend 3 silver for battle training. Passes the train order to the deployed company.',cost:3},
    {id:'hire',title:'Hire a company recruit',text:'Spend 2 silver and 1 supply. Passes the hire order to this battle.',cost:2,supply:1},
    {id:'reserve',title:'Keep our reserves',text:'Use only the preparation your company already brings. Keep the pay chest and supplies for after the crossing.',cost:0}
   ]},
  {id:'terms',speaker:'Prince Cael',portrait:'cael',seal:'♞',title:'What are you asking us to swear?',model:'Opportunity cost',
   quote:'Stand for the crown yourself, back one of us, or bind all three to a compact. But you cannot ask me to be both your rival and your spare vote.',
   explain:'Every pledge closes a door. Ask which alternative you are giving up, and whether you could live with that bargain even after a defeat.',
   choices:[
    {id:'claim',title:'Press Rowan’s claim',text:'Take the risk of claiming in your own name. The council still needs reasons to trust you after the fight.',cost:0},
    {id:'elara',title:'Stand behind Elara',text:'Give up your immediate claim in return for a hearing under Elara’s seal. It matters if you promised Cael instead.',cost:0},
    {id:'cael',title:'Stand behind Cael',text:'Give up your immediate claim in return for a hearing backed by Cael’s supporters. It matters if you promised Elara instead.',cost:0},
    {id:'compact',title:'Bind the houses to a compact',text:'Offer shared authority rather than a personal crown. This requires enough trust to outlast the battle.',cost:0}
   ]}
 ];
 const get=(storage,k)=>{try{return JSON.parse(storage.getItem(k));}catch{return null;}};
 const previous=(storage,crisis=false)=>{const p=get(storage,crisis?'riverbend.campaign.succession.crisis.v1':PREVIOUS);return p?.version===1&&p.stage===3&&Array.isArray(p.records)&&p.records.length===3?p:null;};
 const count=(v,base=0,hi=150)=>Number.isFinite(v)?Math.max(0,Math.min(Math.trunc(v),hi)):base;
 const pick=(v,options,base=null)=>options.includes(v)?v:base;
 function inheritedReport(p){
  const r=p?.records?.[2];if(!p?.crisis||!r)return null;
  if(r.dossier)return r.dossier;
  const won=r.outcome==='won', keys={ashenford:['dispatch','dispatch-missing'],millbrook:['wagon','wagon-stalled'],oakenshield:['crossroads','crossroads-unheld']};
  return keys[r.map]?{map:r.map,outcome:r.outcome,kind:keys[r.map][won?0:1],copy:sites[r.map].name+' · '+(won?'objective completed':'objective not completed')+'.'}:null;
 }
 function newerLedger(s,p){
  const id=p?.records?.[2]?.runId;
  return !!(s&&p?.crisis&&idOK(id)&&s.sourceRun!==id);
 }
 function start(p=null){
  return {version:1,stage:0,source:p?'Chapter II ledger':'Fresh muster (no Chapter II history)',
   silver:count(p?.silver,12),supply:count(p?.supply,3,30),renown:count(p?.renown,0),
   trust:Object.fromEntries(['greenwatch','emberheart','reedmark'].map(k=>[k,count(p?.trust?.[k],0,25)])),
   hero:pick(p?.hero,['mara','edwin']),investment:pick(p?.investment,['train','hire'],p?.trained?'train':null),
   trained:!!p?.trained,bond:count(p?.bond,0,3),married:!!p?.married,
   pledge:pick(p?.pledge,['free','elara','cael'],'free'),opening:pick(p?.opening,['rescue','patronage']),
   ...(p?.road?{road:{...p.road}}:{}),...(['heard','missed','unheard'].includes(p?.guildReport?.witness)?{guildReport:{witness:p.guildReport.witness}}:{}),region:p?.crisis?{...p.crisis.posts}:null,sourceRun:p?.records?.[2]?.runId??null,priorReport:inheritedReport(p),peopleFirst:['kept','broken'].includes(p?.peopleFirst?.outcome)?{...p.peopleFirst}:null,earlierToll:p?.previous?.[0]?.contract?.asked===true?'harl':null,patronageResult:p?.patronageResult??null,carried:(p?.records||[]).slice(0,3).map(v=>({map:v.map,outcome:v.outcome})),decisions:{},pending:null,records:[],final:null,map:'ashenford'};
 }
 function current(s){
  const book=books[s.stage];if(!book||s.stage!==0||!s.priorReport)return book??null;
  const received={dispatch:'“We have the dispatch. That gives us something to read aloud; it doesn’t tell us if Cael paid the toll.”',
   'not-extracted':'“Your company found the dispatch but couldn’t bring it out. I can’t ask the council to rule on a document it hasn’t seen.”',
   'dispatch-missing':'“We didn’t get the dispatch. I have an unsigned receipt and a clerk who wants to talk.”',
   wagon:'“The wagon came through. We know who was there, not whether Cael paid the toll.”',
   'wagon-stalled':'“The wagon never reached the far bank. We’ll have to hear the crossing’s account another way.”',
   crossroads:'“The crossroads held long enough for the witnesses to arrive. Now I want to check what they were told about the toll.”',
   'crossroads-unheld':'“The crossroads didn’t stay open. Some of the witnesses haven’t reached us.”'};
  const named=s.earlierToll==='harl'?' Iona’s clerk saw Harl take the flour at Millbrook, not who authorized it.':'';
  return {...book,quote:(received[s.priorReport.kind]??book.quote).replace(/[“”]/g,'')+named+' Can we spare the silver to check the toll records?'};

 }

 function valid(s){
   return s?.version===1&&Number.isInteger(s.stage)&&s.stage>=0&&s.stage<=4&&['silver','supply','renown'].every(k=>Number.isFinite(s[k])&&s[k]>=0)
    &&s.decisions&&s.trust&&Array.isArray(s.records)&&s.records.length===(s.stage===4?1:0)
    &&Object.hasOwn(sites,s.map)&&(!s.pending||s.stage===3&&idOK(s.pending.runId)&&s.pending.map===s.map)
    &&(s.stage!==4||typeof s.final?.title==='string');
 }
 const read=(storage,crisis=false)=>{const s=get(storage,crisis?'riverbend.campaign.claim.crisis.v1':SAVE);return valid(s)?s:null;};
 function affordable(s,c){return !!c&&s.silver>=c.cost&&s.supply>=(c.supply||0);}
 function decide(s,choice){
  const b=current(s),c=b?.choices.find(x=>x.id===choice);
  if(!affordable(s,c)||s.pending)return null;
  const decision={id:c.id,label:c.title,cost:c.cost,supply:c.supply||0};
  return {...s,stage:s.stage+1,silver:s.silver-c.cost,supply:s.supply-decision.supply,
   decisions:{...s.decisions,[b.id]:decision},investment:b.id==='pay'&&c.id!=='reserve'?c.id:s.investment};
 }
 const setMap=(s,map)=>!s.pending&&s.stage===3&&sites[map]?{...s,map}:null;
 function prep(s){
  const verification=s.decisions.intel?.id==='verify';
  return {prep:verification?'guides':'charter',stance:verification?'cautious':'aggressive',
   hero:s.hero,investment:s.investment,intel:verification};
 }
 function sableBacking(s){
  const road=s.road;
  return road?.sableSpared===true&&!['closed','offended'].includes(road.sable)&&
   !road.ending&&!['alone','subordinate'].includes(road.party);
 }
 function launch(s,runId){
  if(s.stage!==3||s.pending||!idOK(runId)||!sites[s.map])return null;
  const reputation=s.road?.ch1_parley_pressed===true?'pressed':s.road?.ch1_parley_spared===true?'spared':null;
  const owner=s.region?.[s.map];
  const regional=['grey','emberheart','greenwatch'].includes(owner)?{owner,penalty:0}:null;
  return {...s,pending:{runId,map:s.map,...prep(s),...(reputation?{roadReputation:reputation}:{}),...(regional?{regional}:{})}};
 }
 function url(p){return p&&idOK(p.runId)&&sites[p.map]?'../../campaign-field/index.html?'+new URLSearchParams({map:p.map,run:p.runId,chapter:'claim'}):null;}
 function retreat(s){return s.stage===3&&s.pending?{...s,pending:null}:null;}
 // Evidence describes what was filed, never who gave an order unless the record establishes that.
 function hearingEvidence(s,r=null){
  const witness=s.road?.witness;
  const testimony={present:'The Oakenshield toll-clerk described the riders he saw. He could not say who sent them.',
   disclosed:'Hal read the toll-clerk’s statement and recorded the guild payment beside it. The account stays on file, with that limitation.',
   dismissed:'Rowan set the toll-clerk’s statement aside. The council did not count it as testimony.'}[witness];
  const kind=s.priorReport?.kind;
  const brought=s.records?.[0]?.dispatchExtracted===true||r?.objectives?.dispatchExtracted===true;
  const left=s.records?.[0]?.dispatchExtracted===false||r?.objectives?.dispatchExtracted===false;
  const document=brought?'The final dispatch was carried out and entered on the record. It does not by itself name who authorized the levy.':
    kind==='dispatch'?'The earlier Ashenford dispatch is on file. It does not by itself name who authorized the levy.':
    left||kind==='not-extracted'||kind==='dispatch-missing'?'No Ashenford dispatch was filed. The council cannot quote what it never received.':null;
  const checked=s.decisions?.intel?.id==='verify';
  const lines=[testimony,document].filter(Boolean);
  if(s.guildReport?.witness==='heard')lines.push('The granary clerk saw Guild carts marked for the east road. He could not identify who ordered the shipment.');
  if(s.guildReport?.witness==='missed')lines.push('The granary clerk left before Rowan arrived. The council has no statement from him.');
  if(!lines.length)lines.push('No outside witness statement or recovered dispatch is recorded here.');
  lines.push(checked?'Iona admitted the checked toll records as corroboration. They do not prove who gave the original order.':
    'Iona would not certify who gave the order. Any agreement the houses reached rested on terms they were willing to sign, not on that accusation.');
  return lines;
 }
const reportLedger=()=>globalThis.RiverDispatchLedger||(typeof module==='object'&&module.exports?require('../dispatch-ledger'):null);
 function verdict(s,r,company){
  const won=r.outcome==='won',scope=s.decisions.terms.id;
  const verified=s.decisions.intel.id==='verify';
  const returned=Number.isSafeInteger(r.objectives?.stages)?r.objectives.stages:0;
  const favor=Object.values(s.trust).reduce((a,n)=>a+n,0)+Math.min(5,s.renown);
  const loyal=s.pledge==='free'||scope===s.pledge||scope==='compact';
  const arrival=s.opening==='rescue'?2:s.opening==='patronage'&&s.pledge!=='free'?(loyal?1:-2):0;
  // A win helps, but an unpopular claim still needs public proof or allies.
  const civic=s.road?.civic;
  const standing=Number.isFinite(civic)?(civic>=8?1:civic<=2?-1:0):0;
  const greySupport=scope==='compact'&&sableBacking(s);
  const People=globalThis.RiverPeopleFirst||(typeof module==='object'&&module.exports?require('../people-first'):null);
  const peopleFirst=People?.atCrossing(s,company);
  const backing=(peopleFirst?.vouch?1:0)+(greySupport?1:0)+favor+(won?2:0)+(verified?2:0)+(loyal?1:-2)+arrival+standing;
  let title,text;
  if(scope==='claim'&&backing>=8){
    title='Rowan takes the oath';
    text='The council accepts Rowan on terms the houses can enforce. Elara keeps the seal of audit; Cael gives up the barracks only when the oath is read aloud.';
  }else if(scope==='claim'){
    title='A captain, not yet a crown';
    text='The crossing gave Rowan a hearing, not the votes. Elara and Cael agree that the company keeps its charter while the seat stays contested.';
  }else if(scope==='compact'&&backing>=5){
    title='Three signatures, one realm';
    text='Elara holds the seal, Cael answers for the garrison, and Rowan keeps the charter. No one can reopen the crossing by decree alone.';
  }else if(scope==='compact'){
    title='A truce on paper';
    text='The siblings stop short of power-sharing. They accept a season of joint patrols, with the question of the crown still open.';
  }else{
    const name=scope==='elara'?'Elara':'Cael';
    title=name+' takes the lead';
    text=loyal?name+' makes good on the hearing. Rowan can keep the company independent; the other sibling stays at council under a witnessed truce.':
    name+' accepts the support but the broken earlier pledge follows Rowan into public debate. The company keeps its charter, not an unrestricted place at court.';
  }
  let callback=s.opening==='rescue'?'The people you helped in Chapter II arrive in person. Their account counts in the vote even if the field was lost.':
    s.opening==='patronage'?(loyal?'The patrons who funded your first bargain honor the pledge you kept.':'The patrons repeat the pledge you broke before the assembled houses.'):'No Chapter II witnesses were brought into this standalone start.';
  if(s.opening==='patronage'&&s.patronageResult){
   callback=s.patronageResult==='honored'?'Cael’s quartermaster confirms your oath bought a supply at the crossing.':
    s.patronageResult==='repaid'?'Cael confirms his advance was repaid. Paying back a loan was not the same as swearing an oath.':
    'Cael’s clerk notes that part of the advance is still owed. The debt is not an oath of allegiance.';
   if(!loyal)callback+=' The chamber also hears which earlier pledge you broke.';
   else if(scope==='compact'&&s.pledge!=='free')callback+=' The compact gives both siblings a place; it does not erase the earlier oath.';
  }
  const bond=s.married?'Iona keeps her own commission in Reedmark. The two privately agree that naming a successor, if they decide to, will require both signatures.':
   s.bond>=2?'Iona chooses to remain as a partner in the negotiations, not as a condition of the settlement.':
   'Iona takes the independent Reedmark seat. No alliance, marriage or successor is declared on her behalf.';
  const rivalSpeaker=greySupport||s.region?.[r.map]==='grey';
  const rival=greySupport?'My people came home because you let them, Rowan. I’ll ask the road wardens to back your compact. I can’t speak to who signed that levy.':rivalSpeaker?(won?'The Grey watch saw you complete the objective. Sable asks that the council keep her contract separate from its judgment.':
   'Sable’s watch was already on this road. The field result does not decide who sits in council.'):
   won?'The field objective was completed. The witnesses still have to speak.':'The field objective was not completed. The council still hears the witnesses it has.';

  const audit='Field report: '+(won?'objective won':'objective lost')+' · '+reportLedger().formatTime(r.elapsedSeconds)+(returned?' · '+returned+' stage'+(returned===1?'':'s')+' secured':'')+'.';
  const immediate='You spent '+(s.decisions.intel.cost+s.decisions.pay.cost)+' silver and '+s.decisions.pay.supply+' supply before this fight. '+(verified?'The guide report counted as corroboration.':'You didn’t pay to verify the toll records; no guide report could back that account.');
  const feedback='The battle added '+(won?'8 silver, 1 supply and 2 renown':'3 silver and no renown')+' to the company. The verdict used the trust and renown you brought into the fight, plus '+(won?'a victory':'no victory bonus')+'. Pay can buy readiness; readiness can earn more pay; neither buys loyalty outright.';
  return {title,text,callback,peopleFirst,bond,rival,rivalSpeaker,audit,backing,greySupport,immediate,feedback,evidence:hearingEvidence(s,r),lesson:'What did you give up: better information, a better-prepared company, or your own claim? Would you accept that same trade if the battlefield result were reversed?'};
 }
const shotEngine=()=>globalThis.RiverShot||(typeof module==='object'&&module.exports?require('../call-your-shot'):null);
 function accept(s,r,company){
  if(s.stage!==3||!s.pending||!r||r.runId!==s.pending.runId||r.map!==s.pending.map||
    !['won','lost'].includes(r.outcome)||!Number.isFinite(r.elapsedSeconds)||r.elapsedSeconds<0||s.records.some(v=>v.runId===r.runId))return null;
  if(s.region&&r.objectives?.mode&&r.objectives.mode!==({millbrook:'escort',oakenshield:'linked',ashenford:'dispatch'})[s.pending.map])return null;
  const won=r.outcome==='won',payout=won?8:3;
  const battleRoad=(globalThis.RiverRoad||(typeof module==='object'&&typeof require==='function'?require('../road-ledger.js'):null))?.afterBattle(s,r)??s.road;
  return {...s,...(battleRoad?{road:battleRoad}:{}),stage:4,pending:null,silver:s.silver+payout,supply:s.supply+(won?1:0),renown:s.renown+(won?2:0),
   records:[{objectives:reportLedger().objectiveEvidence(r.objectives),shot:shotEngine()?.compare(s.pending.travel,r),runId:r.runId,map:r.map,outcome:r.outcome,elapsedSeconds:r.elapsedSeconds,payout,...(typeof r.objectives?.dispatchExtracted==='boolean'?{dispatchExtracted:r.objectives.dispatchExtracted}:{}),reason:typeof r.reason==='string'?r.reason.slice(0,130):'Field dispatch filed.'}],
   final:verdict(s,r,company)};
 }
 return {SAVE,PREVIOUS,key,idOK,sites,books,previous,start,read,current,affordable,decide,setMap,prep,launch,url,retreat,accept,newerLedger,hearingEvidence,sableBacking};
});
