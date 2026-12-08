/* Offensive profiles apply only while following a direct Attack order.
 * Distances are arena units; other numbers multiply the common combat rules. */
(function(global){
'use strict';
const entry=(id,name,description,stats)=>Object.freeze({
 id,name,description,damage:1,cooldown:1,pace:1,formation:null,shock:1,protection:1,...stats
});
const catalogue=Object.freeze({
 archers:Object.freeze([
  entry('long-shot','Long Shot','Stay at long range. Shoot more slowly and deal less damage per arrow.',{stand:183,reach:215,damage:.82,cooldown:1.24}),
  entry('close-volley','Close Volley','Close in for heavier, faster shots. The squad has less room to disengage.',{stand:94,reach:124,damage:1.14,cooldown:.87,pace:.90}),
  entry('skirmish','Skirmish','Shoot and back away when approached. Less damage per arrow.',{stand:126,reach:166,retreat:75,damage:.89,cooldown:1.06,pace:1.09})
 ]),
 swords:Object.freeze([
  entry('press','Press','Maintain steady close pressure without changing formation.',{stand:17,reach:11,damage:1.05,shock:1.13}),
  entry('shield-push','Shield Push','Advance behind shields. Safer against frontal damage, but slower to move and strike.',{stand:16,reach:11,formation:'guard',pace:.92,damage:.88,cooldown:1.13,protection:.88}),
  entry('break-ranks','Break Ranks','Hit harder and build pressure faster, but leave more openings for return blows.',{stand:14,reach:10,damage:1.18,pace:1.05,cooldown:1.11,shock:1.25,protection:1.16})
 ]),
 spears:Object.freeze([
  entry('pike-thrust','Pike Thrust','Attack from farther out in a deep spear block. Thrusts take longer to line up.',{stand:20,reach:15,formation:'pike',damage:.98,cooldown:1.17}),
  entry('shield-advance','Shield Advance','Move behind linked shields. Trade reach and damage for protection.',{stand:17,reach:11,formation:'guard',pace:.92,damage:.87,protection:.89}),
  entry('brace','Brace','Hold facing the target and punish a cavalry charge. No pursuit and weaker ordinary strikes.',{stand:22,reach:14,formation:'pike',hold:true,damage:.90,cooldown:1.09,shock:1.07})
 ]),
 cavalry:Object.freeze([
  entry('line-charge','Line Charge','Gather speed in a broad line. A clean run-up hits hard across the front.',{stand:15,reach:12,formation:'line',damage:1.09,charge:true,shock:1.13}),
  entry('wedge-charge','Wedge Charge','Build speed in a narrow wedge for a stronger opening hit. Slower strikes once bogged down.',{stand:14,reach:11,formation:'wedge',charge:true,cooldown:1.15,shock:1.2}),
  entry('harass','Harass','Ride in for quick light strikes, then peel away from close contact instead of charging.',{stand:19,reach:12,retreat:38,damage:.77,cooldown:.89,pace:1.10})
 ])
});
const empty=Object.freeze([]);
const forRole=role=>Object.hasOwn(catalogue,role)?catalogue[role]:empty;
function get(subject,id){
 const role=typeof subject==='string'?subject:subject?.role;
 return forRole(role).find(profile=>profile.id===(id??subject?.attackProfile))??null;
}
function select(q,id){
 if(!q||!get(q,id))return false;
 q.attackProfile=id;
 return true;
}
function active(q,order){
 return order?.type==='ATTACK'?get(q):null;
}
const AttackModes={forRole,get,select,active};
global.StoneAttackModes=AttackModes;
if(typeof module!=='undefined')module.exports=AttackModes;
})(typeof window==='undefined'?globalThis:window);
