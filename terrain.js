/* Stonegate's physical route widths and the tradeoffs of its four troop types. */
(function(global){
'use strict';
const M=global.StoneMap||require('./map-data.js');
const minimumMountedWidth=56;
const infantryOnly=new Set(['stair','ladder','tower']);
const WIDTH_REASON='Too narrow for cavalry';
const tips=Object.freeze({
 cavalry:'Wide outer gate only. Sharp turns and enclosed ground break charge momentum.',
 spears:'Braced pikes resist cavalry from the front, but turn slowly and take harder side hits.',
 swords:'Swords close well on foot. Unshielded swords take more arrow damage on open ground.',
 archers:'Clear lanes matter. A dense friendly screen nearby blocks same-level fire; elevated shots can clear it.'
});
function edgeFits(q,from,to,kind){
 return q.role!=='cavalry'||!(M.nodes[from]?.[2]||M.nodes[to]?.[2]||infantryOnly.has(kind)||((M.gateWidths[kind]??Infinity)<minimumMountedWidth));
}
function mountedBarrier(q,gate){return q.role==='cavalry'&&gate!=null&&M.gateWidths[gate]<minimumMountedWidth;}
function narrowGoal(q,key){return q.role==='cavalry'&&(M.nodes[key]?.[2]===1||key==='inner'||key==='keep');}
function chargeTravel(q,dx,dy,dt,enabled){
 if(!enabled||q.z!==0||q.travel||q.x>=M.openFieldX)return 0;
 const d=Math.hypot(dx,dy),bank=q.chargeRun||0;
 if(d<=dt*22)return Math.max(0,bank-dt*32);
 const along=(Math.cos(q.face)*dx+Math.sin(q.face)*dy)/d;
 return Math.max(0,Math.min(82,bank+(along>=.72?d:-dt*93)));
}
function bracedPikes(q){return q.role==='spears'&&q.formation==='pike'&&!q.moving&&!q.brokenFormation&&!q.travel;}
function turnScale(q){return bracedPikes(q)?.74:1;}
function sideDamage(q,front){return !front&&bracedPikes(q)?1.13:1;}
function openSwordDamage(q,u,covered){
 return q.role==='swords'&&u.z===0&&u.x<M.openFieldX&&!(covered&&['guard','testudo','square'].includes(q.formation)&&!q.brokenFormation)?1.13:1;
}
function screened(a,b,friends,team){
 if(a.z!==b.z||Math.hypot(b.x-a.x,b.y-a.y)<24)return false;
 const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);let blockers=0;
 for(const {q,u} of friends){
  if(q.team!==team||q.role==='archers'||q.rout||u.hp<=0||u.z!==a.z)continue;
  const x=u.x-a.x,y=u.y-a.y,along=(x*dx+y*dy)/d;
  if(along<8||along>Math.min(46,d-7)||Math.abs((x*dy-y*dx)/d)>3.4)continue;
  if(++blockers>=2)return true;
 }
 return false;
}
const api={WIDTH_REASON,tips,edgeFits,mountedBarrier,narrowGoal,chargeTravel,turnScale,sideDamage,openSwordDamage,screened};
global.StoneTerrain=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
