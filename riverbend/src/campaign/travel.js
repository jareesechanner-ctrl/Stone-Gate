/* A campaign clock shared by all chapter hubs and the location scenes. */
(function(root, factory){
 const api=factory(typeof module==='object'&&module.exports?require('./camp/company.js'):root.RiverCompany,typeof module==='object'&&module.exports?require('./retainer.js'):root.RiverRetainer);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.RiverTravel=api;
})(globalThis, (C,G)=>{
'use strict';
const routes={millbrook:2,oakenshield:2,riverbend:2,frostcrag:2,ashenford:2};
const scenes=[
 {title:'A factor’s broken axle',text:'A stranded factor offers coin if your company helps move the cart. The wheel won’t be fixed before dark.',choices:[['pass','Keep the road',0,0],['help','Help the factor · +3 coin · +1 travel day',1,3]]},
 {title:'Voices at the toll',text:'Robbers are asking for payment on the main road. Pay their toll or take the longer track around them.',choices:[['toll','Pay the toll · −1 coin',0,-1],['detour','Take the long road · +1 travel day',1,0]]},
 {title:'A ferryman’s errand',text:'One of the river families asks you to carry a packet up to the high cottages. They’ll pay, but it’s a day off your route.',choices:[['pass','Leave the packet with the ferryman',0,0],['errand','Deliver the packet · +4 coin · +1 travel day',1,4]]}
 ,{title:'A quiet stretch',text:'No fresh work or trouble today. The company keeps to the road.',choices:[['pass','Keep the road',0,0]]}
];
const summonsScenes={
 cart:scenes[0],quiet:scenes[3],
 axle:{title:'The dry-axle cart',text:'A grain cart lies across the road. Rain is running off the hedges. The wheel hubs are dry, and the ditch grass has been pressed flat.',choices:[
  ['check','Check the ditch · 1 energy',0,0,{energy:1,note:'Your scout spots heads low in the ditch. You keep the road without losing the afternoon.'}],
  ['leave','Leave the cart and keep moving',0,0,{note:'The cart stays where it is. You take no cargo and owe no one a favor.'}],
  ['salvage','Try to salvage the cart',1,0,{wound:true,note:'A scuffle breaks out by the ditch. You leave the cart and a soldier takes a light wound. The delay costs a day.'}]]},
 ford:{title:'The flooded ford',text:'The old ford is gone under brown water. A pole boat still works the eddy below the toll stones.',choices:[
  ['ferry','Pay the ferryman · 2 coin',0,-2,{note:'The ferry carries the advance party across. The heavy baggage keeps its original road.'}],
  ['ridge','Take the high road · +1 travel day',1,0,{note:'You climb around the flood. The company keeps its coin and loses a day.'}]]},
 remnant:{title:'Faces from Briar-Ridge',text:'A pair of the deserters you let walk stand by the mile stone. They remember you. Neither asks where you’re going.',choices:[
  ['pass','Keep the company moving',0,0,{note:'They let the column pass. No bargain was made and nothing here clears the old debt.'}],
  ['warn','Stop to hear their warning · +1 travel day',1,0,{note:'They tell you the eastern ford is watched. It is a warning, not proof of whose soldiers are there.'}]]}
};
function riverDeck(s,q){
 const cards=['cart','axle','ford'];if(q.summons.remnant)cards.push('remnant');
 const k=((s.salt??0)+q.issued)%cards.length;
 return cards.slice(k).concat(cards.slice(0,k));
}
function sceneFor(q){return typeof q?.encounter==='string'?summonsScenes[q.encounter]:q?.encounter==null?null:scenes[q.encounter];}
const byRole=(a,r)=>a.slot.startsWith(r+':');
const diary=()=>globalThis.RiverChronicleState||(typeof module==='object'&&module.exports?require('./chronicle-state'):null);
const note=(s,e)=>diary()?.put(s,e)??s;
const party=s=>s.roster.filter(p=>['ready','wounded','regrouping'].includes(p.state));
const upkeep=s=>Math.ceil(party(s).length/16);
const get=(s,key)=>s.journeys?.[key]??null;
const active=s=>Object.values(s.journeys??{}).find(q=>q.phase==='road'||q.phase==='arrival')??null;
function set(s,q){return {...s,journeys:{...s.journeys,[q.key]:q}};}
function offer(s,key,target,label,href,{wagons=1,summons=null,origin=null}={}){
 const old=get(s,key);
 if(old?.phase!=='offer'&&old)return s;
 const first=old?.issued??s.day, due=old?.due??first+4;
 if(old?.target===target&&old.label===label&&old.wagons===wagons&&(old.origin??null)===origin&&Boolean(old.summons)===Boolean(summons))return s;
 return set(s,{key,target,label,href,wagons,...(origin?{origin}:{}),issued:first,due,phase:'offer',...(summons?{summons}:{})});
}
function load(s,q){
 const living=party(s).filter(p=>!G?.away(s,p)),ready=living.filter(p=>G?.fit(s,p)??p.state==='ready');
 // Keep named officers with Rowan; no phantom soldiers can be detached.
 const rear=ready.filter(p=>/^bows:[1-7]$/.test(p.slot)).slice(-2);
 const full=(routes[q.target]??2)+Math.min(2,q.wagons+Number(living.length>32));
 const light=Math.max(1,full-(q.wagons?1:Number(living.length>32))-Number(full>3));
 if(q.summons){
  const riders=ready.filter(a=>byRole(a,'horse')),pikes=ready.filter(a=>byRole(a,'pikes'));
  return {ready:ready.length,wagons:q.wagons,full,light:riders.length>=4&&living.length<14?1:2,
   split:2,canLight:riders.length>=1&&ready.length>=6,canSplit:(living.length>25||q.summons.growing)&&ready.length>=16,pikes:pikes.length};
 }
 return {ready:ready.length,wagons:q.wagons,full,light,rear:rear.map(p=>p.slot),canLight:rear.length===2&&light<full&&ready.length>=6};
}
function forecast(s,key,shot){
 const q=get(s,key);return q?.phase==='offer'&&['money','time','crossing','skip'].includes(shot)?set(s,{...q,shot}):s;
}
function depart(s,key,pace){
 const q=get(s,key);if(!q||q.phase!=='offer'||active(s)||s.day<(s.guildWatch?.resumeDay??0)||!['full','light','split'].includes(pace))return s;
 const l=load(s,q);if(pace==='light'&&!l.canLight||pace==='split'&&!l.canSplit)return s;
 if(q.summons){
  if(l.ready<2)return s;
  const ready=s.roster.filter(p=>G?.fit(s,p)??p.state==='ready');
  const vanguard=pace==='full'?ready:[...ready].sort((a,b)=>{
   const ranking=p=>p.name==='Rook'?50:pace==='light'?(byRole(p,'horse')?0:byRole(p,'line')?5:byRole(p,'pikes')?8:10):
    (byRole(p,'pikes')?1:byRole(p,'line')?3:byRole(p,'horse')?5:9);
   return ranking(a)-ranking(b);
  }).slice(0,pace==='split'?Math.floor(ready.length/2):Math.min(8,Math.ceil(ready.length*.36)));
  const lead=new Set(vanguard.map(p=>p.slot)),rear=ready.filter(p=>!lead.has(p.slot));
  const member=p=>({slot:p.slot,name:p.name,injury:p.injury??null});
  return note(set(s,{...q,phase:'road',pace,remaining:pace==='full'?l.full:pace==='split'?l.split:l.light,
   marched:0,encounter:null,resolved:[],scouted:false,deck:riverDeck(s,q),departed:s.day,
   mainArrivalDay:s.day+l.full,vanguardUnits:vanguard.map(member),mainUnits:rear.map(member),
   rear:[],rearNames:[],rook:rear.some(p=>p.name==='Rook')}),{id:'depart:'+key,title:'Orders for '+q.label,copy:pace==='full'?'Rowan marched with the whole fit company.':vanguard.length+' fit soldiers left with Rowan; '+rear.length+' followed with the main column.',effects:['Deadline Day '+q.due],tag:'Departure',art:'rain-road'});
 }
 return note(set(s,{...q,phase:'road',pace,departed:s.day,remaining:pace==='light'?l.light:l.full,marched:0,
  rear:pace==='light'?l.rear:[],rearNames:pace==='light'?s.roster.filter(p=>l.rear.includes(p.slot)).map(p=>p.name):[],encounter:null,resolved:[],scouted:false}),{id:'depart:'+key,title:'Orders for '+q.label,copy:pace==='light'?'Rowan rode ahead. '+l.rear.length+' Longbows stayed with the baggage.':'The company set out together.',effects:['Deadline Day '+q.due],tag:'Departure',art:'rain-road'});
}
function day(s){
 const rest=active(s)?.phase!=='road',dry=rest&&!!s.dryCamp&&!Object.values(s.journeys??{}).some(q=>q.key.includes('.claim'));
 const stipend=G?.stipend(s,s.day+1)??0, coin=s.coin+stipend;
 const fee=Math.max(0,upkeep(s)-Number(dry)),balance=Math.min(coin,fee),short=fee-balance,n=C.nextDay(s,{rest,dry});
 return {...n,coin:coin-balance,arrears:(s.arrears??0)+short,trust:Math.max(0,s.trust-Number(short>0)),
  log:['Day '+n.day+' · '+balance+' coin paid in wages'+(stipend?' · Guild stipend +'+stipend+' coin':'')+(short?' · '+short+' unpaid; company trust fell.':'.'),...n.log].slice(0,24)};
}
function outcome(q,arrives){return arrives<q.due?'early':arrives===q.due?'on-time':'late';}
function end(s,key){
 const q=active(s);
 if(q&&q.key!==key||q?.phase==='road'&&q.encounter!=null&&!(s.day<(s.guildWatch?.resumeDay??0)))return s;
 if(s.guildWatch?.phase==='summons')return s;
 const diversion=s.day<(s.guildWatch?.resumeDay??0);
 const settling=s.guildWatch&&['holding','returning','posted'].includes(s.guildWatch.phase);
 // A duties clock can continue after the normal prep window without moving the road deadline.
 if(q?.phase==='arrival'&&s.day>=q.due&&!diversion&&!settling)return s;
 const n=day(s), tick=(v,march=false)=>G?.tick(v,{march})??v;
 if(!q||diversion)return tick(n);
 if(q.phase==='arrival')return tick(set(n,{...q,prepClosed:n.day>=q.due}));
 const remaining=Math.max(0,q.remaining-1),marched=q.marched+1;
 return tick(set(n,{...q,remaining,marched,encounter:q.summons?(q.deck?.[marched-1]??'quiet'):Math.min(marched-1,scenes.length-1)}),true);
}
function choose(s,key,id){
 const q=get(s,key),scene=q?.phase==='road'?sceneFor(q):null;
 const o=scene?.choices.find(x=>x[0]===id);
 const effect=o?.[4]??{};
 if(s.guildWatch?.phase==='summons'||s.day<(s.guildWatch?.resumeDay??0)||!o||s.coin+o[3]<0||s.energy<(effect.energy??0))return s;
 const wounded=effect.wound?s.roster.find(p=>p.state==='ready'&&p.name!=='Rook'&&q.vanguardUnits?.some(u=>u.slot===p.slot)):null;
 const copy=effect.note??(id==='help'?'The factor pays what he promised. You have lost a day but gained enough to pay part of the company’s wages.':'You keep the road.');
 const remaining=q.remaining+o[2],n={...s,coin:s.coin+o[3],energy:s.energy-(effect.energy??0),
  ...(wounded?{roster:s.roster.map(p=>p===wounded?{...p,injury:'light',restLeft:1,history:[...p.history,'Light wound on the Riverbend road.']}:p)}:{}),
  ...(q.summons?{log:[scene.title+': '+copy,...s.log].slice(0,24)}:{})};
 const obstacles=[...(q.roadObstacles??[])];
 if(id==='detour'&&s.coin<1)obstacles.push('toll-unaffordable');
 if(id==='ridge'){obstacles.push('flooded-ford');if(s.coin<2)obstacles.push('ferry-unaffordable');}
 const next={...q,roadObstacles:[...new Set(obstacles)],remaining,encounter:null,resolved:[...q.resolved,id],...(q.summons?{lastBeat:{title:scene.title,copy,coin:o[3],delay:o[2],energy:effect.energy??0,wounded:wounded?.name}}:{})};
 if(remaining===0)Object.assign(next,{phase:'arrival',arrived:s.day,result:outcome(q,s.day),prepClosed:s.day>=q.due,
  ...(q.summons?{outerIntel:q.pace!=='full'&&s.day<q.due}:{})});
 const details=[o[3]?(o[3]>0?'+':'−')+Math.abs(o[3])+' camp coin':null,o[2]?'+'+o[2]+' travel day':null,effect.energy?'−'+effect.energy+' energy':null,wounded?wounded.name+' · Light injury':null].filter(Boolean);
 const roadCopy=effect.note??((id==='help'||id==='errand')?'Rowan accepted the work and used an extra travel day.':id==='toll'?'Rowan paid to stay on the main road.':id==='detour'?'The company bypassed the toll by the long road.':'The company kept to its original road.');
 const journal=note(set(n,next),{id:'encounter:'+key+':'+q.marched,title:scene.title,copy:roadCopy,effects:details,tag:'Road encounter',art:'rain-road'});
 return remaining===0?note(journal,{id:'arrival:'+key,title:'Arrival at '+q.label,copy:'The company arrived '+(next.result==='on-time'?'on time':next.result)+'.',effects:['Deadline Day '+q.due],tag:'Arrival',art:({frostcrag:'frostcrag-town',ashenford:'ashenford-town'})[q.target]??q.target}):journal;
}
function scout(s,key){
 const q=get(s,key);
 if(!q||q.phase!=='arrival'||s.day>=q.due||q.summons&&!q.outerIntel||q.scouted||s.energy<1)return s;
 return set({...s,energy:s.energy-1},{...q,scouted:true});
}
function buyIntel(s,key){
 const q=get(s,key);
 if(!q||q.phase!=='arrival'||s.day>=q.due||q.summons&&!q.outerIntel||q.intel||s.coin<1||!s.roster.some(p=>p.name==='Nessa'&&p.state==='ready'))return s;
 return set({...s,coin:s.coin-1},{...q,intel:true});
}
function abandon(s,key){
 const q=get(s,key);
 if(!q||q.phase==='ready')return s;
 const journeys={...s.journeys};
 delete journeys[key];
 return {...s,journeys};
}
function close(s,key){
 const q=get(s,key);
 return q?.phase==='arrival'?set(s,{...q,phase:'ready'}):s;
}
function packet(q,s){
 if(q?.phase!=='ready')return null;
 const base={arrival:q.result,rear:q.rear,...(q.shot?{shot:q.shot}:{}),...(q.roadObstacle?{roadObstacle:q.roadObstacle}:{}),...(q.roadObstacles?.length?{roadObstacles:q.roadObstacles}:{}),scouted:q.scouted===true||q.intel===true};
 if(!q.summons)return base;
 const roster=s?.roster;
 const actual=list=>(list??[]).flatMap(u=>{
  if(!roster)return [u];
  const p=roster.find(a=>a.slot===u.slot&&a.name===u.name&&a.state==='ready');
  return p?[{...u,injury:p.injury??null}]:[];
 });
 const vanguardUnits=actual(q.vanguardUnits),mainUnits=actual(q.mainUnits);
 const gap=Math.max(0,q.mainArrivalDay-(s?.day??q.arrived));
 const delaySeconds=q.pace==='full'||!gap||q.result==='late'?0:Math.min(36,gap*18);
 return {...base,outerIntel:!!q.outerIntel,siegeColumn:{delaySeconds,pace:q.pace,rook:mainUnits.some(p=>p.name==='Rook'),vanguard:vanguardUnits.length,main:mainUnits.length,vanguardUnits,mainUnits}};
}
function read(store){try{return C.read(store?.getItem(C.SAVE));}catch{return C.fresh();}}
function update(store,fn){
 try{const s=read(store),n=fn(s);if(n!==s){store.setItem(C.SAVE,JSON.stringify(n));return true;}}catch{}
 return false;
}
function render(parent,store,spec,refresh){
 const el=(tag,text)=>{const d=document.createElement(tag);if(text)d.textContent=text;return d;};
 const btn=(text,fn,blocked=false)=>{const b=el('button',text);b.type='button';b.disabled=blocked;b.onclick=()=>{if(update(store,fn))refresh();};return b;};
 const s=read(store),q=get(s,spec.key);
 if(!q)return;
 const host=el('section');host.className='travel-card';host.setAttribute('aria-label','Journey to '+q.label);
 const title=el('h3',q.phase==='offer'?'Orders for '+q.label:q.phase==='road'?'On the road to '+q.label:(q.phase==='ready'?'Mission orders for '+q.label:'Arrival at '+(spec.arrivalPlace??q.label)));host.append(title);
 const delta=q.due-s.day,due=delta>0?delta+' day'+(delta===1?'':'s')+' left':delta===0?'Due today':(-delta)+' day'+(delta===-1?'':'s')+' overdue';
 const heading=el('div');heading.className='travel-head';title.remove();heading.append(title);
 const wax=el('span',due+' · Deadline Day '+q.due);wax.className='travel-deadline';if(delta<=0)wax.dataset.urgent='yes';heading.append(wax);host.append(heading);
 const rail=el('div');rail.className='travel-rail';rail.setAttribute('aria-label','Calendar from day '+q.issued+' to deadline day '+q.due);
 for(let day=q.issued;day<=q.due;day++){
  const tick=el('span','D'+day);tick.className='travel-tick';tick.dataset.state=day===s.day?'current':day===q.due?'deadline':day<s.day?'passed':'future';
  if(day===s.day)tick.setAttribute('aria-current','date');rail.append(tick);
 }
 host.append(rail);
 const stats=el('dl');stats.className='travel-stats';
 const left=q.phase==='road'?q.remaining+' day'+(q.remaining===1?'':'s'):q.phase==='offer'?'Not departed':'Arrived';
 for(const [label,val] of [['Current day','Day '+s.day],['Travel left',left],['Energy',s.energy+' / 3'],['March upkeep',upkeep(s)+' coin/day']]){
  const cell=el('div');cell.append(el('dt',label),el('dd',val));stats.append(cell);
 }
 host.append(stats);
 if(spec.job&&q.target===spec.target){
  const job=el('p');job.className='travel-job-context';job.append(el('strong',spec.job.name),el('span',spec.job.goal));host.append(job);
 }
 const UI=globalThis.RiverMission;
 if(UI)UI.show(host,s,q,{promise:spec.promise??globalThis.RiverSave?.resume(store).promise,away:(co,p)=>!!(G?.away(co,p)||spec.staysInCamp?.(p))});
 const l=load(s,q),other=active(s);
 if(s.guildWatch?.phase==='summons'){host.append(el('p','Read the Granary Watch dispatch before advancing the road.'));parent.append(host);return;}
 if(q.key===s.guildWatch?.key&&s.day<s.guildWatch.resumeDay){host.append(el('p','The granary detour has paused the original march. Your deadline has not moved.'),btn('End the Day · Granary detour',v=>end(v,q.key)));parent.append(host);return;}
 if(q.target!==spec.target&&spec.target){
  const link=el('a','Return to your orders for '+q.label);link.href=q.href;host.append(link);
 }else if(other&&other.key!==q.key){const link=el('a','Resume journey to '+other.label);link.href=other.href;host.append(link);}
 else if(q.phase==='offer'){
  globalThis.RiverShot?.draw(host,q,k=>{if(update(store,v=>forecast(v,q.key,k)))refresh();});
  if(spec.letter&&!q.summons)host.append(...spec.letter.map(text=>el('p',text)));
  host.append(el('p',l.ready+' ready · '+l.wagons+' baggage wagon'+(l.wagons===1?'':'s')+'.'));
  const choices=el('div');choices.className='travel-departures';
  const march=(pace,label,time,desc,blocked=false)=>{
   const b=btn('',v=>depart(v,q.key,pace),blocked);b.className='travel-choice';
   b.append(el('strong',label+' · '+time+' day'+(time===1?'':'s')),el('span','Estimated arrival: Day '+(s.day+time)),el('small',desc));choices.append(b);
  };
  if(q.summons){
   march('light','Ride ahead light',l.light,l.canLight?'Tarin or the fit riders take a small vanguard. The main column brings the wagons.':'Needs at least one fit rider and six ready soldiers.',!l.canLight);
   march('split','Split the force',l.split,l.canSplit?'Half the fit company goes ahead. The other half brings the wagons.':'Needs a growing company with at least sixteen ready.',!l.canSplit);
   march('full','March together',l.full,'All fit soldiers arrive with the wagons. No early outer-road audience.',l.ready<2);
  }else{
   march('full','March together',l.full,'Keep the full company together.');
   if(l.canLight)march('light','Ride ahead',l.light,'Two Longbows guard baggage and miss this battle.');
  }
  host.append(choices,btn('End the Day here',v=>C.locked(store)?v:end(v,q.key)));
  if(spec.camp&&q.summons){const a=el('a','Manage War Camp');a.href=spec.camp;host.append(a);}
 }else if(q.phase==='road'){
  host.append(el('p',q.remaining+' travel day'+(q.remaining===1?'':'s')+' remaining. Bottlenecks and detours change this estimate, not the deadline.'));
  if(q.rearNames?.length)host.append(el('p','With the baggage: '+q.rearNames.join(' and ')+'.'));
  if(q.summons&&q.pace!=='full')host.append(el('p',q.vanguardUnits.length+' in the advance party · '+q.mainUnits.length+' in the main column · wagons due Day '+q.mainArrivalDay+'.'));
  const e=sceneFor(q);
  if(e){
   const lines=[];
   if(q.encounter==='remnant'&&q.summons?.remnant==='persistent_desperate')lines.push('“We remember the boots, Captain. A man doesn’t forget walking home barefoot.”');
   if(q.encounter==='axle'&&s.roster.some(p=>p.name==='Nessa'&&p.state==='ready'))lines.push('Nessa: “Dry hubs in this rain. Somebody pushed it into the road just now.”');
   const encounterStillOpen=v=>{
    const live=get(v,q.key);
    return live?.phase==='road'&&live.encounter===q.encounter&&live.marched===q.marched&&live.issued===q.issued&&
     v.guildWatch?.phase!=='summons'&&v.day>=(v.guildWatch?.resumeDay??0)&&active(v)?.key===q.key;
   };
   const apply=id=>{
    const ok=update(store,v=>encounterStillOpen(v)?choose(v,q.key,id):v);
    if(ok)refresh();
    return ok;
   };
   const popup=globalThis.RiverRoadEncounter?.attach(host,{
    key:[q.key,q.issued,q.marched,q.encounter].join(':'),title:e.title,copy:e.text,lines,route:q.label,
    day:s.day,remaining:q.remaining,due:q.due,energy:s.energy,upkeep:upkeep(s),
    kind:q.encounter==='ford'?'ford':e===scenes[0]||q.encounter==='axle'?'factor':'road',
    options:e.choices.map(([id,label,delay,coin,effect])=>({
     id,label:label.split(' · ')[0],delay,coin,energy:effect?.energy??0,wound:!!effect?.wound,
     blocked:s.coin+coin<0?'Not enough camp coin.':s.energy<(effect?.energy??0)?'Not enough energy.':''
    }))
   },apply,()=>encounterStillOpen(read(store)));
   if(!popup){
    const event=el('div');event.className='travel-event';
    event.append(el('span','ROAD ENCOUNTER'),el('h4',e.title),el('p',e.text),...lines.map(line=>el('p',line)));
    event.append(...e.choices.map(([id,copy,delay,coin,effect])=>{
     const timing=delay?' · Arrival Day '+(s.day+q.remaining+delay)+' / due Day '+q.due:'';
     return btn(copy+(id==='salvage'?' · +1 day if it goes wrong':'')+timing,v=>encounterStillOpen(v)?choose(v,q.key,id):v,s.coin+coin<0||s.energy<(effect?.energy??0));
    }));
    host.append(event);
   }
  }else{
   if(q.lastBeat){const v=q.lastBeat,row=el('div');row.className='travel-event travel-outcome';
    row.append(el('span','ROAD OUTCOME'),el('h4',v.title),el('p',v.copy));
    const changes=[v.coin?(v.coin>0?'+':'')+v.coin+' coin':'',v.delay?'+'+v.delay+' travel day':'',v.energy?'−'+v.energy+' energy':'',v.wounded?v.wounded+' · light injury':''].filter(Boolean);
    row.append(el('p',changes.join(' · ')||'No change to purse or travel time.'));host.append(row);
   }
   const actions=el('div');actions.className='travel-actions';actions.append(btn('End the Day · Travel one day',v=>end(v,q.key)));
   if(spec.camp&&q.summons){const a=el('a','Manage War Camp');a.href=spec.camp;actions.append(a);}
   host.append(actions);
  }
 }else{
  if(q.lastBeat){const v=q.lastBeat,row=el('div');row.className='travel-event travel-outcome';row.append(el('span','LAST ROAD OUTCOME'),el('h4',v.title),el('p',v.copy));const changes=[v.coin?(v.coin>0?'+':'')+v.coin+' coin':'',v.delay?'+'+v.delay+' travel day':'',v.energy?'−'+v.energy+' energy':'',v.wounded?v.wounded+' · light injury':''].filter(Boolean);row.append(el('p',changes.join(' · ')||'No change to purse or travel time.'));host.append(row);}
  host.append(el('p',q.result==='early'?(q.summons&&!q.outerIntel?'The whole company is present. The outer watch was called inside when the column came into sight.':'Arrived early. Prep is available until Day '+q.due+'.'):q.result==='late'?'Arrived late. You missed the scout window. '+(spec.penalty??'The enemy has had time to prepare.'):'Arrived on time. The operation is ready; there are no spare prep days.'));
  if(q.phase==='arrival'){
   if(s.day>=q.due&&['holding','returning','posted'].includes(s.guildWatch?.phase))host.append(btn('End the Day · Wait for the watch',v=>end(v,q.key)));
   if(q.summons&&spec.arrival){
    const speech=el('div');speech.className='travel-event';speech.append(el('span','CASTELLAN RODERIC'),el('p','“'+spec.arrival(q)+'”'));
    if(q.outerIntel)speech.append(el('small',spec.outerIntel));
    if(q.pace!=='full')speech.append(el('small',s.day<q.mainArrivalDay?'Main column still on the road. Start now and it arrives during the siege; wait and it can muster with you.':'The main column has caught up. Your full company can muster.'));
    host.append(speech);
   }
   if(s.day<q.due&&(!q.summons||q.outerIntel)){
    host.append(btn('Scout the ground · 1 energy',v=>scout(v,q.key),q.scouted||s.energy<1),btn('End the Day · Use one prep day',v=>end(v,q.key)));
    if(s.roster.some(p=>p.name==='Nessa'&&p.state==='ready'))host.append(btn('Ask Nessa about the approaches · 1 coin',v=>buyIntel(v,q.key),q.intel||s.coin<1));
    if(spec.camp){const a=el('a','Visit camp for intel, treatment or talks');a.href=spec.camp;host.append(a);}
   }
   if(q.intel)host.append(el('p',q.target==='riverbend'?'Nessa: “The watch saw the ram on the main road, not by the river. Look there before you decide what to spend from the stores.”':'Nessa: “I marked the open approaches. It’s a chart of the ground, not a promise about who’ll be on it.”'));
   if(q.scouted||q.intel)host.append(el('p',spec.scout??'The scout chart will open with your orders in battle.'));
   host.append(btn('Report in · Open mission orders',v=>close(v,q.key)));
  }
 }
 const details=el('details');details.append(el('summary','Strategy Note · Tempo vs. Mass'),el('p','Arriving first buys time to ask questions and make changes. Marching together brings more people and gear. Compare the day you expect to arrive with the deadline before saying yes to a detour. The same trade-off applies when a small team can start a project before the whole team is free.'));
 host.append(details);parent.append(host);
}
return {get,active,offer,load,forecast,depart,upkeep,end,choose,scout,buyIntel,abandon,close,packet,read,update,render,sceneFor};
});
