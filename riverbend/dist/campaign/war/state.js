(function(root,factory){
 const api=factory(typeof module==='object'&&module.exports?require('../camp/company.js'):root.RiverCompany);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.RiverWar=api;
})(globalThis,C=>{
 'use strict';
 const SAVE='riverbend.war.v1';
 const STEPS=[
  {map:'briar',name:'Briar-Ridge',type:'Ambush',order:'Start on both sides of the forest road. Break the patrol or let it withdraw under terms.',pay:5,at:[16,60]},
  {map:'millbrook',name:'Millbrook Ford',type:'Escort',order:'Keep two foot soldiers with the supply wagon and open the road to the far bank.',pay:7,at:[52,82]},
  {map:'oakenshield',name:'Oakenshield Glade',type:'Control points',order:'Control the crossroads and either approach together for 12 seconds.',pay:7,at:[10,44]},
  {map:'riverbend',name:'Riverbend',type:'Hold',order:'Hold the keep until relief arrives. Your company fights alongside the town garrison.',pay:9,at:[55,51]},
  {map:'frostcrag',name:'Frostcrag Pass',type:'Hold',order:'Take the gate approach and hold the circle for 11 seconds. The fortress itself is outside the objective.',pay:8,at:[48,21]},
  {map:'ashenford',name:'Ashenford Canyon',type:'Assault',order:'Storm the bridge landing, then clear the ruined courtyard. Move the foot line through the rubble.',pay:10,at:[80,72]},
  {map:'ashenford',name:'Ashenford Extraction',type:'Recover and extract',order:'Secure the bridge, take the dispatch with foot soldiers, then move the carrier to the west road.',pay:11,at:[88,62]}
 ];
 const roles={line:'Ward Infantry',pikes:'Pike Guard',bows:'Longbows',horse:'Light Horse'};
 const capacity=8, maxLevel=3, restCost=2;
 const validId=id=>typeof id==='string'&&/^[A-Za-z0-9-]{16,64}$/.test(id);
 const roleOf=p=>p.slot.split(':')[0];
 const slot=(role,i)=>role+':'+i;
 const isLive=p=>p.state==='wounded'||p.state==='ready'||p.state==='regrouping';
 const hpBonus=level=>level*10;
 const trainCost=level=>3+level*2;
 function fresh(){
  const company=C.fresh();
  return {version:1,stage:0,company:{...company,coin:6,roster:company.roster.filter(p=>Number(p.slot.split(':')[1])<({line:6,pikes:5,bows:5,horse:4})[roleOf(p)])},
   levels:Object.fromEntries(Object.keys(roles).map(role=>[role,0])),pending:null,reports:[]};
 }
 function read(storage){
  try{
   const data=JSON.parse(storage.getItem(SAVE));
   if(data?.version!==1||!Number.isInteger(data.stage)||data.stage<0||data.stage>STEPS.length||!Array.isArray(data.reports)||
     !data.company?.roster?.length||!Number.isSafeInteger(data.company.coin)||!Object.keys(roles).every(role=>Number.isInteger(data.levels?.[role])&&data.levels[role]>=0&&data.levels[role]<=maxLevel))return null;
   return data;
  }catch{return null;}
 }
 function write(storage,s){
  try{storage.setItem(SAVE,JSON.stringify(s));return true;}catch{return false;}
 }
 function group(s,role){
  const people=s.company.roster.filter(p=>roleOf(p)===role&&isLive(p));
  const used=new Set(people.map(p=>p.slot));
  const vacancy=Array.from({length:capacity},(_,i)=>slot(role,i)).find(key=>!used.has(key));
  return {role,title:roles[role],people,ready:people.filter(p=>p.state==='ready').length,level:s.levels[role],vacancy};
 }
 const recoverable=p=>p.state==='wounded'||p.state==='ready'&&p.injury==='light';
 const restPrice=s=>s.company.coin>=restCost?restCost:0;
 function canRest(s){
  return !s.pending&&(s.company.roster.some(recoverable)||restPrice(s)>0&&s.company.energy<C.MAX_ENERGY);
 }
 function change(s,type,id){
  if(!s||s.pending)return null;
  const c=s.company;
  if(type==='rest'&&canRest(s)){
   const cost=restPrice(s),rested=C.nextDay({...c,coin:c.coin-cost});
   return {...s,company:cost?rested:{...rested,energy:c.energy}};
  }
  if(type==='train'&&Object.hasOwn(roles,id)){
   const level=s.levels[id],cost=trainCost(level);
   if(level>=maxLevel||c.coin<cost||!group(s,id).people.length)return null;
   return {...s,company:{...c,coin:c.coin-cost},levels:{...s.levels,[id]:level+1}};
  }
  if(type==='recruit'&&Object.hasOwn(roles,id)){
   const place=group(s,id).vacancy;
   const next=place&&C.act(c,{type:'recruit',id:place},{expand:true});
   return next?.ok?{...s,company:next.state}:null;
  }
  if(type==='treat'){
   const person=c.roster.find(p=>p.id===id&&isLive(p));
   if(person?.state==='ready'&&person.injury==='light'&&c.coin>=1&&c.energy>=1){
    return {...s,company:{...c,coin:c.coin-1,energy:c.energy-1,roster:c.roster.map(p=>p===person?{...p,injury:null,restLeft:0}:p)}};
   }
  }
  if(['treat','regroup-energy','regroup-coin'].includes(type)){
   const next=C.act(c,{type,id});
   return next.ok?{...s,company:next.state}:null;
  }
  return null;
 }
 function start(s,id){
  if(!s||!STEPS[s.stage]||s.pending||!validId(id)||!s.company.roster.some(p=>p.state==='ready'))return null;
  return {...s,pending:{runId:id,stage:s.stage,map:STEPS[s.stage].map}};
 }
 function active(s,id,map){
  const mission=STEPS[s?.stage];
  if(!mission||!validId(id)||s.pending?.runId!==id||s.pending.stage!==s.stage||s.pending.map!==map||mission.map!==map)return null;
  const all=s.company.roster;
  const living=new Set(all.filter(isLive).map(p=>p.slot));
  const roster=all.filter(p=>isLive(p)||!living.has(p.slot)&&all.findLast(q=>q.slot===p.slot)===p);
  const units=all.filter(p=>p.state==='ready').map(({slot,name,injury})=>({slot,name,injury,warHealth:hpBonus(s.levels[slot.split(':')[0]])}));
  const missionType=mission.type;
  return {runId:id,map,war:true,missionType,stance:'cautious',company:{roster:roster.map(({name,slot,state,injury,injuryStreak})=>({name,slot,state,injury,injuryStreak})),
   warLevels:s.levels,trust:s.company.trust},companyBond:s.company.trust,
   ...(missionType==='Escort'?{contract:{escort:true}}:{}),
   ...(map==='riverbend'?{travel:{siegeColumn:{pace:'full',vanguardUnits:units,mainUnits:[]}}}:{})};
 }
 function earned(s,r){
  if(r.outcome==='won')return STEPS[s.stage].pay;
  if(r.reason==='You ordered the company to withdraw')return 0;
  return 2;
 }
 function settle(s,r){
  if(!r||!active(s,r.runId,r.map)||!['won','lost'].includes(r.outcome)||!Number.isFinite(r.elapsedSeconds)||r.elapsedSeconds<0)return null;
  const won=r.outcome==='won',paid=earned(s,r);
  const battle=C.filed(s.company,r,{emergency:false,mixed:true});
  if(battle===s.company)return null;
  let company={...battle,coin:s.company.coin+paid};
  const aid=company.roster.filter(p=>p.state==='ready').length<2?Math.max(0,3-company.coin):0;
  if(aid)company={...company,coin:company.coin+aid};
  const o=r.objectives??{};
  const report={runId:r.runId,stage:s.stage,map:r.map,outcome:r.outcome,elapsedSeconds:r.elapsedSeconds,reason:r.reason,
   paid,aid,objectives:o};
  return {...s,company,stage:s.stage+Number(won),pending:null,reports:[...s.reports,report]};
 }
 function preview(s,r){
  const n=settle(s,r);
  if(!n)return {money:[],after:null};
  const row=n.reports.at(-1),before=new Map(s.company.roster.map(p=>[p.id,p]));
  let light=0,wounded=0,fallen=0;
  for(const p of n.company.roster){
   if(before.get(p.id)?.state!=='ready')continue;
   if(p.state==='dead')fallen++;
   else if(p.state==='wounded'||p.regroupReturn==='wounded')wounded++;
   else if(p.injury==='light')light++;
  }
  return {money:[['gold',row.paid],...(row.aid?[['emergency relief',row.aid]]:[])],after:{light,wounded,fallen}};
 }
 function release(s){
  return s?.pending?{...s,pending:null}:s;
 }
 function file(storage,id,map,done){
  const s=read(storage);
  if(s?.reports.some(r=>r.runId===id&&r.map===map))return 'existing';
  const n=s&&settle(s,{...done,runId:id,map});
  return n&&write(storage,n)?'saved':'error';
 }
 return {SAVE,STEPS,roles,capacity,maxLevel,restPrice,canRest,hpBonus,trainCost,fresh,read,write,group,change,start,active,settle,preview,release,file};
});
