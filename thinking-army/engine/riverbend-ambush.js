(function(global){
'use strict';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const key=(site)=>site.block;
const stance=q=>q.role==='spears'?'pike':'guard';
const posted=(q,point)=>q&&q.z===(point.z??0)&&dist(q,point)<25;
function update(s,api){
 if(s.playerTeam==='red'||s.scenario==='defense'||s.mode!=='battle'||s.paused||!s.buildings?.length)return;
 const map=api.map||global.StoneMap;
 const sites=api.sites||map?.townAmbush;
 if(!sites||!map?.nodes)return;
 const mem=s.townAmbush??={next:0,plan:null,spent:{},retry:{}};
 const now=s.time;
 if(now+.001<mem.next)return;
 mem.next=now+.65;
 const live=q=>q&&!q.rout&&!q.routed&&q.morale>=12&&(api.count?.(q)??q.n??0)>0;
 const valid=q=>live(q)&&!q.travel&&q.z===0&&api.ready?.(s,q)!==false;
 const red=s.squads.filter(q=>q.team==='red'&&valid(q));
 const blue=s.squads.filter(q=>q.team==='blue'&&live(q));
 const canClaim=q=>q&&!q.layerTag?.startsWith('front')&&q.layerTag!=='committed'&&
  !(q.defenseAssignment?.until>now)&&!(now-(q.pinnedAt??-Infinity)<1.2);
 const same=(q,id)=>q?.id===id;
 const locate=id=>s.buildings.find(b=>b.id===id&&b.hp>0);
 const protectedBy=(b,q)=>same(q,b?.garrison);
 const trigger=(site,e)=>e.z===(site.trigger.z??0)&&dist(site.trigger,e)<(site.trigger.r??55);
 const sees=(q,e)=>q&&api.visible?.(s,q,e)===true;
 const slit=(q,e,b)=>protectedBy(b,q)&&api.canShoot?.(s,q,e)===true;
 const pointFor=t=>{const p=map.nodes[key(t)];return p&&{x:p[0],y:p[1],z:p[2]};};
 const abort=()=>{
  const old=mem.plan;if(!old)return;
  const bow=red.find(q=>same(q,old.bow)),body=red.find(q=>same(q,old.body));
  if(bow){bow.townUntil=now;if(protectedBy(locate(old.id),bow))api.leave?.(s,bow);}
  if(body)body.townUntil=now;
  if(!old.spring)mem.retry[old.id]=now+9;
  mem.plan=null;
 };
 let p=mem.plan;
 if(p){
  const b=locate(p.id),t=sites[p.id];
  const bow=red.find(q=>same(q,p.bow)),body=red.find(q=>same(q,p.body));
  if(!b||!t||!bow||s.fallBack&&(p.spring===null||(s.keep??0)>.3)||now>p.expires||
      bow.defenseAssignment?.until>now||body?.defenseAssignment?.until>now){abort();return;}
  bow.townUntil=now+1.45;
  if(body&&p.spring)body.townUntil=now+1.45;
  const sight=blue.filter(e=>trigger(t,e)&&(slit(bow,e,b)||sees(body,e)||sees(bow,e)));
  if(!sight.length||!protectedBy(b,bow))return;
  if(!p.spring){
   p.spring=now;
   if(body)body.townUntil=now+1.45;
   p.expires=now+10;
   mem.spent[p.id]=true;
   api.say?.(s,b.name+' opens fire. Red infantry move to block the lane.');
  }
  const point=pointFor(t);
  if(!point||!body||now-(body.pinnedAt??-Infinity)<1.15)return;
  if(!p.blockOrder){
   p.blockOrder=api.send(s,body,{type:'MOVE',params:{key:key(t),x:point.x,y:point.y,facing:t.face??Math.PI}})!==false;
  }
  if(!p.holdOrder&&posted(body,point)){
   api.formation?.(s,body,stance(body));
   p.holdOrder=api.send(s,body,{type:'HOLD',params:{facing:t.face??Math.PI}})!==false;
  }
  return;
 }
 if(s.fallBack)return;
 if(!(s.gates?.outer<=0)&&!blue.some(e=>red.some(q=>dist(q,e)<145&&sees(q,e))))return;
 const candidates=[];
 for(const [id,t] of Object.entries(sites)){
  const b=locate(id),point=pointFor(t);
  if(!b||!point||mem.spent[id]||(mem.retry[id]??0)>now||!t.trigger)continue;
  const bow=red.filter(q=>q.role==='archers'&&q.ammo>4&&canClaim(q)&&(!b.garrison||protectedBy(b,q))&&dist(q,b.door??b)<(id==='stair-house'?255:205))
   .sort((a,bq)=>dist(a,b.door??b)-dist(bq,b.door??b))[0];
  if(!bow)continue;
  const bodies=red.filter(q=>['swords','spears'].includes(q.role)&&canClaim(q)&&
   (q.id!=='redgate'||id==='market-house')&&dist(q,point)<165);
  const body=bodies.sort((a,bq)=>dist(a,point)-dist(bq,point))[0];
  if(!body)continue;
  // Preparation follows a sighting near this lane, not a hidden route/order.
  const seen=blue.some(e=>e.z===0&&dist(t.trigger,e)<Math.max(140,(t.trigger.r??55)+65)&&
   (sees(bow,e)||sees(body,e)));
  if(!seen)continue;
  candidates.push({id,b,bow,body,score:dist(bow,b.door??b)+dist(body,point)});
 }
 candidates.sort((a,b)=>a.score-b.score||a.id.localeCompare(b.id));
 const c=candidates[0];
 if(!c||!protectedBy(c.b,c.bow)&&api.garrison(s,c.bow,c.id)===false)return;
 p=mem.plan={id:c.id,bow:c.bow.id,body:c.body.id,expires:now+17,spring:null};
 // The infantry remains otherwise available until the ambush is sprung.
 c.bow.townUntil=now+1.45;
}
const Ambush={update};
global.RiverAmbush=Ambush;
if(typeof module!=='undefined')module.exports=Ambush;
})(typeof window==='undefined'?globalThis:window);
