/* Coordinated orders for the fictional Riverbend battlefield. */
(function(root){
'use strict';
const names={flank:'Hold & Flank',wing:'Guard the Wing',relief:'Relieve the Line'};
const roles=Object.keys(names),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const head=q=>q?.orders?.[0];
const usable=(q,team)=>q?.team===team&&!q.z&&!q.inBuilding&&!q.travel&&!q.rout&&q.morale>=28&&
 q.units.some(u=>u.hp>0)&&!['CREW','CROSS','FLEE','RETREAT'].includes(head(q)?.type);
const state=s=>s.maneuvers??={next:1,active:{},nextRead:0,nextRival:14};
const own=(s,id)=>s.squads.find(q=>q.id===id);
const token=(p)=>'maneuver-'+p.id;
const attached=(q,p)=>head(q)?.maneuverToken===token(p);
function send(s,q,p,kind,params,api){
 if(!api.issue(s,q,{type:kind,params}))return false;
 head(q).maneuverToken=token(p);return true;
}
const status=(p,k,n)=>{p.phase=k;p.note=n;};
function stop(s,p,api,reason){
 for(const id of [p.front,p.support]){const q=own(s,id);if(attached(q,p))api.issue(s,q,{type:'HOLD',params:{facing:q.face}});}
 status(p,'Ended',reason);
}
function sidePoint(s,q,at,angle,side,api,screen=false,other=null){
 const fx=Math.cos(angle),fy=Math.sin(angle);
 for(const span of (screen?[31,38,24]:q.role==='cavalry'?[67,56,48]:[48,40,57])){
  for(const along of (screen?[-8,-16,3]:[-18,-29,-9])){
   const x=at.x+fx*along-fy*span*side,y=at.y+fy*along+fx*span*side;
   if(other&&dist({x,y},other)<25)continue;
   const p=api.point(s,q,x,y);if(p)return p;
  }
 }
 return null;
}
function issue(s,raw,api,team=s.playerTeam){
 if(s.mode!=='battle'||!roles.includes(raw.kind)||raw.front===raw.support)return false;
 const f=own(s,raw.front),r=own(s,raw.support),e=own(s,raw.target),type=raw.kind;
 if(!usable(f,team)||!usable(r,team)||!['spears','swords'].includes(f.role)||r.role==='archers')return false;
 if(type==='flank'&&(!e||e.team===team||e.z!==0||!api.sees(s,team,e)||!api.reaches(s,f,e)))return false;
 const st=state(s),current=st.active[team];
 if(current&&current.phase!=='Ended'&&current.phase!=='Complete')return false;
 const p={id:st.next++,kind:type,team,front:f.id,support:r.id,target:e?.id,side:raw.side===-1?-1:1,phase:'Waiting',note:'',
  at:s.time,until:s.time+(type==='flank'?17:14)};
 if(type==='wing'){
  const goal=sidePoint(s,r,f,f.face,p.side,api,true,f);
  if(!goal||!send(s,r,p,'ATTACK_MOVE',goal,api))return false;
  p.goal=goal;status(p,'Screening','Wing moves to a separate post; the front keeps its current order.');
 }else if(type==='relief'){
  if(!send(s,r,p,'GUARD',{friend:f.id,reinforce:true},api))return false;
  status(p,'Supporting','Reserve forms behind the front. It steps forward only if the line gives way.');
 }else{
  const goal=sidePoint(s,r,e,e.face,p.side,api,false,f);
  if(!goal||!send(s,f,p,'ATTACK',{target:e.id},api))return false;
  if(!send(s,r,p,'HOLD',{facing:r.face},api)){if(attached(f,p))api.issue(s,f,{type:'HOLD',params:{facing:f.face}});return false;}
  p.goal=goal;status(p,'Waiting for contact','The wing holds until the front actually makes contact.');
 }
 st.active[team]=p;
 if(team===s.playerTeam)api.say(s,names[type]+': '+p.note);
 return true;
}
function tick(s,api){
 const st=state(s);if(s.time<st.nextRead)return;st.nextRead=s.time+.24;
 for(const p of Object.values(st.active)){
  if(['Ended','Complete'].includes(p.phase))continue;
  const f=own(s,p.front),r=own(s,p.support),e=own(s,p.target);
  if(!attached(r,p)||p.kind==='flank'&&!attached(f,p)){stop(s,p,api,'A newer order replaced this maneuver.');continue;}
  if(s.time>=p.until||!usable(r,p.team)||!f||f.rout||!f.units.some(u=>u.hp>0)){stop(s,p,api,'The window closed; remaining troops hold.');continue;}
  if(p.kind==='relief'){
   if(f.brokenFormation)status(p,'Relieving','The front broke. The reserve can take up its position.');
   continue;
  }
  if(p.kind==='wing'){
   if(dist(r,p.goal)<14)status(p,'On the wing','Screen established. The front keeps its order.');
   else if(r.blocked)stop(s,p,api,'Wing route blocked; holding instead.');
   continue;
  }
  if(!e||!e.units.some(u=>u.hp>0)||!api.sees(s,p.team,e)){stop(s,p,api,'Contact lost. The wing does not chase a hidden target.');continue;}
  if(f.brokenFormation){stop(s,p,api,'The front broke before it could keep the opponent occupied.');continue;}
  if(p.phase==='Waiting for contact'&&f.contactRead?.engaged&&f.contactRead.enemyId===e.id){
   const goal=sidePoint(s,r,e,e.face,p.side,api,false,f);
   if(!goal||!send(s,r,p,'MOVE',goal,api)){stop(s,p,api,'No clear wing route.');continue;}
   p.goal=goal;status(p,'Wing moving','Front contact confirmed. The wing is moving to its own approach.');
  }else if(p.phase==='Wing moving'){
   if(r.blocked){stop(s,p,api,'Wing route blocked; holding instead.');continue;}
   if(dist(r,p.goal)<14){
    const x=r.x-e.x,y=r.y-e.y,facing=(x*Math.cos(e.face)+y*Math.sin(e.face))/(Math.hypot(x,y)||1);
    if(facing>.40){stop(s,p,api,'The rival turned to face the wing. No flank bonus.');continue;}
    if(send(s,r,p,'ATTACK',{target:e.id},api))status(p,'Complete','Wing reached the side. Normal contact and facing rules decide the exchange.');
   }
  }
 }
 if(s.time<st.nextRival)return;
 st.nextRival=s.time+2.4;
 const team=s.playerTeam==='red'?'blue':'red';
 if(st.active[team]&&!['Complete','Ended'].includes(st.active[team].phase))return;
 const front=s.squads.find(q=>usable(q,team)&&['swords','spears'].includes(q.role)&&q.contactRead?.engaged&&q.contactRead.flank);
 if(!front)return;
 const foe=own(s,front.contactRead.enemyId);
 if(!foe||!api.sees(s,team,foe))return;
 const spare=s.squads.filter(q=>q!==front&&usable(q,team)&&q.role!=='archers'&&!q.contactRead?.engaged&&dist(q,front)<110).sort((a,b)=>dist(a,front)-dist(b,front))[0];
 if(!spare)return;
 const sx=-Math.sin(front.face),sy=Math.cos(front.face),side=(foe.x-front.x)*sx+(foe.y-front.y)*sy<0?-1:1;
 if(issue(s,{kind:'wing',front:front.id,support:spare.id,side},api,team))st.nextRival=s.time+15;
}
const current=(s,team=s.playerTeam)=>s.maneuvers?.active[team]??null;
const busy=(s,q)=>{
 const p=current(s,q.team);return p&&!['Complete','Ended'].includes(p.phase)&&attached(q,p);
};
function cancel(s,api){const p=current(s);if(!p||['Complete','Ended'].includes(p.phase))return false;stop(s,p,api,'Maneuver called off.');return true;}
const api={names,issue,tick,current,busy,cancel,usable};
root.RiverManeuvers=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
