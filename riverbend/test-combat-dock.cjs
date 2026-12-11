const fs=require('node:fs'),assert=require('node:assert/strict'),root={};
for(const [,s] of fs.readFileSync('dist/Break-the-Line-Hold-Riverbend.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)){
 new Function('window','module','require',s)(root,undefined,undefined);if(root.StoneOrders)break;
}
const O=root.StoneOrders,D=root.RiverCombatDock,B=root.StoneBattle;
const init=(scenario='assault',mode='direct')=>{const a=O.create({scenario});for(const [action,details] of [['enable',{}],['mode',{mode}]])O.issue(a,{type:'foundation',action,...details});O.issue(a,{type:'start'});return a;};
const main=init(),s=main.state;
const pick=(id)=>s.squads.find(q=>q.id===id);
const act=(id,style)=>O.issue(main,{type:'combatStyle',squad:id,style});
for(const q of [pick('ward'),pick('pike'),pick('bow'),pick('reserve')])assert.equal(D.lists(q).length,3,q.role);
assert(!act('bow','thrust'));assert(!act('chief','sweep'));
assert(act('ward','thrust'));assert.equal(pick('ward').combatStyle,'thrust');
assert(act('ward','sweep'));assert(D.power(pick('ward'),pick('chief'),false)>D.power(pick('ward'),pick('chief'),true));
assert(act('pike','pike-reach'));assert.equal(D.forced(s,pick('pike')),'pike-jab');
assert(act('pike','pike-brace'));assert.equal(pick('pike').formation,'pike');
assert(act('pike','pike-reset'));assert(D.guard(pick('pike'),true)<D.guard(pick('pike'),false));
assert(act('reserve','lance-charge'));assert.equal(pick('reserve').formation,'wedge');assert(pick('reserve').chargeUntil>s.time);
assert(act('reserve','ride-through'));assert.equal(pick('reserve').combatStyle,'ride-through');
assert(act('reserve','mounted-guard'));assert(D.guard(pick('reserve'),true)<1);
assert(act('bow','archer-aim'));assert.equal(pick('bow').archerStyle,'aim');
assert(act('bow','archer-skirmish'));assert.equal(pick('bow').archerStyle,'skirmish');
assert(act('bow','archer-volley'));assert(pick('bow').bowVolley);
assert.equal(O.hash(s),O.hash(O.replay(O.record(main)).state));
const deferred=init('defense','command'),ds=deferred.state,q=ds.squads.find(x=>x.id==='chief');
assert(O.issue(deferred,{type:'combatStyle',squad:q.id,style:'sweep'}));assert.equal(q.combatStyle,undefined);
for(let i=0;i<140;i++)O.step(deferred);
assert.equal(q.combatStyle,'sweep','captain relays the combat choice on the same delay');
const duel=init(),state=duel.state,aa=state.squads.find(x=>x.id==='ward'),bb=state.squads.find(x=>x.id==='chief');
state.nextAI=Infinity;
for(const other of state.squads)for(const u of other.units)if(![aa,bb].includes(other)||u.i>0)u.hp=0;
for(const [g,x,face] of [[aa,207,0],[bb,218,Math.PI]]){
 const u=g.units[0];Object.assign(g,{x,y:422,z:0,node:'field',face,wanted:face,travel:null,path:[],orders:[],formation:'line'});
 Object.assign(u,{x,y:422,z:0,cd:0,angle:face,vx:0,vy:0});B.hold(state,g,face);
}
const hp=bb.units[0].hp;
for(let i=0;i<30&&!D.duel(state,()=>true);i++)O.step(duel);
const d=D.duel(state,()=>true);
assert(d&&d.q===aa&&d.opp===bb&&d.hits>0);
assert(!D.duel(state,()=>false),'an unseen rival never appears on Duel Watch');
const third=aa.units[1];Object.assign(third,{hp:18,x:aa.units[0].x+3,y:aa.units[0].y,z:0});
assert(!D.duel(state,()=>true),'an arriving third fighter ends the isolated watch');
assert(bb.units[0].hp<hp||aa.units[0].hp<d.ownMax,'watching records the actual hit');
console.log('PASS 12 visible combat actions, role validation, native order changes, Captain relay, and visibility-safe live duel detection');
