const assert=require('node:assert/strict'),fs=require('node:fs');
const window={},doc={currentScript:{src:'http://fixture.test/short-kings-duel-atlas.js'}};
class Image{constructor(){this.naturalWidth=1600;}}
for(const n of ['short-kings-duel-atlas.js','short-kings-duel.js'])new Function('window','document','Image',fs.readFileSync('src/'+n,'utf8'))(window,doc,Image);
const A=window.ShortKingsDuelAtlas, D=window.ShortKingsDuel;
assert.equal(Object.keys(A.tables).length,24);
let drawn=[],sparks=0;
const c=new Proxy({}, {get:(_,k)=>k==='drawImage'?(...args)=>{assert(args.slice(1).every(Number.isFinite));drawn.push(args);}:k==='stroke'?()=>sparks++:()=>{}});
const arena={c,w:544,h:246};
for(const [id,[first,final]] of Object.entries(A.tables)){
 const [bits,scorer,style]=id.split(':');
 const ours={id:'l',name:'Left',team:'blue',longSword:bits[0]==='1'};
 const rival={id:'r',name:'Right',team:'red',longSword:bits[1]==='1'};
 const sample={ours,rival,winner:scorer==='0'?'l':'r',beats:[{style,scorer:scorer==='0'?'l':'r',score:scorer==='0'?[1,0]:[0,1]}]};
 assert(first.gap>0&&final.gap>0&&final.type==='torso');
 for(const [t,impact] of [[.52+.58,style!=='probe'],[.52+1.23,true]]){
  drawn=[];sparks=0;const d=D.render(arena,sample,t);
  assert(d.shown);
  assert.equal(drawn.length,2);assert.equal(sparks,Number(impact));
  assert.deepEqual(d.score,t>1.6?sample.beats[0].score:[0,0]);
 }
}
const p=D.practice(),end=D.render(arena,p,12);
assert.equal(end.line,'Edwin wins · 3–2.');
assert.equal(D.render(arena,p,.52+4*2.12+1.28).line,'Edwin lands the counter. Mara yields.');
assert.match(D.render(arena,p,.52+2.12+.65).line,/swings short/);
console.log('PASS all 24 staged matchups; misses do not flash or score, counters and clean touches score once, practice ends 3–2.');
