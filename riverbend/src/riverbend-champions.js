/* Riverbend's optional agreement is recorded at the same fixed tick as its reply.
   A sparring score decides the agreed stakes, not battlefield damage or camera effects. */
(function(root){
'use strict';
const STALL=24, EARLIEST=44, SWING=12;
const key=(q,u)=>q.id+':'+u.i;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const living=(q,u)=>u.hp>0&&!u.fall&&!q.rout&&!q.travel&&!q.inBuilding&&!(u.z??q.z??0);
const snapshot=(q,u)=>({id:key(q,u),q:q.id,i:u.i,name:u.name,team:q.team,role:q.role,hp:u.hp,
 morale:q.morale,house:u.hero.house,longSword:!!u.longSword});
function champions(s){
 return (s.squads||[]).filter(q=>q.role==='swords'||q.role==='spears').flatMap(q=>q.units
  .filter(u=>u.hero&&living(q,u)&&(u.downUntil??0)<=s.time)
  .map(u=>({q,u,data:snapshot(q,u)})));
}
const pending=s=>['offer','bout'].includes(s.champions?.stage);
function tick(s,{visible,say}={}){
 if(s.mode!=='battle'||!s.foundation||s.champions?.stage==='closed')return;
 const c=s.champions??={stage:'waiting',progressAt:s.time,next:0,outer:s.gates.outer,market:s.gatehouse,keep:s.keep};
 if(c.stage!=='waiting'||s.time+.00001<c.next)return;
 c.next=s.time+1;
 if(s.gates.outer<c.outer-7||c.outer>0&&s.gates.outer<=0||s.gatehouse>=c.market+.09||s.keep>=c.keep+.09){
  Object.assign(c,{progressAt:s.time,outer:s.gates.outer,market:s.gatehouse,keep:s.keep});
 }
 if(s.time<EARLIEST||s.time-c.progressAt<STALL||root.RiverCaptain?.pending(s))return;
 const team=s.playerTeam, roster=champions(s), our=roster.filter(a=>a.q.team===team);
 const their=roster.filter(a=>a.q.team!==team);
 if(!our.length||!their.length)return;
 const combatants=s.squads.filter(q=>!q.rout&&!q.inBuilding&&q.units.some(u=>u.hp>0));
 // The opposing commander can only call a parley once it has actually made contact,
 // or has a nearby enemy it can see. No offers to armies hidden across the map.
 const engaged=combatants.some(q=>q.team!==team&&(
   q.contactRead?.engaged||combatants.some(a=>a.team===team&&distance(q,a)<125&&visible?.(s,q.team,a))
 ));
 // A breached, still-contested threshold is a public stalemate even when
 // the gatehouse conceals one side's ranks. Require both armies near it.
 const gate=root.StoneMap?.nodes?.lg;
 const atGate=s.gates.outer<=0&&gate&&['blue','red'].every(side=>combatants.some(q=>q.team===side&&
  Math.hypot(q.x-gate[0],q.y-gate[1])<(side==='blue'?145:155)));
 const atWall=combatants.some(q=>q.travel?.crossing?.fighting&&q.travel.crossing.queued>0);
 if(!engaged&&!atGate&&!atWall)return;
 const rival=their.sort((a,b)=>b.u.hp-a.u.hp||b.q.morale-a.q.morale||a.data.id.localeCompare(b.data.id))[0].data;
 Object.assign(c,{stage:'offer',at:s.time,rival,candidates:our.map(a=>a.data)});
 say?.(s,'A scroll arrives under a flag of truce: the rival proposes a Champion’s Challenge.');
}
function seeded(seed,stamp,id){
 let h=(Number(seed)||0)^(Math.round(stamp*60)|0)^0x1ac077;
 for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),16777619)>>>0;
 return ()=>{h=(Math.imul(h,1664525)+1013904223)>>>0;return h/4294967296;};
}
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
function contest(s,a,b){
 const random=seeded(s.seed,s.time,[a.id,b.id].sort().join('|'));
 const weight=(p,g)=>clamp(p.hp/18,.1,1)*.22+clamp(p.morale/100,0,1)*.16+
  (g==='probe'&&p.longSword?.06:0)+(g==='parry'&&p.house==='greenwatch'?.045:0)+
  (g==='press'&&p.house==='emberheart'?.04:0);
 const beats=[], score=[0,0];
 const people=a.id<b.id?[a,b]:[b,a];
 for(let i=0;i<5&&Math.max(...score)<3;i++){
  const styles=['probe','parry','press'],style=styles[Math.floor(random()*styles.length)];
  // The difference in readiness shifts the odds but no named house auto-wins.
  const chance=clamp(.5+weight(people[0],style)-weight(people[1],style),.24,.76);
  const scorer=random()<chance?0:1;score[scorer]++;
  const winner=people[scorer],loser=people[1-scorer];
  beats.push({style,scorer:winner.id,against:loser.id,score:[score[people.indexOf(a)],score[people.indexOf(b)]]});
 }
 return {beats,winner:people[score[0]===3?0:1].id};
}
function reply(s,{choice,champion}={},say){
 const c=s.champions;
 if(s.mode!=='battle'||!c)return false;
 if(choice==='finish'&&c.stage==='bout'){
  const won=c.bout.winner===c.bout.ours.id;
  c.stage='closed';c.won=won;
  if(c.terms==='withdraw'){
   s.mode='ended';s.won=won;s.failed=!won;s.outcome=won?'champions won':'champions lost';
  }else{
   const losing=won?c.rival.team:c.bout.ours.team;
   for(const q of s.squads)if(q.team===losing&&q.units.some(u=>u.hp>0))q.morale=Math.max(0,q.morale-SWING);
  }
  say?.(s,(won?c.bout.ours.name:c.rival.name)+' wins the Champion’s Challenge. '+(c.terms==='withdraw'?
   (won?'The rival withdraws.':'Your army honors the truce and withdraws.'):'The losing army loses '+SWING+' morale; fighting resumes.'));
  return true;
 }
 if(c.stage!=='offer')return false;
 if(choice==='decline'){c.stage='closed';say?.(s,'The Champion’s Challenge was declined. The battle resumes.');return true;}
 if(!['accept','counter'].includes(choice))return false;
 const current=champions(s),ours=current.find(a=>a.data.id===champion&&a.q.team===s.playerTeam&&c.candidates.some(b=>b.id===champion));
 const rival=current.find(a=>a.data.id===c.rival.id&&a.q.team!==s.playerTeam);
 if(!ours||!rival)return false;
 c.terms=choice==='accept'?'withdraw':'morale';
 c.bout={ours:ours.data,rival:rival.data,...contest(s,ours.data,rival.data)};
 c.stage='bout';return true;
}
const api={tick,reply,pending};
root.RiverChampions=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
