/* Parchment dispatches use observed reports and normal battle orders. */
(function(root){
'use strict';
const living=q=>q?.units?.some(u=>u.hp>0);
const ready=q=>living(q)&&!q.rout&&!q.travel&&!q.inBuilding&&!['CREW','CROSS'].includes(q.orders?.[0]?.type);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const captain=s=>s.commandPost?.captain;
const init=()=>({closed:[],orders:[],lesson:null});
function pending(s){
 const post=s.commandPost,c=captain(s);
 if(s.mode!=='battle'||!c||post.mode!=='command'||post.ride?.status==='riding')return null;
 return post.reports.find(r=>r.deliveredAt!=null&&!c.closed.includes(r.id))||null;
}
function briefing(s,map,report){
 const post=s.commandPost,c=captain(s),team=post.team,r=map.captainPosts?.[team];
 if(!r)return null;
 const allied=(s.squads||[]).filter(q=>q.team===team&&ready(q));
 const get=id=>allied.find(q=>q.id===id);
 const scout=get(post.scoutId),foot=allied.filter(q=>q.id!==post.scoutId&&q.z===0&&['swords','spears'].includes(q.role));
 const front=r.front.map(get).find(q=>q&&foot.includes(q))||foot[0];
 const wing=r.wing.map(get).find(q=>q&&q!==front&&q.z===0&&q.id!==post.scoutId)||foot.find(q=>q!==front);
 const opening=post.reports.some(p=>p.deliveredAt!=null&&p.deliveredAt<=report.deliveredAt&&p.facts.some(f=>f.type==='opening'));
 const phase=opening?r.open:r.closed;
 const point=({key,x,y})=>({key,x:x??map.nodes[key][0],y:y??map.nodes[key][1]});
 const loc=(key,x,y)=>point({key,x,y});
 const postAt=(q,p,type)=>({squad:q.id,type,params:point(p)});
 const named=q=>q?.name||'No squad ready';
 const usedRoute=report.facts.find(f=>f.type==='route')?.id;
 const scoutTarget=opening&&usedRoute==='quay'?loc('hold'):point(phase.recon);
 const scoutLabel=opening?(usedRoute==='quay'?'Market Lane':'Quay Road'):phase.reconLabel;
 const options=[
  {id:'scout',title:'Scout '+scoutLabel,body:named(scout)+' checks the route while the line holds. Better information costs time.',available:Boolean(scout),actions:scout?[postAt(scout,scoutTarget,'MOVE')]:[]},
  {id:'reinforce',title:'Hold and reinforce',body:named(front)+' holds; '+named(wing)+' forms behind it. Safer, but it gives up initiative.',available:Boolean(front&&wing),
   actions:front&&wing?[{squad:front.id,type:'HOLD',params:{facing:front.face}},{squad:wing.id,type:'GUARD',params:{friend:front.id,reinforce:true}}]:[]},
  {id:'fork',title:phase.forkTitle,body:named(front)+' shows strength at '+phase.primaryLabel+' while '+named(wing)+' moves toward '+phase.wingLabel+'. Can the rival answer both?',available:Boolean(front&&wing),
   actions:front&&wing?[postAt(front,phase.primary,'ATTACK_MOVE'),postAt(wing,phase.flank,'ATTACK_MOVE')]:[]},
  {id:'reform',title:'Fall back and reform',body:named(front)+' withdraws to '+phase.fallbackLabel+'. Preserve the line and surrender ground.',available:Boolean(front),actions:front?[postAt(front,phase.fallback,'RETREAT')]:[]}
 ];
 const seenFacts=post.reports.filter(p=>p.deliveredAt!=null&&p.deliveredAt<=report.deliveredAt).flatMap(p=>p.facts).filter(f=>f.type==='route');
 const knowledge=opening?['market','quay'].map(id=>{
  const found=seenFacts.find(f=>f.id===id),label=post.routes.find(f=>f.id===id)?.label||id;
  return label+': '+(found?'scout report on file':'not confirmed');
 }).join(' · '):'Only delivered observations are confirmed.';
 return {id:report.id,message:report.text,observedAt:report.observedAt,deliveredAt:report.deliveredAt,
  from:r.from,knowledge,opening,options,predictions:[
   {id:'primary',title:phase.primaryLabel},{id:'wing',title:phase.wingLabel},{id:'unknown',title:'Not sure'}
  ],areas:[point(phase.primary),point(phase.flank)],reserve:r.reserve};
}
function read(s,map){
 const report=pending(s),c=captain(s);
 const b=report&&briefing(s,map,report);
 return {incoming:b&&{...b,options:b.options.map(({actions,...opt})=>opt)},lastOrder:c?.orders.at(-1)||null,debrief:lessonRead(c)};
}
const pointOf=(map,p)=>({x:p.x??map.nodes[p.key][0],y:p.y??map.nodes[p.key][1]});
function reply(s,map,{reportId,choice,prediction},hooks){
 const report=pending(s),c=captain(s);
 if(!report||report.id!==reportId)return false;
 const info=briefing(s,map,report);
 if(!info)return false;
 if(choice==='ride'){
  const r=hooks.ride(s);if(!r.ok)return false;
  c.closed.push(reportId);
  c.orders.push({title:'Riding to the front',status:'In transit',at:s.time,arrives:r.arriveAt});
  return true;
 }
 const selected=info.options.find(o=>o.id===choice&&o.available);
 if(!selected)return false;
 const guess=info.predictions.find(x=>x.id===prediction)?.id??null, arrives=s.time+s.commandPost.orderDelay;
 const nonce=c.orders.length+1;
 c.orders.push({nonce,title:selected.title,status:'In transit',at:s.time,arrives,decision:selected.id,actions:selected.actions});
 (s.nativeDispatches??=[]).push({at:arrives,delivered:false,order:{type:'foundation',action:'captainDeliver',nonce}});
 c.closed.push(reportId);
 if(!c.lesson||choice==='fork')c.lesson={decision:choice,title:selected.title,arrives,guess,at:s.time,areas:info.areas,
  labels:info.predictions.slice(0,2).map(o=>o.title),squads:selected.actions.map(o=>o.squad),reserve:info.reserve,
  sight:null,occupied:[false,false],twoAt:null,outcome:null,goal:selected.actions[0]?.params.key?pointOf(map,selected.actions[0].params):null,next:arrives};
 return true;
}
function deliver(s,nonce,hooks){
 const order=captain(s)?.orders.find(o=>o.nonce===nonce);
 if(!order||order.status!=='In transit'||s.time+1e-8<order.arrives)return false;
 const ok=order.actions.filter(a=>hooks.issue(s,a)).length;
 order.status=ok===order.actions.length?'Orders acknowledged':ok?'Partly acknowledged · squad unavailable':'No squad could take the order';
 return ok>0;
}
function watch(s,hooks){
 const c=captain(s);if(!c)return;
 const ride=s.commandPost.ride;if(ride?.status==='arrived'&&c.orders.at(-1)?.title==='Riding to the front')c.orders.at(-1).status='On the field · direct control';
 const a=c.lesson;if(!a||s.time<a.next)return;
 a.next=s.time+.3;
 const team=s.commandPost.team,owned=s.squads.filter(q=>q.team===team&&living(q)&&!q.rout&&!q.inBuilding);
 const groups=a.squads.map(id=>owned.find(q=>q.id===id));
 const atRoutes=a.areas.map((p,i)=>groups[i]&&!groups[i].z&&distance(groups[i],p)<36);
 if(a.decision==='fork'){
  atRoutes.forEach((v,i)=>{if(v)a.occupied[i]=true;});
  if(atRoutes.every(Boolean))a.twoAt??=s.time;
 }
 const reserve=s.squads.find(q=>q.id===a.reserve&&q.team!==team&&living(q)&&!q.inBuilding);
 const i=reserve?a.areas.findIndex(p=>distance(p,reserve)<53):-1;
 if(i>=0&&hooks.visible(s,team,reserve)){
  if(a.sight?.index!==i)a.sight={index:i,at:s.time};
  if(a.decision==='fork'&&atRoutes[1-i])a.outcome='Your second squad reached the other approach while the reserve was visible away from it.';
 }
 if(a.decision==='scout'&&s.commandPost.reports.some(r=>r.deliveredAt>=a.arrives&&r.facts.some(f=>f.type==='route')))a.outcome='Your scout sent back a delivered route report. Compare it with what you knew at the decision.';
 if(a.decision==='reinforce'&&groups[0]&&groups[1]&&distance(groups[0],groups[1])<55){
  const [f,r]=groups,proj=(r.x-f.x)*Math.cos(f.face)+(r.y-f.y)*Math.sin(f.face);
  if(proj<-14)a.outcome='Your supporting squad formed behind the front instead of competing for the same ground.';
 }
 if(a.decision==='reform'&&a.goal&&groups[0]&&distance(groups[0],a.goal)<20)a.outcome='The front reached its fallback position. Check who is still standing before you commit again.';

}
function lessonRead(c){
 const a=c?.lesson;if(!a)return null;
 const model={scout:'Value of information',reinforce:'Reserve and concentration',fork:'Force a choice',reform:'Trade ground for time'}[a.decision];
 const seen=a.sight?'The rival reserve was seen near '+a.labels[a.sight.index]+'.':'The reserve has not been confirmed. Do not count an unseen move as evidence.';
 const predicted=a.guess&&a.guess!=='unknown'?'You predicted '+a.labels[Number(a.guess==='wing')]+'. ':'';
 const result=a.decision!=='fork'?'':a.twoAt!=null?'Both groups reached their approaches at the same time. ':a.occupied.some(Boolean)?'Only one approach has been reached so far. ':'Neither group has reached its assigned approach yet. ';
 return {model,text:predicted+seen+' '+result+(a.outcome||'')};
}
const api={init,pending,read,reply,deliver,watch};
root.RiverCaptain=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
