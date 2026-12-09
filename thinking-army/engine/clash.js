(function(global){
'use strict';
const CONTACT=2.3, BREAK=.34, REFORM=.55, RALLY=18;
const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
const live=q=>q&&!q.rout&&!q.routed&&q.morale>=12&&(!q.units||q.units.some(u=>u.hp>0));
const staying=(q,o)=>q.z===o.z&&Math.hypot(q.x-o.x,q.y-o.y)<100;
const now=s=>s.time||0;
const table=s=>s.clashEvents??=[];
const initialize=q=>{if(!Number.isFinite(q.integrity))q.integrity=1;q.brokenFormation??=false;};
function record(s,attacker,defender,damage,front){
 if(!attacker||!defender||attacker.team===defender.team||!Number.isFinite(damage)||damage<=0)return;
 const edges=table(s), found=edges.find(e=>e.a===attacker.id&&e.b===defender.id);
 const amount=Math.min(12,damage);
 if(found){found.force+=amount;found.flank+=front===false?amount:0;found.age=0;}
 else edges.push({a:attacker.id,b:defender.id,force:amount,flank:front===false?amount:0,age:0});
}
function scores(s,q){
 if(!live(q))return null;
 const byId=new Map(s.squads.map(o=>[o.id,o]));
 const candidates=new Map(),entries=s.clashEvents||[];
 for(const e of entries){
  if(e.age>CONTACT)continue;
  const outgoing=e.a===q.id;
  if(!outgoing&&e.b!==q.id)continue;
  const o=byId.get(outgoing?e.b:e.a);
  if(!live(o)||!staying(q,o))continue;
  const r=candidates.get(o.id)||{o,outgoing:0,incoming:0,flank:0};
  if(outgoing)r.outgoing+=e.force;
  else{r.incoming+=e.force;r.flank+=e.flank;}
  candidates.set(o.id,r);
 }
 if(!candidates.size)return null;
 const rows=[...candidates.values()].sort((a,b)=>(b.incoming+b.outgoing)-(a.incoming+a.outgoing)||a.o.id.localeCompare(b.o.id));
 const total=rows.reduce((a,r)=>({incoming:a.incoming+r.incoming,outgoing:a.outgoing+r.outgoing,flank:a.flank+r.flank}),{incoming:0,outgoing:0,flank:0});
 const opponent=rows[0].o;
 function support(ally,foe){
  return Math.min(24,entries.filter(e=>e.b===foe.id&&e.a!==ally.id&&e.age<CONTACT&&staying(ally,byId.get(e.a)||{})&&live(byId.get(e.a))).reduce((n,e)=>n+e.force*.6,0));
 }
 return {opponent:opponent.id,...total, support:support(q,opponent),foeSupport:support(opponent,q)};
}
function meter(s,q){
 const r=scores(s,q);
 if(!r)return null;
 const a=r.outgoing+r.support,b=r.incoming+r.foeSupport*.25+r.flank*.32;
 return {opponent:r.opponent,advantage:(a+10)/(a+b+20),pressure:clamp((a+b)/95),integrity:clamp(q.integrity??1)};
}
function update(s,dt,say=()=>{}){
 if(!Number.isFinite(dt)||dt<=0||s.paused||s.result)return;
 for(const edge of table(s)){
  edge.age+=dt;
  const decay=Math.exp(-dt*.76);edge.force*=decay;edge.flank*=decay;
 }
 s.clashEvents=s.clashEvents.filter(e=>e.age<CONTACT&&e.force>.18);
 const metrics=s.squads.map(q=>meter(s,q));
 s.squads.forEach((q,i)=>{
  initialize(q);
  if(!live(q))return;
  const read=metrics[i];
  if(read){
   const strain=read.pressure*(.040+Math.max(0,.63-read.advantage)*.29)*(q.formation==='guard'?.82:1);
   q.integrity=clamp(q.integrity-strain*dt);
   if(q.integrity<=BREAK&&!q.brokenFormation){
    q.brokenFormation=true;
    q.morale=Math.max(0,q.morale-7);
    say((q.name||q.id)+' formation breaks.');
   }
   if(q.brokenFormation&&read.advantage<.49){
    q.morale=Math.max(0,q.morale-read.pressure*1.6*dt);
   }
  }else{
   q.integrity=clamp(q.integrity+dt*(q.brokenFormation?.037:.064));
   if(q.brokenFormation&&q.integrity>=REFORM){q.brokenFormation=false;say((q.name||q.id)+' reforms.');}
  }
 });
}
function rally(s,q){
 if(!q||!s.squads.includes(q)||s.result||!live(q)||now(s)<(q.rallyUntil||0))return false;
 initialize(q);
 const officer=q.units?.find(u=>u.i===0);
 if(!officer||officer.hp<=0||q.integrity>.76)return false;
 q.integrity=clamp(q.integrity+.34);
 q.morale=clamp(q.morale+10,0,100);
 if(q.integrity>=REFORM)q.brokenFormation=false;
 q.rallyUntil=now(s)+RALLY;
 return true;
}
const clash={record,update,meter,rally};
if(typeof module!=='undefined')module.exports=clash;
global.StoneClash=clash;
})(typeof window!=='undefined'?window:globalThis);
