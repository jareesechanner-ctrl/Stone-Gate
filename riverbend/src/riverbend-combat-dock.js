(function(root){
'use strict';
const choices={
 swords:[['thrust','Quick Thrust','Shorter recovery, lighter hits.'],['sweep','Heavy Cut','Slower swings, stronger hits against an exposed or broken line.'],['shield-push','Shield Push','Front rank opens space; braced pikes can hold.']],
 spears:[['pike-reach','Long Jab','Extra reach; keep the enemy at the tip.'],['pike-brace','Brace','Plant the pikes against a frontal charge.'],['pike-reset','Parry & Reset','Give a short step after striking; steady against frontal melee.']],
 archers:[['archer-aim','Aimed Fire','Pick clear targets from range.'],['archer-volley','Volley','Draw together and release when lanes are clear.'],['archer-skirmish','Skirmish Fire','Shoot and give ground when rushed.']],
 cavalry:[['lance-charge','Lance Charge','Form wedge and build momentum on a clear approach.'],['ride-through','Ride Through','After contact, wheel out only if there is a clear lane.'],['mounted-guard','Mounted Guard','Trade some striking power for protection to the front.']]
};
const lists=q=>choices[q?.role]||[];
const style=(q,key)=>lists(q).find(x=>x[0]===key);
const offered=(s,q,id)=>{
 if(!q||q.team!==s.playerTeam||!(style(q,id)||q.role==='archers'&&id==='archer-hold')||s.mode!=='battle'||!q.units.some(u=>u.hp>0)||q.rout||q.travel||q.inBuilding||['CREW','CROSS'].includes(q.orders?.[0]?.type))return false;
 if(id==='shield-push')return !q.z&&!q.brokenFormation&&q.morale>=30&&!(q.nextShieldPush>s.time);
 if(id==='lance-charge'||id==='pike-brace')return !(q.actionUntil>s.time)&&(!q.z||id==='pike-brace');
 if(id==='archer-volley')return q.ammo>=2&&!q.bowVolley&&!(q.bowVolleyAgain>s.time);
 return q.role!=='archers'||id==='archer-hold'||q.ammo>0;
};
function command(s,q,id,api){
 if(!offered(s,q,id))return false;
 if(id==='shield-push')return api.shove(s,q);
 if(q.role==='archers')return api.archer(s,q,id);
 if(id==='lance-charge'&&!api.charge(s,q))return false;
 if(id==='pike-brace'&&!api.brace(s,q))return false;
 q.combatStyle=id;q.combatSetAt=s.time;
 api.say?.(s,q.name+' · '+style(q,id)[1]+'.');return true;
}
function forced(s,q){
 const k=q.combatStyle;
 return ({thrust:'thrust',sweep:'cut','pike-reach':'pike-jab','pike-reset':'pike-reset','mounted-guard':'lance',
  'lance-charge':s.time<q.chargeUntil?'lance':null,'pike-brace':q.formation==='pike'?'pike-brace':null})[k]||null;
}
function power(q,opponent,covered){
 if(q.combatStyle==='thrust')return .90;
 if(q.combatStyle==='sweep')return !covered||opponent.brokenFormation?1.2:.93;
 if(q.combatStyle==='mounted-guard')return .83;
 if(q.combatStyle==='pike-reach')return .94;
 return 1;
}
const guard=(q,covered)=>covered&&(q.role==='cavalry'&&q.combatStyle==='mounted-guard'||q.role==='spears'&&q.combatStyle==='pike-reset')?.83:1;
const duels=new WeakMap();
const named=u=>Boolean(root.FieldHeroes?.read(u)||u?.isKing&&u?.name);
const headline=u=>named(u)||u?.i===0;
function isolated(s,a,b){
 return !s.squads.some(q=>!q.inBuilding&&q.units.some(u=>u.hp>0&&!u.fall&&u.z===a.z&&u!==a&&u!==b&&
  (Math.hypot(u.x-a.x,u.y-a.y)<13||Math.hypot(u.x-b.x,u.y-b.y)<13)));
}
function note(s,q,u,opp,v,event){
 if(q.role==='cavalry'||opp.role==='cavalry'||u.z!==v.z||u.z!==0||!headline(u)&&!headline(v)||q.rout||opp.rout||!isolated(s,u,v))return;
 const player=q.team===s.playerTeam,ours=player?u:v,theirs=player?v:u;
 const id=(player?q.id:opp.id)+':'+ours.i+'|'+(player?opp.id:q.id)+':'+theirs.i;
 const onward=named(u)&&named(v),before=duels.get(s);
 if(!onward&&before?.named&&s.time-before.last<2.2)return;
 const record=before?.id===id?before:{id,named:onward,q:player?q:opp,u:ours,opp:player?opp:q,v:theirs,hits:0,started:s.time,ownMax:ours.hp,rivalMax:theirs.hp};
 const counter=record.lastGuard&&record.lastDefender===u&&record.lastAttacker===v&&s.time-record.last<1.4&&!event.guard;
 record.hits++;record.last=s.time;record.lastGuard=event.guard;record.lastAttacker=u;record.lastDefender=v;
 const reading=event.guard?'Strike caught on guard':counter?'Counter lands':'Clean hit';
 record.exchange=(u.name||q.name)+' · '+reading;
 if(ours.hp<=0||theirs.hp<=0){
  const winner=ours.hp<=0?theirs:ours;
  record.outcome=(winner.name||(ours.hp<=0?opp.name:q.name))+' wins · '+(counter?'Finishing counter':event.guard?'Strike breaks through guard':'Finishing hit');
 }
 duels.set(s,record);
}
function duel(s,visible){
 const d=duels.get(s);
 if(!d||s.time-d.last>(d.outcome?3:2.2)||d.q.rout||d.opp.rout||!visible(d.opp,d.v))return null;
 if(!d.outcome&&(!isolated(s,d.u,d.v)||Math.hypot(d.u.x-d.v.x,d.u.y-d.v.y)>22))return null;
 return d;
}
const api={lists,style,offered,command,forced,power,guard,note,duel};
root.RiverCombatDock=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
