/* Measured company life. Shared across campaign chapters, not standalone skirmishes. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./conversations.js'),require('../retainer.js'));else root.RiverCompany=factory(root.RiverCampLines,root.RiverRetainer);})(globalThis,(Lines,G)=>{
'use strict';
const SAVE='riverbend.campaign.company.v1', MAX_ENERGY=3;
const chapters=['chapter-one','succession','claim','succession.crisis','claim.crisis'].map(k=>'riverbend.campaign.'+k+'.v1');
const groups={line:['Ward Infantry',['Rook','Sera','Moss','Renn','Dane','Ari','Fenn','Brynn']],pikes:['Pike Guard',['Nessa','Kite','Orrin','Hale','Tobin','Mave']],bows:['Longbows',['Isel','Linn','Jory','Wren','Cato','Mira']],horse:['Light Horse',['Tarin','Shay','Nial','Etta','Owen']]};
const spotlight={
 Rook:{h:'Ward sergeant',portrait:'portraits/rook.webp',line:'I can teach a line to hold, Captain. It’s taking the first step backward that scares them.',
 past:'At Reedbank, nobody wanted to be first to give ground. I swore that my next captain would hear from me before we broke.',
 worry:'Say where we’re to regroup before we march out. Then a retreat is an order, not a shame.'},
 Nessa:{h:'Pike Guard',portrait:'portraits/nessa.webp',line:'I’m not afraid of the charge. I’m afraid we’ll hold it and nobody will tell the second rank where to go.',
 past:'My father made ferries. He taught me to feel for the current before I pushed against it. Pike drill wasn’t so different.',
 worry:'Let the rear rank hear the plan. Don’t make the people you can’t see guess when to move.'},
 Isel:{h:'Longbows',portrait:'portraits/isel.webp',line:'The bow’s easy. It’s knowing which hill not to shoot from that took me a year.',
 past:'I used to mark paths for my sister with chalk. In rain I learned to look for the places people stopped, not the marks themselves.',
 worry:'If the front gives way, tell us where its shelter is. I hate watching archers run past cover because nobody told them it was ours.'},
 Tarin:{h:'Light Horse',portrait:'portraits/tarin.webp',line:'The horses know when we’re lost. They lose confidence before we do.',
 past:'I bought my first horse because everyone else said she was slow. She always came home with the cart.',
 worry:'A clean road back is worth a fast road in. Let me see both before you send me loose.'}
};
const events=[
 {id:'letters',title:'Letters under the mess pot',text:'The pay clerk found a packet addressed to families along the road. It’ll take a little time to get it out before the next march.',options:[{id:'letters-carry',label:'Send the letters home',details:'1 energy. The company sees you made time for them; +1 trust.',cost:1,trust:1},{id:'letters-wait',label:'Keep them safe until next town',details:'No cost. Save your energy for camp.',cost:0}]},
 {id:'medic',title:'A healer’s last lamp',text:'A healer is passing camp. She offers an hour with the wounded in exchange for a meal and two coins.',options:[{id:'medic-hire',label:'Pay for her time',details:'2 coin, no energy. Return up to two named wounded to duty. Only available if someone needs treatment.',cost:0,coin:2,heal:2},{id:'medic-pass',label:'Let her continue downriver',details:'No spend. Your wounded remain in camp.',cost:0}]},
 {id:'stones',title:'The road marked in stones',text:'A traveler offers coin for someone to check an old trail marker, but the route takes Rowan away from the company until dusk.',options:[{id:'stones-check',label:'Walk the marked road',details:'1 energy, +2 camp coin. Less time for your company today.',cost:1,pay:2},{id:'stones-camp',label:'Stay with the company',details:'No change. Keep control of tonight’s plans.',cost:0}]},
 {id:'pots',title:'A spare cooking pot',text:'The cooks are fighting over a single pot. Someone put a spare one up for sale beside the ford.',options:[{id:'pots-buy',label:'Buy the spare pot',details:'1 coin, no energy. Feeding both watches together earns +1 trust.',cost:0,coin:1,trust:1},{id:'pots-rations',label:'Keep the purse closed',details:'No change. The cooks split the watches.',cost:0}]}
];
const reliefNames=['Merrit','Ansel','Dara','Len','Lark','Beck','Senn','Orla','Nell','Vale','Lew','Roan','Tamsin','Perrin'];
const startSlots=()=>Object.entries(groups).flatMap(([r,[role,names]])=>names.map((name,i)=>({id:r+':'+i+':0',slot:r+':'+i,name,role,state:'ready',trust:0,history:[],dialogue:[]})));
const valid=x=>typeof x==='string'&&/^[A-Za-z0-9-]{16,64}$/.test(x);
const slotOK=x=>typeof x==='string'&&/^(line|pikes|bows|horse):[0-7]$/.test(x);
const roll=(salt,day)=>events[(Math.imul(salt,31)+Math.imul(day,37)>>>0)%events.length].id;
function fresh(salt=(Math.random()*0x30000000)>>>0){
 const day=1;
 return {version:1,day,energy:MAX_ENERGY,coin:7,trust:0,drill:0,salt,roster:startSlots(),records:[],serial:0,topics:{},encounter:roll(salt,day),log:[]};
}
function read(raw){
 try{const s=JSON.parse(raw||'null');if(s?.version===1&&Array.isArray(s.roster)&&Array.isArray(s.records)&&Array.isArray(s.log)&&Number.isSafeInteger(s.day)&&s.day>=1&&Number.isSafeInteger(s.coin)&&s.coin>=0&&Number.isSafeInteger(s.energy)&&s.energy>=0)return s;}catch{}
 return fresh();
}
function locked(storage){
 if(!storage)return true;
 return chapters.some(key=>{try{const c=JSON.parse(storage.getItem(key)||'null');return Boolean(c?.pending?.runId||c?.sidePending?.runId);}catch{return false;}});
}
const clamp=(n,max=9)=>Math.max(0,Math.min(max,n));
const active=s=>s.roster.filter(r=>(r.state==='ready'||r.state==='wounded')&&!G?.away(s,r));
const originOf=p=>p.id===p.slot+':0'?'core':'hire';
const regroupKey=p=>p.slot.split(':')[0]+':'+originOf(p);
const attached=p=>['ready','wounded','regrouping'].includes(p.state);
const regroupSquads=s=>[...new Set(s.roster.filter(p=>p.state==='regrouping').map(regroupKey))].map(id=>{
 const [role,origin]=id.split(':');
 return {id,label:groups[role][0]+' ('+(origin==='core'?'core company':'hired troops')+')',count:s.roster.filter(p=>p.state==='regrouping'&&regroupKey(p)===id).length};
});
const roleFor=slot=>groups[slot.split(':')[0]]?.[0]||'Company';
function log(s,message){return {...s,log:[message,...s.log].slice(0,24)};}
function depart(s,d){
 if(!d?.names?.length&&!d?.roles?.length)return s;
 const names=new Set(d.names??[]),roles=new Set(d.roles??[]);
 const group=new Set(s.departedRoles??[]);
 const roster=s.roster.map(p=>{
  if(!attached(p))return p;
  if(!names.has(p.id)&&!roles.has(p.slot.split(':')[0]))return p;
  return {...p,state:'departed',history:[...p.history,d.reason||'Left the company.']};
 });
 for(const role of roles)group.add(role);
 if(roster.every((p,i)=>p===s.roster[i])&&group.size===(s.departedRoles??[]).length)return s;
 return log({...s,roster,departedRoles:[...group]},d.reason||'The company recorded a departure.');
}
function applyDeparture(storage,d){
 if(!d)return true;
 if(!storage)return false;
 try {const s=read(storage.getItem(SAVE)),n=depart(s,d);if(n!==s)storage.setItem(SAVE,JSON.stringify(n));return true;}catch{return false;}
}
function vacancy(s){
 const live=new Set(s.roster.filter(attached).map(p=>p.slot));
 return [...new Set(s.roster.filter(p=>p.state==='dead'&&!live.has(p.slot)&&!s.departedRoles?.includes(p.slot.split(':')[0])).map(p=>p.slot))].map(slot=>({slot,label:roleFor(slot)}));
}
function feasible(s, energy, coin){return s.energy>=energy&&s.coin>=coin;}
function join(s,slot,emergency=false){
 const serial=s.serial+1,name=reliefNames[(serial-1)%reliefNames.length]+(serial>reliefNames.length?' '+Math.ceil(serial/reliefNames.length):'');
 const trooper={id:slot+':'+serial,slot,name,role:roleFor(slot),trust:0,state:'ready',history:[emergency?'Joined on the town watch’s emergency loan.':'Hired at camp.'],dialogue:[]};
 return log({...s,serial,roster:[...s.roster,trooper]},name+' took up a place in '+trooper.role+(emergency?' on the town watch’s emergency loan.':'.'));
}
const INJURY_LIMIT=3;
const streak=p=>Number.isSafeInteger(p.injuryStreak)?clamp(p.injuryStreak,INJURY_LIMIT):p.state==='wounded'||p.regroupReturn==='wounded'?1:0;
function medicalRoll(s,report){
 const mapped=new Map(), notices=[];
 let deaths=0,wounded=0,light=0;
 const personnel=Array.isArray(report?.personnel)?report.personnel:[];
 for(const v of personnel)if(v?.origin!=='loan'&&slotOK(v?.slot)&&['ready','light','wounded','dead'].includes(v.state)&&!mapped.has(v.slot))mapped.set(v.slot,v);
 const update=(p,evidence)=>{
  if(evidence.state==='ready')return streak(p)||p.injury?{...p,injury:null,restLeft:0,injuryStreak:0}:p;
  if(evidence.state==='light'){
   light++;
   const line='Light injury at '+where(report.map)+'. Fit to march; recovers after one day.';
   notices.push(p.name+': '+line);
   return {...p,injury:'light',restLeft:1,injuryStreak:0,history:[...p.history,line]};
  }
  const injuryStreak=Math.min(INJURY_LIMIT,streak(p)+1), fallen=injuryStreak===INJURY_LIMIT;
  if(fallen)deaths++;else wounded++;
  const line=fallen?'Fell at '+where(report.map)+' after three consecutive severe injuries.':
   'Severely injured at '+where(report.map)+' ('+injuryStreak+'/'+INJURY_LIMIT+' consecutive); sits out until treated or rested.';
  notices.push(p.name+': '+line);
  return {...p,state:fallen?'dead':'wounded',injury:fallen?null:'severe',restLeft:fallen?0:3,injuryStreak,history:[...p.history,line]};
 };
 const roster=s.roster.map(p=>{
  if(p.state!=='ready'||G?.away(s,p))return p;
  const e=mapped.get(p.slot);
  if(!e||(typeof e.name==='string'&&e.name!==p.name))return p;
  mapped.delete(p.slot);
  return update(p,e);
 });
 // Extra charter or hired slots join only if they actually took the field.
 for(const [slot,p] of mapped){
  if(roster.some(q=>q.slot===slot))continue;
  const id=slot+':charter',name=typeof p.name==='string'&&p.name.trim()?p.name.slice(0,42):'Relief '+roleFor(slot)+' '+(Number(slot.split(':')[1])+1);
  const base={id,slot,name,role:roleFor(slot),state:'ready',trust:0,history:['Stayed with the company after the contract.'],dialogue:[]};
  roster.push(update(base,p));
 }
 return {roster,notices,deaths,wounded,light};
}
function aftermath(storage,report){
 if(!storage||!Array.isArray(report?.personnel))return null;
 try{
  const a=medicalRoll(read(storage.getItem(SAVE)),report);
  return {wounded:a.wounded,fallen:a.deaths,...(a.light?{light:a.light}:{})};
 }catch{return null;}
}
function applySquadBreaks(roster,report,notices,mixed=false){
 const entries=[],seen=new Set(),reported=new Set();
 for(const p of Array.isArray(report.personnel)?report.personnel:[])
  if(p?.origin!=='loan'&&slotOK(p?.slot)&&['ready','wounded'].includes(p.state))reported.add(p.slot);
 let bond=0;
 for(const row of Array.isArray(report.squadBreaks)?report.squadBreaks.slice(0,32):[]){
  const {role,origin,reply}=row??{},key=role+':'+origin;
  if(!Object.hasOwn(groups,role)||!['core','hire','loan'].includes(origin)||!['cover','yield','tighten','hold'].includes(reply)||seen.has(key))continue;
  seen.add(key);
  const label=groups[role][0]+' ('+({core:'core company',hire:'hired troops',loan:'loaned levy'})[origin]+')';
  let yielded=[];
  if(reply==='yield'&&origin!=='loan'&&Array.isArray(row.yielded)){
   const slots=new Set(row.yielded.slice(0,8).filter(id=>slotOK(id)&&id.startsWith(role+':')&&reported.has(id)));
   roster=roster.map(p=>{
    if(!slots.has(p.slot)||!mixed&&originOf(p)!==origin||!attached(p)||p.state==='regrouping')return p;
    yielded.push(p.slot);
    return {...p,state:'regrouping',regroupReturn:p.state,history:[...p.history,'Left the field at '+where(report.map)+'; unavailable until the squad reforms.']};
   });
  }
  const notice=reply==='hold'&&row.notice===true,loanLost=reply==='hold'&&origin==='loan'&&row.loanLost===true;
  if(reply==='cover'){bond++;notices.push(label+': Rowan covered the pullback. The company remembers.');}
  if(reply==='hold'){bond--;notices.push(label+': ordered to hold despite wavering.'+(notice?' Survivors gave notice in camp.':'')+(loanLost?' The loaned levy was lost.':''));}
  if(yielded.length)notices.push(label+': '+yielded.length+' came off the field and must regroup before marching.');
  entries.push({role,origin,reply,yielded,notice,loanLost});
 }
 return {roster,bond:clamp(bond+2,4)-2,entries};
}
function filed(s,report,{emergency=true,mixed=false}={}){
 if(!report||!valid(report.runId)||!['won','lost'].includes(report.outcome)||s.records.includes(report.runId))return s;
 const day=s.day+1, {roster,notices,deaths}=medicalRoll(s,report);
 if(report.map==='riverbend'&&Number.isSafeInteger(report.garrison?.fallen)&&report.garrison.fallen>0)
  notices.push('The Riverbend garrison lost '+report.garrison.fallen+' defenders; they served separately from Rowan’s marching company.');
 const breaks=applySquadBreaks(roster,report,notices,mixed);
 const pay=report.outcome==='won'?3:1;
 const callback=Array.isArray(report.fallbackReports)&&report.fallbackReports.find(r=>r.speaker==='Rook'&&r.callback===true&&['reserve','hold','direct'].includes(r.choice));
 if(callback)notices.push('Rook brought an overdue fallback report, as he and Rowan discussed at camp.');
 let n={...s,day,energy:MAX_ENERGY,coin:s.coin+pay,trust:clamp(s.trust-Math.min(2,deaths)+breaks.bond),topics:{},encounter:roll(s.salt,day),roster:breaks.roster,
  ...(breaks.entries.length?{fieldBreak:{runId:report.runId,entries:breaks.entries}}:{}),
  ...(callback?{fieldTalk:{callback:true,runId:report.runId}}:{}),records:[...s.records,report.runId],log:[where(report.map)+' dispatch filed. Camp received '+pay+' coin; 3 energy restored.',...notices,...s.log].slice(0,24)};
 // An otherwise completely unplayable company may borrow two real recruits;
 // never revive a casualty or refill a worn company automatically.
 if(emergency&&(!n.guildWatch||n.guildWatch.phase==='closed')&&!(n.departedRoles?.length||n.roster.some(p=>p.state==='departed'||p.state==='regrouping'))&&n.roster.filter(p=>p.state==='ready').length<2){
  for(const v of vacancy(n).slice(0,2-n.roster.filter(p=>p.state==='ready').length))n=join(n,v.slot,true);
  const short=2-n.roster.filter(p=>p.state==='ready').length;
  if(short>0){
   const helped=n.roster.filter(p=>p.state==='wounded').slice(0,short),ids=new Set(helped.map(p=>p.id));
   if(helped.length)n=log({...n,roster:n.roster.map(p=>ids.has(p.id)?{...p,state:'ready',injury:null,restLeft:0,injuryStreak:streak(p),history:[...p.history,'Treated by the town watch under the emergency muster rule.']}:p)},'The town watch treated '+helped.map(p=>p.name).join(' and ')+'. The company can march, but the rest of the wounded stay behind.');
  }
 }
 if(s.guildWatch&&s.guildWatch.phase!=='closed'){
  const income=G?.stipend(s,day)??0,fee=Math.ceil(s.roster.filter(attached).length/16),paid=Math.min(n.coin+income,fee),short=fee-paid;
  n={...n,coin:n.coin+income-paid,arrears:(n.arrears??0)+short,trust:clamp(n.trust-Number(short>0))};
  n=log(n,'Day '+day+' · '+paid+' coin paid in wages'+(income?' · Guild stipend +'+income+' coin':'')+'.');
 }
 const final=G?.tick(n)??n;
 const diary=globalThis.RiverChronicleState||(typeof module==='object'&&module.exports?require('../chronicle-state'):null);
 return diary?.put(final,{id:'battle:'+report.runId,title:where(report.map)+' dispatch',
  tag:'Battle filed',copy:(report.outcome==='won'?'Objective won. ':'Objective not completed. ')+(report.reason??'') ,
  art:({briar:'camp','briar-remnant':'rain-road',frostcrag:'frostcrag-town',ashenford:'ashenford-town'})[report.map]??report.map,effects:['+'+pay+' camp coin',...(notices?.filter(v=>v.includes('injur')||v.includes('Fell')).slice(0,4)??[])]})??final;
}
const where=key=>({millbrook:'Millbrook Ford',oakenshield:'Oakenshield Glade',riverbend:'Riverbend',briar:'Briar-Ridge','briar-remnant':'The north road',ashenford:'Ashenford Canyon',frostcrag:'Frostcrag Pass'})[key]||'the field';
function file(storage,report){
 if(!storage||!report||!valid(report.runId))return false;
 try{const s=read(storage.getItem(SAVE)),next=filed(s,report);if(next!==s)storage.setItem(SAVE,JSON.stringify(next));return true;}catch{return false;}
}
function nextDay(s,{rest=true,dry=false}={}){
 const day=s.day+1,healed=[];
 const roster=s.roster.map(p=>{
  if(p.state==='dead'||p.state==='departed'||p.state==='regrouping'||p.state!=='wounded'&&p.injury!=='light')return p;
  if(p.state==='wounded'&&(!rest||s.guildWatch?.phase==='returning'&&G?.away(s,p)))return p;
  const left=Math.max(0,(p.restLeft|| (p.state==='wounded'?3:1))-(p.state==='wounded'&&dry?2:1));
  if(left)return {...p,restLeft:left};
  healed.push(p.name);
  return {...p,state:'ready',injury:null,restLeft:0,injuryStreak:streak(p),history:[...p.history,'Recovered by resting.']};
 });
 return {...s,day,energy:MAX_ENERGY,topics:{},encounter:roll(s.salt,day),roster,
   log:healed.length?['Recovered: '+healed.join(', ')+'.',...s.log].slice(0,24):s.log};
}
function ridgeHires(s){
 const occupied=new Set(s.roster.filter(attached).map(p=>p.slot)), slots=[];
 for(const role of ['pikes','bows','line','horse'])for(let i=0;i<8;i++){
   const k=role+':'+i;
   if(!occupied.has(k)&&!s.departedRoles?.includes(role))slots.push(k);
 }
 if(slots.length<4)return s;
 return slots.slice(0,4).reduce((c,k)=>join(c,k),s);
}
function moveToDay(storage,day){
 if(!storage||!Number.isSafeInteger(day)||day<1||locked(storage))return false;
 try{
  const s=read(storage.getItem(SAVE));
  if(day>s.day)storage.setItem(SAVE,JSON.stringify(log({...s,day,energy:MAX_ENERGY,topics:{},encounter:roll(s.salt,day)},'Day '+day+' on the Riverbend road. No battle pay or automatic treatment.')));
  return true;
 }catch{return false;}
}
function profile(storage){
 if(!storage)return null;
 try{
  let raw=storage.getItem(SAVE);
  if(!raw){const s=fresh();raw=JSON.stringify(s);storage.setItem(SAVE,raw);}
  const s=read(raw);
  const living=s.roster.filter(attached);
  return {roster:living.concat(s.roster.filter(p=>['dead','departed'].includes(p.state)&&!living.some(a=>a.slot===p.slot))).map(p=>({slot:p.slot,name:p.name,state:G?.away(s,p)&&attached(p)?'regrouping':p.state,...(G?.away(s,p)&&attached(p)?{duty:'granary'}:{}),origin:originOf(p),injury:p.injury??null,injuryStreak:streak(p)})),trust:s.trust,bond:s.trust,drill:s.drill,departedRoles:s.departedRoles??[],rookSpeakUp:!s.fieldTalk?.callback&&active(s).some(p=>p.name==='Rook'&&p.dialogue?.some(d=>d.topic==='ask'&&d.option==='principled'))};
 }catch{return null;}
}
function actions(p){
 const a=spotlight[p.name];
 return {line:a?.line||p.name+' sits by the company fire, listening to the watches change.',
  past:a?.past||'I signed on so my family wouldn’t have to live off the next harvest alone. I don’t say that much around the pay table.',
  worry:a?.worry||'When the road looks finished, tell us what we’re saving and where we’ll meet. A clear order means more than a grand speech.'};
}
function previews(s,p){
 if(!Lines||!active(s).includes(p))return [];
 const memories=p.dialogue??[];
 return Lines.lineFor(p).filter(topic=>topic.id!=='follow'||memories.some(m=>m.topic==='ask'||m.topic==='listen')).map(topic=>{
  const memory=memories.find(r=>r.topic===topic.id);
  const model=topic.model&&Lines.models[topic.model]||null;
  const replies=topic.replies.map(r=>{
   const trust=clamp((p.trust??0)+r.trust,2)-(p.trust??0);
   const company=clamp(s.trust+r.company)-s.trust;
   return {...r,applied:{trust,company},affordable:feasible(s,r.energy,r.coin),atLimit:trust!==r.trust,companyAtLimit:company!==r.company};
  });
  return {...topic,model,memory,answered:!!memory,replies};
 });
}
function act(s,a,{expand=false}={}){
 const fail=message=>({state:s,message,ok:false});
 const success=(state,message)=>({state:log(state,message),message,ok:true});
 if(!a)return fail('Choose an action.');
 if(a.type==='regroup-coin'||a.type==='regroup-energy'){
  const squad=regroupSquads(s).find(g=>g.id===a.id),coin=Number(a.type==='regroup-coin'),energy=1-coin;
  if(!squad)return fail('That squad is no longer regrouping.');
  if(!feasible(s,energy,coin))return fail('Reform requires '+(coin?'1 camp coin.':'1 energy.'));
  const roster=s.roster.map(p=>{
   if(p.state!=='regrouping'||regroupKey(p)!==a.id)return p;
   const {regroupReturn,...person}=p;
   return {...person,state:regroupReturn==='wounded'?'wounded':'ready',injuryStreak:streak(p),history:[...p.history,'Regrouped at camp.']};
  });
  return success({...s,energy:s.energy-energy,coin:s.coin-coin,roster},squad.label+' reformed. Any wounded still need treatment.');
 }
 if(a.type==='train'){
  if(s.drill>=4)return fail('The company has mastered this drill.');
  if(!feasible(s,2,1))return fail('Drill requires 2 energy and 1 camp coin.');
  return success({...s,energy:s.energy-2,coin:s.coin-1,drill:s.drill+1},'The company drilled together. Their field discipline improved.');
 }
 if(a.type==='reply'){
  const t=a.id?.match(/^(.*):(listen|ask|follow):(principled|pragmatic|guarded|sharp)$/);
  if(!t)return fail('Choose one of Rowan’s spoken replies.');
  const [,id,topic,pick]=t,p=active(s).find(v=>v.id===id);
  if(!p)return fail('That company member is gone.');
  const scene=previews(s,p).find(k=>k.id===topic);
  if(!scene||scene.answered)return fail('This conversation is not available or has already been recorded.');
  const r=scene.replies.find(k=>k.id===pick);
  if(!r?.affordable)return fail('Not enough camp energy or coin for that reply.');
  const {trust,company}=r.applied, key=p.id+':'+topic;
  const memory={topic,option:r.id,tone:r.tone,line:r.line,copy:r.reply,energy:r.energy,coin:r.coin,trust,company};
  const next={...s,energy:s.energy-r.energy,coin:s.coin-r.coin,trust:s.trust+company,topics:{...s.topics,[key]:true},
   roster:s.roster.map(v=>v===p?{...p,trust:(p.trust??0)+trust,dialogue:[...(p.dialogue??[]),memory]}:v)};
  const result=[trust?(trust>0?'+':'−')+Math.abs(trust)+' personal trust':'Personal trust unchanged',company?(company>0?'+':'−')+Math.abs(company)+' company trust':'company trust unchanged'];
  return success(next,'Spoke with '+p.name+' ('+r.tone.toLowerCase()+'). '+result.join('; ')+'.');
 }
 if(a.type==='talk'){
  const requested=a.id?.match(/^(.*):(listen|ask)$/),id=requested?.[1]??a.id, topic=requested?.[2]??'listen';
  const p=active(s).find(v=>v.id===id);
  if(!p)return fail('That company member is gone.');
  const key=p.id+':'+topic;
  if(s.topics[key])return fail('You have already discussed that with '+p.name+' today.');
  if(p.dialogue?.some(r=>r.topic===topic))return fail('They already told you that story.');
  if(!feasible(s,1,0))return fail('A real conversation takes 1 energy.');
  const copy=actions(p)[topic==='listen'?'past':'worry'];
  return success({...s,energy:s.energy-1,trust:clamp(s.trust+1),topics:{...s.topics,[key]:true},roster:s.roster.map(v=>v===p?{...p,trust:clamp(p.trust+1,2),dialogue:[...(p.dialogue||[]),{topic,copy}]}:v)},p.name+': '+copy);
 }
 if(a.type==='treat'){
  const p=s.roster.find(v=>v.id===a.id&&v.state==='wounded'&&!G?.away(s,v));
  if(!p)return fail('That company member is not wounded.');
  if(!feasible(s,1,1))return fail('Treatment requires 1 energy and 1 camp coin.');
  return success({...s,energy:s.energy-1,coin:s.coin-1,roster:s.roster.map(v=>v===p?{...p,state:'ready',injury:null,restLeft:0,injuryStreak:streak(p),history:[...p.history,'Tended at camp and returned to duty.']}:v)},p.name+' was tended and can march again.');
 }
 if(a.type==='recruit'){
  if(!(expand?slotOK(a.id)&&!s.roster.some(p=>p.slot===a.id&&attached(p)):vacancy(s).some(v=>v.slot===a.id)))return fail('Choose a vacant place in the roster.');
  if(!feasible(s,1,3))return fail('A recruit needs 1 energy and 3 camp coin.');
  const n=join({...s,energy:s.energy-1,coin:s.coin-3},a.id);
  return {state:n,message:n.log[0],ok:true};
 }
 if(a.type==='encounter'){
  const e=events.find(x=>x.id===s.encounter), o=e?.options.find(x=>x.id===a.id);
  if(!o)return fail('That encounter has already been resolved.');
  const cost=o.coin||0;const wounded=s.roster.filter(p=>p.state==='wounded'&&!G?.away(s,p));
  if(o.heal&&!wounded.length)return fail('Nobody needs the healer today.');
  if(!feasible(s,o.cost,cost))return fail('The company cannot afford that choice today.');
  const healed=new Set(wounded.slice(0,o.heal||0).map(p=>p.id));
  return success({...s,encounter:null,energy:s.energy-o.cost,coin:s.coin-cost+(o.pay||0),trust:clamp(s.trust+(o.trust||0)),
   roster:s.roster.map(p=>healed.has(p.id)?{...p,state:'ready',injury:null,restLeft:0,injuryStreak:streak(p),history:[...p.history,'Treated by the traveling healer.']}:p)},e.title+': '+o.label+(healed.size?' · '+wounded.slice(0,healed.size).map(p=>p.name).join(', ')+' returned to duty.':'.'));
 }
 return fail('Not an available camp action.');
}
function view(s){
 const e=events.find(e=>e.id===s.encounter);
 return {day:s.day,energy:s.energy,coin:s.coin,trust:s.trust,drill:s.drill,watch:s.guildWatch?.phase&&s.guildWatch.phase!=='closed'?s.guildWatch:null,brief:(s.guildWatch&&s.guildWatch.phase!=='closed'?'Named troops on the Granary Watch are away from camp. ':'')+'Light injuries clear overnight. Severe injuries need treatment or three rest days.'+(s.dryCamp?' Briar-Ridge makes camp recovery faster during Chapters I and II.':''),
  people:s.roster.filter(p=>!G?.away(s,p)).map(p=>{const a=actions(p),c=spotlight[p.name];
   return {...p,injuryStreak:streak(p),role:c?.h||p.role,portrait:c?.portrait||null,line:a.line,reply:p.dialogue?.at(-1)?.copy||null,
    conversations:previews(s,p)};
  }),encounter:e?{...e,options:e.options.map(o=>({...o,ready:feasible(s,o.cost,o.coin||0)&&(!o.heal||s.roster.some(p=>p.state==='wounded'&&!G?.away(s,p)))}))}:null,
  vacancies:vacancy(s),regrouping:regroupSquads(s),log:s.log};
}
return {SAVE,MAX_ENERGY,INJURY_LIMIT,depart,applyDeparture,read,fresh,view,act,profile,file,filed,aftermath,locked,moveToDay,nextDay,ridgeHires};
});
