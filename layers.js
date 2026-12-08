/* Pure slot geometry for the local battlefield. Calling preview never writes battle state. */
(function(global){
'use strict';
const M=global.StoneMap||(typeof require==='function'?require('./map-data.js'):null);
const F=global.StoneForm||(typeof require==='function'?require('./formations.js'):null);
const SLOT_NAMES=Object.freeze(['front-left','front-right','support','reserve']);

const fail=(reason,positions=[])=>({ok:false,reason,positions});
const roleOrder=q=>q.orders?.[0]?.type||q.order?.type;
const count=q=>Array.isArray(q.units)?q.units.filter(u=>u.hp>0).length:q.n??0;
const buffer=8, gap=16;

function extents(q){
 const n=count(q);
 // Origin can be offset: column's last rank, for example, is much farther aft.
 if(F?.local){
  const local=Array.from({length:n},(_,i)=>F.local(q,i,n));
  return {
   forward:Math.max(0,...local.map(p=>p.forward))+buffer,
   back:Math.max(0,...local.map(p=>-p.forward))+buffer,
   side:Math.max(0,...local.map(p=>Math.abs(p.side)))+buffer
  };
 }
 const f=Math.min(7,n);
 return {forward:Math.max(0,Math.ceil(n/f)-2)*7.3+buffer,back:7.3+buffer,side:(f-1)*3.5+buffer};
}
const orient=(p,d,l)=>({x:p.x+Math.cos(p.face)*d-Math.sin(p.face)*l,y:p.y+Math.sin(p.face)*d+Math.cos(p.face)*l});
const inside=(p,b)=>p.x>=b.x[0]&&p.x<=b.x[1]&&p.y>=b.y[0]&&p.y<=b.y[1];
const courtBounds={x:[M.castleX(510),M.castleX(795)],y:[161,539]};
const fieldBounds={x:M.fieldMove.x,y:M.fieldMove.y};
const deployBounds={x:M.deploy.x,y:M.deploy.y};
function courtKey(p){
 return ['courtN','courtS','yard'].reduce((best,k)=>
  Math.hypot(p.x-M.nodes[k][0],p.y-M.nodes[k][1])<Math.hypot(p.x-M.nodes[best][0],p.y-M.nodes[best][1])?k:best,'yard');
}
function preview(s,slots,anchor,{team='blue'}={}){
 if(!s||!Array.isArray(s.squads)||s.mode==='ended')return fail('There is no active battlefield.');
 if(!anchor||![anchor.x,anchor.y,anchor.face].every(Number.isFinite))return fail('Choose a position and facing for the formation.');
 if(!slots||typeof slots!=='object'||Array.isArray(slots))return fail('Choose the squads for this formation.');
 if(Object.keys(slots).some(k=>!SLOT_NAMES.includes(k)&&slots[k]))return fail('Unrecognized formation slot.');
 if(!slots['front-left']&&!slots['front-right'])return fail('Assign at least one squad to the front line.');
 const names=SLOT_NAMES.filter(k=>slots[k]);
 const ids=names.map(k=>slots[k]);
 if(new Set(ids).size!==ids.length)return fail('Use each squad in only one slot.');
 const chosen={};
 for(const slot of names){
  const q=s.squads.find(q=>q.id===slots[slot]);
  if(!q||q.team!==team)return fail('Use squads from the same army.');
  if(!count(q)||q.rout||q.routed||q.morale<=12)return fail((q.name||q.id)+' cannot hold formation.');
  const order=roleOrder(q);
  if(q.z!==0||q.travel||q.crossing||['CREW','crew','CLIMB','CROSS','climb','cross'].includes(order)||s.craft?.some(c=>c.crew===q.id))return fail((q.name||q.id)+' is on a wall, crossing, or crewing.');
  chosen[slot]={q,...extents(q)};
 }
 const stage=s.mode==='deploy';
 const bounds=stage?(inside(anchor,deployBounds)?deployBounds:null):inside(anchor,fieldBounds)?fieldBounds:inside(anchor,courtBounds)?courtBounds:null;
 if(!bounds)return fail('Place the formation on wide ground, away from a gate, bridge, or wall.');
 const fronts=[chosen['front-left'],chosen['front-right']].filter(Boolean);
 const two=fronts.length===2;
 const spread=two?Math.max(...fronts.map(f=>f.side))+gap/2:0;
 let rowBack=Math.max(...fronts.map(f=>f.back));
 const positions=[];
 for(const slot of names){
  const {q,side,forward,back}=chosen[slot];
  const isFront=slot.startsWith('front');
  const l=isFront&&two?(slot==='front-left'?-spread:spread):0;
  const d=isFront?0:-(rowBack+gap+forward);
  if(!isFront)rowBack=-d+back;
  const p=orient(anchor,d,l);
  positions.push({id:q.id,slot,...p,face:anchor.face,key:bounds===courtBounds?courtKey(p):'field'});
 }
 for(const p of positions){
  const {side,forward,back}=chosen[p.slot];
  const hull=[orient(p,forward,side),orient(p,-back,side),orient(p,-back,-side),orient(p,forward,-side)];
  if(hull.some(c=>!inside(c,bounds)))return fail('Not enough room for every squad and rank. Move the anchor farther into open ground.',positions);
 }
 return {ok:true,reason:'',positions,area:bounds===courtBounds?'courtyard':stage?'staging':'field'};
}
const api={preview,SLOT_NAMES};
global.StoneLayers=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
