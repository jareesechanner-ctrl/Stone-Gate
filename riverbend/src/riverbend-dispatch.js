/* Deterministic Command Post observations and optional Academy debrief. */
(function(root){
'use strict';
const modes=new Set(['direct','command','academy']);
const number=(v,f,min=0,max=90)=>Number.isFinite(v)?Math.min(max,Math.max(min,v)):f;
const clone=v=>JSON.parse(JSON.stringify(v));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const living=q=>q?Array.isArray(q.units)?q.units.filter(u=>u.hp>0).length:(q.alive??q.count??0):0;
const readable=(v,f)=>typeof v==='string'&&v.trim()?v.trim().slice(0,160):f;
const here=(p)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const idOk=id=>typeof id==='string'&&/^[\w-]{1,80}$/.test(id)&&!['__proto__','constructor','prototype'].includes(id);
const row=(p)=>({id:p.id,label:readable(p.label,p.id),x:p.x,y:p.y,z:p.z??0,radius:number(p.radius,32,8,96),...(idOk(p.key)?{key:p.key}:{})});
const current=s=>s.commandPost||null;
function init(s,config={},opts={}){
 const mode=modes.has(opts.mode)?opts.mode:'direct';
 const team=opts.team==='red'||opts.team==='blue'?opts.team:s.playerTeam||'blue';
 const routes=(config.routes||[]).filter(v=>here(v)&&idOk(v.id)).map(row);
 const openings=(Array.isArray(config.openings)?config.openings:[config.opening]).filter(v=>here(v)&&idOk(v.id))
  .map(v=>({...row(v),hpKey:v.hpKey||v.id,public:v.public===true}));
 const academyRoutes=(config.academy?.routeIds||[]).filter(id=>routes.some(r=>r.id===id)).slice(0,2);
 const academy=mode==='academy'&&academyRoutes.length===2?{
  routeIds:academyRoutes, reserveId:config.academy.reserveId||null, window:number(config.academy.window,7,1,20),
  first:{},occupied:{},seenAt:{},events:[],prediction:null,analysis:null,anchor:null,seenReserve:null}:null;
 s.commandPost={mode,team,routes,opening:openings[0]||null,openings,academy,scoutId:config.scoutId||null,
  reportDelay:number(config.reportDelay,3,0,20),orderDelay:number(config.orderDelay,3,0,20),rideDelay:number(config.rideDelay,4,.1,30),
  replies:(config.replies||[]).filter(v=>typeof v.id==='string'&&typeof v.squadId==='string'&&Array.isArray(v.legs)&&v.legs.length).map(v=>({
   id:v.id,label:readable(v.label,v.id),squadId:v.squadId,legs:clone(v.legs),requireBreach:v.requireBreach!==false})),
  captain:mode==='command'?root.RiverCaptain?.init():null,reports:[],known:[],seen:{},allyCounts:{},serial:0,breachSeen:false,ride:null,nextScan:0,lastDeliveries:[]};
 return s.commandPost;
}
function say(h,s,event){if(typeof h?.report==='function')h.report(s,event);}
function queue(s,c,{key,text,facts=[],observedAt=s.time,delay=c.reportDelay}){
 if(c.seen[key]!==undefined)return null;
 c.seen[key]=observedAt;
 const item={id:'dispatch-'+(++c.serial),key,text,observedAt,deliverAt:s.time+delay,deliveredAt:null,facts:clone(facts)};
 c.reports.push(item);
 // Keep a bounded inbox. Reports in transit are never dropped.
 while(c.reports.length>32&&c.reports[0].deliveredAt!==null)c.reports.shift();
 return item.id;
}
function seen(s,c,h,observer,target,range=Infinity){
 return !!(here(observer)&&here(target)&&(observer.z??0)===(target.z??0)&&distance(observer,target)<=range&&typeof h.visible==='function'&&
  h.visible(s,c.team,observer,target)===true);
}
function inspect(s,c,h){
 const own=(s.squads||[]).filter(q=>q.team===c.team&&living(q)>0&&!q.inBuilding&&!q.travel);
 if(c.captain&&s.mode==='battle'&&s.time>=.75){
  queue(s,c,{key:'captain-ready',text:'Captain reporting. Your companies are in position to receive orders. We have no confirmed report of the rival reserve yet.',
   facts:[{type:'briefing',id:'ready',label:'First dispatch'}]});
 }
 const scout=own.find(q=>q.id===c.scoutId&&!q.rout);
 for(const opening of c.openings||[c.opening].filter(Boolean)){
  if(c.seen['breach:'+opening.id]!==undefined)continue;
  const gateValue=s.gates?.[opening.hpKey];
  const breached=typeof h.opening==='function'?h.opening(s,opening)===true:Number.isFinite(gateValue)&&gateValue<=0;
  const observed=opening.public||own.some(q=>seen(s,c,h,q,opening,130));
  if(breached&&observed){
   c.breachSeen=true;
   const fact={type:'opening',id:opening.id,label:opening.label};
   queue(s,c,{key:'breach:'+opening.id,text:opening.label+' is open. The streets beyond have not been checked.',facts:[fact]});
   if(c.academy&&!c.academy.anchor)c.academy.anchor={at:s.time,openingId:opening.id};
  }
 }
 if(scout&&c.breachSeen){
  for(const route of c.routes){
   if(!seen(s,c,h,scout,route,route.radius))continue;
   const known=(s.squads||[]).filter(q=>q.team!==c.team&&living(q)>0&&!q.inBuilding&&
    distance(route,q)<=70&&seen(s,c,h,scout,q,116));
   const found=typeof h.obstacles==='function'?h.obstacles(s,route)||[]:[];
   const obstacles=found.filter(p=>seen(s,c,h,scout,p,90));
   const facts=[{type:'route',id:route.id,label:route.label}];
   for(const q of known.slice(0,3))facts.push({type:'contact',id:q.id,label:readable(q.name,'Opposing squad')});
   for(const p of obstacles.slice(0,3))facts.push({type:'obstacle',id:p.id,label:readable(p.label,'Obstacle')});
   const detail=facts.slice(1).map(f=>f.label).join(', ');
   const key='route:'+route.id+':'+facts.slice(1).map(f=>f.type+':'+f.id).sort().join(',');
   queue(s,c,{key,facts,text:route.label+': '+(detail?'I observed '+detail+'.':'I reached the junction. I have no confirmed contacts to report. Beyond it is still unknown.')});
  }
 }
 if(scout&&c.breachSeen){
  // An allied casualty report is still an observation, not a remote live tally.
  // Never infer the cause of losses from a count or disclose unseen locations.
  for(const q of s.squads||[]){
   if(q===scout||q.team!==c.team||q.inBuilding||q.travel||!seen(s,c,h,scout,q,84))continue;
   const n=living(q),previous=(c.allyCounts??={})[q.id];
   if(!previous){c.allyCounts[q.id]={count:n,time:s.time};continue;}
   if(n<previous.count){
    const label=readable(q.name,'Friendly squad'),loss=previous.count-n;
    queue(s,c,{key:'allied-loss:'+q.id+':'+s.time.toFixed(3),text:label+': '+loss+
      (loss===1?' fewer soldier visible.':' fewer soldiers visible.')+' Cause not confirmed.',
      facts:[{type:'ally-count',id:q.id,label,count:n,previousCount:previous.count}]});
    c.allyCounts[q.id]={count:n,time:s.time};
   }else if(n>previous.count)c.allyCounts[q.id]={count:n,time:s.time};
  }
 }
 if(c.academy&&c.breachSeen)academyTick(s,c,h,own,scout);
}
function tick(s,dt=0,h={}){
 const c=current(s);if(!c)return;
 if(s.time+.0001>=c.nextScan&&(c.mode!=='direct'||c.academy)) {
  c.nextScan=s.time+.30;
  if(c.mode!=='direct')inspect(s,c,h);
  else if(c.breachSeen)academyTick(s,c,h,(s.squads||[]).filter(q=>q.team===c.team&&living(q)&&!q.travel&&!q.inBuilding),(s.squads||[]).find(q=>q.id===c.scoutId&&q.team===c.team));
 }
 if(c.ride?.status==='riding'&&s.time+.0001>=c.ride.arriveAt){
  c.ride.status='arrived';
  c.mode='direct';
  say(h,s,{type:'took-command',at:s.time});
 }
 for(const r of c.reports)if(r.deliveredAt===null&&s.time+.0001>=r.deliverAt){
  r.deliveredAt=s.time;
  for(const f of r.facts)if(f.type==='route'&&!c.known.includes(f.id))c.known.push(f.id);
  c.lastDeliveries.push(r.id);
  if(c.lastDeliveries.length>12)c.lastDeliveries.shift();
  say(h,s,{type:'dispatch-delivered',id:r.id,text:r.text,at:s.time});
 }
}
function ride(s){
 const c=current(s);
 if(!c||c.mode==='direct'||c.ride)return {ok:false,reason:'Already on the field or riding.'};
 c.ride={status:'riding',sentAt:s.time,arriveAt:s.time+c.rideDelay};
 return {ok:true,arriveAt:c.ride.arriveAt};
}
function routeChoices(s,c){
 if(!c.reports.some(r=>r.facts.some(f=>f.type==='opening')&&r.deliveredAt!==null))return [];
 const scout=(s.squads||[]).find(q=>q.id===c.scoutId&&q.team===c.team&&living(q)&&!q.rout);
 return scout?c.routes.map(o=>({id:'route:'+o.id,label:'Scout '+o.label,squadId:c.scoutId,
  legs:[{kind:'move',params:{x:o.x,y:o.y,...(o.key?{key:o.key}:{})},fallback:'hold-and-report'}]})):[];
}
function choices(s,c){
 if(!c||c.mode==='direct'||c.ride?.status==='riding')return [];
 const confirmed=c.reports.some(r=>r.deliveredAt!==null&&r.facts.some(f=>f.type==='opening'));
 return [...routeChoices(s,c),...c.replies.filter(r=>confirmed||!r.requireBreach),{id:'ride',label:'Ride forward and take command'}];
}
function reply(s,id,h={}){
 const c=current(s),choice=choices(s,c).find(x=>x.id===id);
 if(!choice)return {ok:false,reason:'That reply is no longer available.'};
 if(id==='ride')return ride(s);
 const {squadId,legs}=choice;
 if(typeof h.submit!=='function')return {ok:false,reason:'No order channel is available.'};
 const result=h.submit(s,{squadId,team:c.team,source:'dispatch',delay:c.orderDelay,replace:true,legs:clone(legs)});
 if(!result?.ok)return result||{ok:false,reason:'Order was not sent.'};
 say(h,s,{type:'dispatch-sent',id:result.id,label:choice.label,at:s.time});
 return result;
}
function academyTick(s,c,h,own,scout){
 const a=c.academy,ns=a.routeIds.map(id=>c.routes.find(r=>r.id===id)),{first,occupied}=a;
 const candidates=own.filter(q=>q!==scout&&!q.rout);
 for(const route of ns){
  const group=candidates.find(q=>q.z===route.z&&distance(q,route)<=route.radius);
  if(group){
   occupied[route.id]={at:s.time,squadId:group.id};
   if(!first[route.id])note(s,{type:'credible-threat',routeId:route.id,squadId:group.id,observed:true});
  }else delete occupied[route.id];
  if(c.known.includes(route.id)&&!(route.id in a.seenAt))a.seenAt[route.id]=s.time;
 }
 const [l,r]=ns;
 if(!a.analysis&&occupied[l.id]&&occupied[r.id]&&occupied[l.id].squadId!==occupied[r.id].squadId){
  a.analysis={at:s.time,result:'two-threats',routes:[l.id,r.id]};
  note(s,{type:'two-threats',observed:true});
 }
 if(a.reserveId){
  const reserve=(s.squads||[]).find(q=>q.id===a.reserveId&&q.team!==c.team&&living(q)>0&&!q.rout&&!q.inBuilding);
  if(reserve&&own.some(q=>seen(s,c,h,q,reserve,110))){
   const site=ns.find(route=>Math.hypot(reserve.x-route.x,reserve.y-route.y)<=route.radius+14);
   if(site&&a.seenReserve!==site.id){
    a.seenReserve=site.id;
    note(s,{type:'reserve-sighted',routeId:site.id,observed:true});
   }
  }
 }
}
const academyEvents=new Set(['credible-threat','two-threats','reserve-sighted','opening-used','objective-secured']);
function note(s,event){
 const c=current(s),a=c?.academy;
 if(!a||event?.observed!==true||!academyEvents.has(event.type))return false;
 if(event.routeId!==undefined&&!a.routeIds.includes(event.routeId))return false;
 const e={type:event.type,at:s.time};
 if(event.routeId)e.routeId=event.routeId;
 if(event.squadId)e.squadId=event.squadId;
 if(e.type==='credible-threat'&&e.routeId&&!a.first[e.routeId])a.first[e.routeId]={at:s.time,squadId:e.squadId};
 if(a.events.length>=32)a.events.shift();
 a.events.push(e);return true;
}
function predict(s,routeId){
 const a=current(s)?.academy;
 if(!a||!a.anchor||a.prediction||!a.routeIds.includes(routeId)||a.analysis)return false;
 a.prediction={routeId,at:s.time};return true;
}
function debrief(s){
 const c=current(s),a=c?.academy;if(!a)return null;
 const reserve=[...a.events].reverse().find(e=>e.type==='reserve-sighted');
 const used=[...a.events].reverse().find(e=>e.type==='opening-used'||e.type==='objective-secured');
 const label=id=>c.routes.find(r=>r.id===id)?.label||id;
 const [l,r]=a.routeIds.map(id=>a.first[id]);
 let takeaway='Neither route has become a credible threat yet.';
 if(a.analysis)takeaway='Two different squads reached threatening positions at the same time. That made both approaches credible.';
 else if(l&&r)takeaway=Math.abs(l.at-r.at)>a.window?'Both routes were threatened, but more than '+a.window+' seconds apart. The rival could answer them one at a time.':'Both routes were threatened, but not at the same time.';
 else if(l||r)takeaway='Only one route was threatened. The other squad was not yet in a position to act.';
 if(reserve)takeaway+=' The reserve was seen at '+label(reserve.routeId)+' at '+format(reserve.at)+'.';
 if(used)takeaway+=' Your troops used '+label(used.routeId)+' at '+format(used.at)+'.';
 return {takeaway,anchor:a.anchor&&{...a.anchor},prediction:a.prediction&&{...a.prediction},
  events:clone(a.events),routes:a.routeIds.map(id=>({id,label:label(id)})),simultaneous:a.analysis?.result==='two-threats'};
}
function format(t){const n=Math.floor(t);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');}
function view(s){
 const c=current(s);
 if(!c)return {mode:'direct',ride:null,reports:[],choices:[],known:[],academy:null};
 return {mode:c.mode,ride:c.ride&&{...c.ride},reports:c.reports.filter(r=>r.deliveredAt!==null).map(r=>({
   id:r.id,text:r.text,observedAt:r.observedAt,deliveredAt:r.deliveredAt,age:Math.max(0,s.time-r.observedAt),facts:clone(r.facts)})),
  choices:choices(s,c).map(({id,label})=>({id,label})),known:c.known.slice(),academy:debrief(s)};
}
const api={init,tick,view,ride,reply,note,predict,debrief,format};
root.RiverDispatch=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
