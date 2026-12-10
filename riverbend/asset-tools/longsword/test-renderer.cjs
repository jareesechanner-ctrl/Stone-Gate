/* Headless contract checks, not a browser playtest. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const dir=path.join(__dirname,'../../src');
let dir8=0,pose={state:'ready',progress:0,aim:0,guard:'carry'},move;
const window={
 RiverPresentation:{direction:()=>dir8},
 RiverAngleArt:{readPose:()=>({...pose})},
 StoneForm:{settled:()=>true},
 FightingMoves:{last:()=>move,aimPose:()=>null}
};
class Image{constructor(){this.complete=true;this.naturalWidth=1;}addEventListener(){}}
const env=vm.createContext({Image,window,Math});
for(const file of ['short-kings-atlas.js','longsword-atlas.js','render-rig-motion.js']){
 vm.runInContext(fs.readFileSync(path.join(dir,file),'utf8'),env,{filename:file});
}
const M=window.RigMotion,L=window.ShortKingsLongswordAtlas;
assert.equal(L.urls.length,2);
assert.ok(L.maxMountError<.002);
const roles=['swords','spears','archers','cavalry'];
const v={heading:0};
const base={x:0,y:0,hp:1,i:3,cd:1};
function run(unit,q,t=1,speed=0){ return M.frameFor(q,unit,t,speed,0,v,{time:t}); }
let s={role:'swords',team:'red',formation:'guard',face:0,units:[]};
for(const role of roles){
 const soldier={...base};
 const q={...s,role,units:[soldier]};
 assert.equal(run(soldier,q).long,false);
}
for(let i=0;i<8;i++){
 dir8=i;
 for(const team of ['red','blue']){
  const u={...base,longSword:true},q={...s,team,units:[u]};
  assert.equal(run(u,q).index,L.frames.guard[0][i][team==='blue'?1:0]);
  assert.equal(run(u,q,1.1,9).key,'walk');
  pose.state='strike';
  move={id:'long-thrust',at:1.21}; assert.equal(run(u,q,1.21).key,'thrust');
  move={id:'long-cut',at:1.7}; assert.equal(run(u,q,1.7).key,'cut');
  pose.state='block'; move={id:'long-parry',at:1.8};assert.equal(run(u,q,1.8).key,'parry');
  pose.state='down'; assert.equal(run(u,q,1.91).key,'idle');
  pose.state='ready'; move=null;
  assert.equal(M.shieldFront(q).includes(u),false);
 }
}
console.log('Longsword renderer: both factions, 8 directions, clips, normal squads, shield front, and fallen pose passed');
