/* The same deterministic site state and orders drive the player and AI defense. */
(function(global){
'use strict';
const M=global.StoneMap||(typeof require==='function'?require('./map-data.js'):null);
const SITES={
 north:{name:'North Wall',node:'nwall',fallback:'nd',radius:116,holder:'rednorth'},
 south:{name:'South Wall',node:'swall',fallback:'sd',radius:116,holder:'redsouth'},
 gate:{name:'Gatehouse',node:'hold',fallback:'yard',radius:117,holder:'redgate'},
 keep:{name:'Inner Keep',node:'ig',fallback:'ig',radius:124,holder:'chief'}
};
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const range=(q,[x,y])=>Math.hypot(q.x-x,q.y-y);
const live=(q,api)=>q&&!q.rout&&!q.routed&&q.morale>12&&api.count(q)>0;
const usable=(s,q,site,api)=>live(q,api)&&q.team==='red'&&!q.travel&&api.ready?.(s,q,site)!==false;
const inform=(s,api,str)=>api.say?.(s,str);
const current=q=>q.orders?.[0];
const phaseLabels={outer:'Hold the walls',courtyard:'Defend the courtyard',keep:'Hold the keep'};
const battlePhase=s=>s.gates?.inner<=0||s.keep>0?'keep':s.gates?.outer<=0||s.gatehouse>=1||s.squads.some(q=>q.team==='blue'&&(q.z===1||q.x>455)&&q.units?.some(u=>u.hp>0))?'courtyard':'outer';
const init=()=>({phase:'outer',clock:0,nextThink:0,sites:Object.fromEntries(Object.keys(SITES).map(id=>[id,{pressure:0,stress:0,warnedAt:null,lost:false,cooldown:0}]))});
const lookup=s=>s.defense??(s.defense=init());
const targetNode=(s,id,action)=>id==='keep'&&s.gates.inner<=0?'keep':action==='fallback'?SITES[id].fallback:SITES[id].node;
function at(q,key,margin){
 const n=M.nodes[key];
 return q.z===n[2]&&range(q,n)<=margin;
}
function holder(s,id,api){
 const site=SITES[id],n=targetNode(s,id,'hold');
 let local=s.squads.filter(q=>q.team==='red'&&live(q,api)&&at(q,n,site.radius*.62));
 local.sort((a,b)=>(a.id===site.holder?-1:b.id===site.holder?1:range(a,M.nodes[n])-range(b,M.nodes[n])||a.id.localeCompare(b.id)));
 return local[0];
}
function reservists(s,id,api){
 const home=holder(s,id,api);
 return s.squads.filter(q=>usable(s,q,id,api)&&q!==home&&q.z===0&&q.role!=='archers'&&
  (q.id==='chief'||q.defenseReserve===true)&&!(q.defenseAssignment?.until>s.time))
 .map(q=>q.id);
}
function siteData(s,id,api,b){
 const site=SITES[id],key=targetNode(s,id,'hold'),n=M.nodes[key],h=holder(s,id,api);
 const allies=s.squads.filter(q=>q.team==='red'&&live(q,api)&&at(q,key,site.radius*.76));
 const mass=q=>api.count(q)*(.4+.6*clamp((q.integrity??1)*q.morale/100));
 const power=allies.reduce((sum,q)=>sum+mass(q),0);
 const seen=s.squads.filter(e=>e.team==='blue'&&live(e,api)&&range(e,n)<=site.radius&&
  (allies.some(q=>api.visible?.(s,q,e)!==false)||!allies.length&&s.squads.some(q=>q.team==='red'&&live(q,api)&&range(q,n)<=site.radius*1.4&&api.visible?.(s,q,e)!==false)));
 const proximity=e=>Math.max(.15,1-range(e,n)/site.radius);
 const threat=seen.reduce((sum,e)=>sum+mass(e)*(.48+proximity(e)*.52)*(e.z===n[2]?1:id==='north'||id==='south'?.55:.36),0);
 const clash=h&&api.clash?.(s,h);
 const distress=clash?Math.max(0,.5-clash.advantage)*.5*clash.pressure:0;
 const gateDanger=id==='gate'&&s.gates.outer<=0?.16:id==='keep'&&s.gates.inner<=0?.17:0;
 const craftId=id==='north'?'ladder':id==='south'?'tower':id==='gate'?'ram':null;
 const engine=craftId&&s.craft?.find(c=>c.id===craftId&&c.enabled&&c.hp>0&&['moving','deploying','ready','ramming'].includes(c.status));
 const seenEngine=engine&&range(engine,n)<145&&(allies.length?allies:s.squads.filter(q=>q.team==='red'&&live(q,api)&&range(q,n)<200)).some(q=>api.visible?.(s,q,{x:engine.x,y:engine.y,z:0})!==false);
 // An approaching engine puts a warning on the board before the first group reaches the landing.
 const enginePressure=seenEngine?Math.max(.02,(1-range(engine,n)/145)*.62)+(engine.status==='ready'?.17:0):0;
 const livePressure=clamp(threat/(power+threat+7)*1.2+distress+gateDanger+enginePressure);
 const cohesion=allies.length?allies.reduce((sum,q)=>sum+clamp(q.integrity??1)*q.morale/100,0)/allies.length:0;
 const retreat=(s.withdrawals||[]).some(w=>w.site===id&&['lead-withdrawing','cover-withdrawing'].includes(w.phase))||s.squads.some(q=>q.defenseAssignment?.site===id&&q.defenseAssignment.action==='fallback'&&q.defenseAssignment.until>s.time&&!q.defenseAssignment.reached);
 const state=b.lost?'lost':retreat?'falling-back':b.warnedAt!==null?'warning':b.pressure>=.42?'pressured':'steady';
 const assignments=s.squads.filter(q=>q.defenseAssignment?.site===id&&q.defenseAssignment.until>s.time&&live(q,api)).map(q=>({id:q.id,name:q.name,action:q.defenseAssignment.action,reached:!!q.defenseAssignment.reached}));
 return {id,name:site.name,assignments,underFire:(b.bowUntil??0)>s.time,pressure:b.pressure,livePressure,cohesion,state,holder:h?.id??null,holderName:h?.name??null,holderCount:h?api.count(h):null,holderSize:h?.n??null,reserveEligible:reservists(s,id,api),squads:allies.map(q=>q.id),threat:seen.length+(seenEngine?1:0),cooldown:Math.max(0,b.cooldown-s.time)};
}
function view(s,api){
 const model=s.defense||init();
 const phase=s.mode==='battle'||s.mode==='ended'?model.phase:battlePhase(s);
 return {phase,phaseLabel:phaseLabels[phase],clock:model.clock,sites:Object.keys(SITES).map(id=>siteData(s,id,api,model.sites[id]))};
}
// Automated commitments are harder to interrupt than manual commands. A
// posted officer is not spare infantry while a visible threat contests his post.
function canReassign(s,q,id,api,model){
 if(q.defenseAssignment?.until>s.time||q.layerTag==='committed'&&current(q)?.type==='GUARD')return false;
 if(s.time-(q.pinnedAt??-Infinity)<1.35)return false;
 return !Object.keys(SITES).some(other=>{
  if(other===id)return false;
  const d=siteData(s,other,api,model.sites[other]);
  return d.holder===q.id&&d.squads.length===1&&d.threat>0;
 });
}
function order(s,{action,site:id,squad}={},api,{automated=false}={}){
 if(!Object.hasOwn(SITES,id)||!['hold','fallback','reinforce','reinforcement','fall-back'].includes(action)||s.mode!=='battle')return false;
 if(action==='reinforcement')action='reinforce';if(action==='fall-back')action='fallback';
 const model=lookup(s), b=model.sites[id], read=siteData(s,id,api,b);
 if(automated&&b.cooldown>s.time||action==='reinforce'&&b.lost||action==='fallback'&&id==='keep')return false;
 const q=typeof squad==='object'&&s.squads.includes(squad)?squad:s.squads.find(q=>q.id===(squad||(action==='reinforce'?read.reserveEligible[0]:read.holder)));
 if(!usable(s,q,id,api)||action==='reinforce'&&!read.reserveEligible.includes(q.id)||api.activeWithdrawal?.(s,q))return false;
 if(action!=='reinforce'&&!read.squads.includes(q.id))return false;
 if(automated&&(['CREW','CROSS'].includes(current(q)?.type)||
  action==='reinforce'&&!canReassign(s,q,id,api,model)))return false;
 if(q.defenseAssignment?.until>s.time&&q.defenseAssignment.action===action&&q.defenseAssignment.site===id)return action==='hold';
 const key=targetNode(s,id,action),[x,y]=M.nodes[key],facing=Math.PI;
 // The opponent uses the same paired order; a solo retreat is the fallback if no cover is ready.
 if(automated&&action==='fallback'&&api.cover?.(s,q,id,{x,y},ally=>canReassign(s,ally,id,api,model))){b.cooldown=s.time+7;return true;}
 const command=action==='hold'?{type:'HOLD',params:{facing}}:{type:action==='fallback'?'RETREAT':'MOVE',params:{key,x,y,facing}};
 if(api.send(s,q,command)===false)return false;
 q.defenseAssignment={action,site:id,until:s.time+(action==='fallback'?16:action==='reinforce'?17:11),key,
  expected:{type:command.type,...command.params},
  timely:action==='fallback'&&!b.lost&&(read.pressure<.88||b.warnedAt!==null&&s.time-b.warnedAt<=6),reached:false};
 b.cooldown=s.time+(action==='hold'?4:action==='fallback'?7:8);
 const text=action==='fallback'?'falls back from ':action==='reinforce'?'moves to reinforce ':'holds at ';
 inform(s,api,(q.name||q.id)+' '+text+SITES[id].name+'.');
 return true;
}
function update(s,dt,api){
 if(s.mode!=='battle'||s.paused||!Number.isFinite(dt)||dt<=0)return;
 const model=lookup(s);model.clock+=dt;
 const next=battlePhase(s);
 if(next!==model.phase){model.phase=next;inform(s,api,phaseLabels[next]+'.');}
 const reads={};
 for(const [id,b] of Object.entries(model.sites)){
  const watch=SITES[id], atNode=M.nodes[targetNode(s,id,'hold')];
  if(s.projectiles?.some(a=>a.opp?.team==='red'&&a.opp.z===atNode[2]&&range(a.opp,atNode)<watch.radius*.75))b.bowUntil=s.time+2.2;
  const d=siteData(s,id,api,b);
  b.pressure+=(d.livePressure-b.pressure)*Math.min(1,dt*1.65);
  if(b.pressure>=.51&&d.threat)b.stress+=dt;
  else b.stress=Math.max(0,b.stress-dt*1.7);
  if(b.stress>=2.5&&b.warnedAt===null&&!b.lost){b.warnedAt=s.time;inform(s,api,SITES[id].name+' is strained. Reinforce or fall back before it breaks.');}
  if(b.warnedAt!==null&&b.stress===0)b.warnedAt=null;
  if(!b.lost&&b.warnedAt!==null&&s.time-b.warnedAt>=5&&d.threat&&(!d.holder||d.cohesion<.28)&&b.pressure>.64){
   b.lost=true;inform(s,api,SITES[id].name+' defense has broken.');
  }else if(b.lost&&d.holder&&d.cohesion>.45&&b.pressure<.36){b.lost=false;b.stress=0;b.warnedAt=null;inform(s,api,SITES[id].name+' is held again.');}
  reads[id]=d;
 }
 for(const q of s.squads){
  const a=q.defenseAssignment;
  if(!a)continue;
  const o=current(q),wanted=a.expected;
  if(!live(q,api)||a.until<=s.time||wanted&&(!o||o.type!==wanted.type||Object.entries(wanted).some(([k,v])=>k!=='type'&&o.params?.[k]!==v))){
   delete q.defenseAssignment;continue;
  }
  if(a.reached||a.action==='hold')continue;
  if(!at(q,a.key,20))continue;
  a.reached=true;
  if(a.action==='reinforce')inform(s,api,q.name+' arrives at '+SITES[a.site].name+'.');
  if(a.action==='fallback'&&a.timely){
   q.integrity=clamp((q.integrity??1)+.10);
   q.morale=clamp(q.morale+4,0,100);
   inform(s,api,(q.name||q.id)+' withdraws in good order.');
  }
 }
 if(s.playerTeam==='red'||s.time<model.nextThink)return;
 model.nextThink=s.time+1.6;
 const threatened=Object.keys(SITES).sort((a,b)=>model.sites[b].pressure-model.sites[a].pressure);
 for(const id of threatened){
  const b=model.sites[id], r=reads[id];
  if(b.warnedAt===null||b.cooldown>s.time)continue;
  if(r.holder&&r.cohesion<.45&&id!=='keep'&&order(s,{action:'fallback',site:id},api,{automated:true}))break;
  const reserve=r.reserveEligible.find(key=>canReassign(s,s.squads.find(q=>q.id===key),id,api,model));
  if(reserve&&order(s,{action:'reinforce',site:id,squad:reserve},api,{automated:true}))break;
 }
}
const rules={view,update,order,SITES};
global.StoneDefense=rules;
if(typeof module!=='undefined')module.exports=rules;
})(typeof window==='undefined'?globalThis:window);
