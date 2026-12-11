'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),root={};
for(const [,src] of fs.readFileSync('dist/Break-the-Line-Hold-Riverbend.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)){
 new Function('window','module','require',src)(root,undefined,undefined);
 if(root.StoneOrders)break;
}
const O=root.StoneOrders,B=root.StoneBattle,C=root.RiverCrossings;
const setup=(prep,scenario='defense')=>{
 const g=O.create({scenario});
 assert(O.issue(g,{type:'foundation',action:'enable',campaignPrep:prep}));
 return g;
};
const arrows=g=>g.state.squads.find(q=>q.id==='redbow').ammo;
const bolts=g=>C.ballistaStatus(g.state,'red').ammo;
const base=setup(undefined),stores=setup('stores'),rally=setup('rally'),assault=setup('stores','assault');
assert.equal(base.state.defenseDeadline,70);
assert.equal(assault.state.campaignPreparation,undefined,'standalone/assault cannot use hold-only prep');
assert.equal(arrows(stores),arrows(base)+24);
assert.equal(bolts(stores),bolts(base)+2);
const other=stores.state.crossings.posts.find(p=>p.team==='red'&&p.id!==C.ballistaStatus(stores.state,'red').id);
if(other){
 assert(C.setPost(stores.state,'red',other.id));
 assert.equal(bolts(stores),other.ammo+2,'changing posts preserves, but does not stack, prepared bolts');
 assert(C.setPost(stores.state,'red',other.id));assert.equal(bolts(stores),other.ammo+2);
}
assert.equal(stores.state.defenseDeadline,70);assert.equal(rally.state.defenseDeadline,62);
assert.equal(arrows(rally),arrows(base));assert.equal(bolts(rally),bolts(base));
assert.equal(B.defenseView(rally.state).clock,62);
for(const g of [base,rally]){
 assert(O.issue(g,{type:'start'}));g.state.time=61.99;O.step(g);
}
assert.equal(rally.state.outcome,'relief arrives');assert.equal(rally.state.mode,'ended');
assert.equal(base.state.mode,'battle');
console.log('PASS real campaign supplies, post changes, relief timing, native victory, unchanged default siege');
{
 const bench=O.create({scenario:'defense'});
 assert(O.issue(bench,{type:'foundation',action:'enable',campaignPrep:'stores',campaignTravel:{arrival:'late',rear:['bows:4','bows:5'],scouted:false}}));
 assert.equal(bench.state.defenseDeadline,78);assert.equal(bench.state.squads.find(q=>q.id==='redbow').n,base.state.squads.find(q=>q.id==='redbow').n-2);
 const scout=O.create({scenario:'defense'});
 assert(O.issue(scout,{type:'foundation',action:'enable',campaignTravel:{arrival:'early',rear:[],scouted:true}}));
 assert.equal(Math.abs(scout.state.squads.find(q=>q.id==='scout').x-base.state.squads.find(q=>q.id==='scout').x),15);
 console.log('PASS arrival timing and real siege deployment modifiers');
}
