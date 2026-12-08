/* Every tuning number the rules use. Distances are in field units (the field is 1100x660),
 * times in seconds, angles in radians. Map positions and gate strength live in map-data.js. */
(function(global){
'use strict';
const config={
 time:{
  defaultSpeed:.75, speeds:[1,.5,.25,2,.75] // Tab cycles these
 },
 orders:{
  queueLimit:50,             // orders waiting behind the current one
  waitSeconds:5,             // the Wait button
  arrive:3,                  // a march is complete this close to its point
  engage:60,                 // attack-move turns on an enemy this close
  guardStay:80,              // a guard stays this close to what it protects
  guardChase:120,            // and fights nothing further from it than this
  holdNotice:60,             // a holding squad turns to a threat this close
  holdSlack:Math.PI/12,      // if it is within 15 degrees of the front arc
  retreatCover:3,            // no side or rear bonus against a squad this long after it retreats
  retreatDepth:30            // how far inside the staging edge a retreat ends
 },
 move:{
  speed:{swords:56,spears:56,archers:51,cavalry:76},
  guard:.72,rout:1.1,        // speed multipliers
  soldier:105,closing:39     // a soldier taking their place; closing on a foe
 },
 climb:{                     // seconds between soldiers starting, and seconds each takes; and the head start
  ladder:{gap:.45,climb:1.65,base:2},
  tower:{gap:.115,climb:1.03,base:1.35},
  stair:{gap:.13,climb:1.03,base:1.3},
  fallDamage:4               // a soldier on the rungs when the ladders go
 },
 facing:{
  wheelRate:Math.PI/1.5,     // a squad turns right round in a second and a half
  soldierTurn:Math.PI/.8,    // one soldier, in 0.8 s
  arc:Math.PI/3,             // half the 120 degree front a soldier can strike and shield
  disorder:2,                // after a blow from the side or rear
  pinned:1,                  // a squad cannot wheel this long after a blow on its front
  flankedShare:.15,flankedMin:2
 },
 spacing:{apart:4.2,passes:3},
 melee:{
  reach:11,notice:44,        // strike distance; how far a soldier will step out to a foe
  stop:7.8,hold:6,           // closing stops here
  cooldown:[.68,.6],         // [least, plus up to]
  damage:[2.5,4],
  sideBonus:1.5,             // damage from outside the victim squad's front
  guard:.71,charge:1.5
 },
 ranged:{
  range:190,wallRange:232,ordered:10,   // extra reach when told whom to shoot
  cooldown:[2.3,1.5],volley:[1.15,.42],volleyDelay:.38,
  damage:[1.65,2.15],guard:.55,uphill:.7,
  standOff:155,wallStandOff:155,
  ammo:96
 },
 health:{soldier:18,officer:25},
 morale:{
  start:100,breaks:12,
  officerLost:22,soldierLost:3.6,commanderFallen:23
 },
 ability:{
  volley:{lasts:4,again:12,minAmmo:8},
  charge:{lasts:5,again:12},
  brace:{lasts:7,again:11}
 },
 objectives:{gateDamage:.87,meleeStandOff:23},
 ai:{thinks:1.7,engage:180,notice:160},
 report:{
  log:30,                    // dispatches kept
  contact:{melee:1.6,shooting:4},    // since the last blow or shot, still "fighting"
  looseDistance:3,looseShare:.25,reformLinger:1
 },
 craft:{
  ram:{cost:3,maxHp:190,speed:24,setup:1.1},
  ladder:{cost:2,maxHp:70,speed:34,setup:2.4},
  tower:{cost:4,maxHp:245,speed:17,setup:3.5},
  near:34,minCrew:3,crewBreaks:24,
  ladderPressure:1,ladderHolds:4,
  fire:{tower:4.5,ram:3.5},
  ramEvery:2.35,ramDamage:17,ramCrewBonus:12,
  budget:8
 }
};
global.StoneConfig=config;
if(typeof module!=='undefined')module.exports=config;
})(typeof window==='undefined'?globalThis:window);
