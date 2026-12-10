/* Gate Ward leadership for the Riverbend field playtest.
   The king and captains are the actual officers in their existing squads. */
(function(root){
'use strict';
const B=root.StoneBattle,G=root.RiverGeometry;
const RADIUS=68,SHOCK_RADIUS=76,COOLDOWN=18,SHOCK=10;
const names={blue:'King Alaric',red:'King Roderic'};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const isField=m=>['field','siege'].includes(m?.scenario)&&m.policy==='reactive';
const living=(q,u)=>u?.hp>0&&!u.fall&&!q.rout&&!q.inBuilding&&!q.travel&&q.morale>=12;
const followUnit=q=>q?.units?.find(u=>u.i===0);
const signalRecipient=q=>q.units.find(u=>u.i===0&&u.hp>0)??q.units.find(u=>u.hp>0&&!u.fall);
function setup(m){
 if(!isField(m))return;
 for(const q of m.s.squads){
  const u=followUnit(q);
  if(!u)continue;
  u.isOfficer=true;
  if(q.type==='line'||m.scenario==='siege'&&['ward','chief'].includes(q.id)){
   q.king=u;
   u.name=names[q.team];u.rank='King';u.isKing=true;
   q.royalReadyAt=0;
  }else{
   u.rank='Captain';
  }
 }
}
function nearby(m,q,k,limit){
 return m.s.squads.filter(friend=>{
  const recipient=signalRecipient(friend);
  return friend.team===q.team&&living(friend,recipient)&&k.z===recipient.z&&distance(k,recipient)<=limit&&
    (!G||G.reach(m.s,k,recipient,true));
 });
}
function rallyCandidates(m,q,k){
 const t=m.s.time;
 return nearby(m,q,k,RADIUS).filter(friend=>
   !friend.regroup&&t>=(friend.rallyUntil??0)&&(((friend.integrity??1)<=.76&&followUnit(friend)?.hp>0)||
    (friend.morale<=82&&(t-(friend.lastExchange??-20)<3||t-(friend.contactAt??-20)<3))));
}
function status(m,q,u=followUnit(q)){
 if(!isField(m)||!q||!u?.isOfficer)return null;
 const king=q.king===u,cooldown=king?Math.max(0,(q.royalReadyAt??0)-m.s.time):0;
 const candidates=king&&living(q,u)?rallyCandidates(m,q,u).length:0;
 return {title:u.rank,king,ready:king&&living(q,u)&&cooldown===0&&candidates>0,cooldown,candidates,radius:RADIUS};
}
function royalRally(m,q,k,api){
 if(!status(m,q,k)?.ready||m.s.mode!=='battle'||m.done)return false;
 // Native rally restores cohesion. A king can also shore up morale while
 // the formation is still intact, before it reaches the normal Rally threshold.
 const affected=rallyCandidates(m,q,k).filter(friend=>{
  if(B.rally(m.s,friend))return true;
  const listener=signalRecipient(friend);
  if(!living(friend,listener)||friend.morale>82||m.s.time<(friend.rallyUntil??0))return false;
  friend.morale=Math.min(100,friend.morale+8);
  friend.rallyUntil=m.s.time+8;
  return true;
 });
 if(!affected.length)return false;
 q.royalReadyAt=m.s.time+COOLDOWN;
 const others=affected.map(friend=>friend.name.replace(/^(Cobalt|Crimson) /,'')).join(', ');
 api.story(m,q,k,k.name+' calls a Royal Rally: '+others+' '+(affected.length===1?'steadies':'steady')+'.','royal-rally',0);
 return true;
}
function command(m,q,u,action,api){
 return action==='royal-rally'&&q?.team===(m.scenario==='siege'?m.s.playerTeam:'blue')&&q.king===u&&royalRally(m,q,u,api);
}
function tick(m,api){
 if(!isField(m)||m.s.mode!=='battle'||m.done)return;
 const t=m.s.time;
 if(t<(m.nextRoyalCheck??0))return;
 m.nextRoyalCheck=t+.30;
 for(const q of m.s.squads){
  const k=q.king;
  if(!k)continue;
  if(k.hp<=0&&!q.kingLossRecorded){
   q.kingLossRecorded=true;
   // Officers already suffer native loss inside the king's own squad. Apply
   // local shock once to the others, without routing them by fiat.
   const affected=nearby(m,q,k,SHOCK_RADIUS).filter(friend=>friend!==q);
   for(const friend of affected)friend.morale=Math.max(12,friend.morale-SHOCK);
   api.story(m,q,k,k.name+' has fallen'+(affected.length?'; '+affected.length+' nearby '+(affected.length===1?'squad loses':'squads lose')+' heart.':'.'),'king-fallen',0);
   continue;
  }
  if(!living(q,k)||q.regroup||q.playerUntil>t||t<(q.royalReadyAt??0))continue;
  const recipients=rallyCandidates(m,q,k);
  // Save the order for a real turning point, rather than spending the team's
  // rally automatically on the first minor loss of cohesion.
  if(recipients.length>=2||recipients.some(friend=>friend.brokenFormation&&friend.morale<50||friend.morale<=74||friend.morale<=82&&(friend.integrity??1)<.86))royalRally(m,q,k,api);
 }
}
root.FieldCommanders={setup,tick,command,status};
})(typeof window==='undefined'?globalThis:window);
