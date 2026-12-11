'use strict';
const assert=require('node:assert/strict'),J=require('./travel.js'),C=require('./camp/company.js'),S=require('./summons.js');
const k='ch1:riverbend', offer=(s,summons)=>J.offer(s,k,'riverbend','Riverbend','/campaign/',{wagons:1,summons});
const seed=()=>offer({...C.fresh(1),coin:35},{remnant:true,growing:false});
let s=seed();const q=s=>J.get(s,k);
assert.equal(q(s).due,5);
assert.equal(J.load(s,q(s)).canSplit,false);
assert.equal(J.depart(s,k,'split'),s);
let growing=offer(C.ridgeHires({...C.fresh(1),coin:40}),{growing:true});
assert(J.load(growing,q(growing)).canSplit);
growing=J.depart(growing,k,'split');assert.equal(q(growing).vanguardUnits.length,Math.floor(growing.roster.length/2));
function toArrival(s,pace,delay=false){
 s=J.depart(s,k,pace);
 for(let step=0;q(s).phase==='road';step++){
  assert(step<12);s=J.end(s,k);
  const card=q(s).encounter;
  const ids={cart:delay?'help':'pass',axle:delay?'salvage':'check',ford:delay?'ridge':'ferry',remnant:'pass',quiet:'pass'};
  const n=J.choose(s,k,ids[card]);assert.notEqual(s,n);s=n;
 }
 return s;
}
let light=toArrival(seed(),'light');assert(q(light).outerIntel);
const packet1=J.packet(q(J.close(light,k)),light);
assert.equal(packet1.siegeColumn.delaySeconds,18);
assert(packet1.siegeColumn.rook);
assert.equal(packet1.siegeColumn.vanguard+packet1.siegeColumn.main,light.roster.length);
light=J.end(light,k);
assert.equal(J.packet(q(J.close(light,k)),light).siegeColumn.delaySeconds,0);
const full=toArrival(seed(),'full');assert(!q(full).outerIntel);assert.equal(J.scout(full,k),full);
assert.equal(J.packet(q(J.close(full,k)),full).siegeColumn.delaySeconds,0);
const late=toArrival(seed(),'full',true);assert.equal(q(late).result,'late');assert(!q(late).outerIntel);
assert.equal(late.energy,3);
assert(!S.dispatch({...s,roster:s.roster.filter(a=>a.name!=='Nessa'&&a.name!=='Rook')}).lines.some(([who])=>who==='Nessa'||who==='Rook'));
assert.match(S.iron,/could not/i);
console.log('PASS summons date, split gate, presence fallbacks, real roles, detours, honest intel, and column countdown');
