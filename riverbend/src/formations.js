/* Formation geometry and modifiers shared by both teams. */
(function(root){
'use strict';
const library=Object.freeze({
 line:{name:'Line',summary:'Broad, shallow ranks. Strong frontage in open ground; wide ranks compress near gates.',files:7,wide:7,deep:7.3,pace:1,narrow:.81,turn:1,settle:.36},
 guard:{name:'Shield Wall',summary:'Linked shields protect the front once settled. Slower to advance or wheel; gaps and side hits expose soldiers.',roles:['swords','spears'],files:6,wide:5,deep:5.5,pace:.72,narrow:.87,turn:.63,settle:.74},
 column:{name:'Column',summary:'Three files move efficiently through gates and approach stairs in order. Only a few soldiers can fight abreast.',files:3,wide:7,deep:7.3,pace:1,narrow:1.13,turn:1.12,settle:.30,constrained:1},
 pike:{name:'Pike Block',summary:'Deep spear ranks. Extra frontal reach and strong resistance to cavalry impact when braced. Slow to turn.',roles:['spears'],files:5,wide:5.4,deep:6.2,pace:.77,narrow:.74,turn:.53,settle:.86},
 wedge:{name:'Wedge',summary:'Cavalry triangle. Order Charge after building speed on open ground. Loses the impact bonus in a gate or against braced spears.',roles:['cavalry'],pace:1.07,narrow:.68,turn:.73,settle:.60},
 square:{name:'Square',summary:'Spears face outward on four sides. A settled, stationary square resists cavalry from any direction. Slow to relocate.',roles:['spears'],pace:.58,narrow:.64,turn:.65,settle:1.03},
 loose:{name:'Loose Order',summary:'Wide spacing and quicker repositioning. Poor mutual support in melee. Compresses sharply at a gate.',files:8,wide:11,deep:11,pace:1.12,narrow:.71,turn:1.36,settle:.40},
 stagger:{name:'Staggered Ranks',summary:'Alternating bow ranks leave gaps to shoot through. More depth than Line, and slower to advance. Archers still hold fire if an ally blocks the shot.',roles:['archers'],files:4,wide:13,deep:15,pace:.94,narrow:.75,turn:.99,settle:.51},
 'echelon-left':{name:'Echelon Left',summary:'Left wing leads along a diagonal. Makes first contact on one wing, but gives up a straight defensive frontage.',roles:['swords','spears'],files:6,wide:10.5,deep:13,pace:.91,narrow:.76,turn:1.10,settle:.6},
 'echelon-right':{name:'Echelon Right',summary:'Right wing leads along a diagonal. Makes first contact on one wing, but gives up a straight defensive frontage.',roles:['swords','spears'],files:6,wide:10.5,deep:13,pace:.91,narrow:.76,turn:1.10,settle:.6},
 testudo:{name:'Testudo',summary:'Shields cover the group from arrows once formed. Very slow, with weaker melee and no shield cover while climbing.',roles:['swords','spears'],files:4,wide:5,deep:5.6,pace:.56,narrow:.84,turn:.62,settle:.88}
});
const get=id=>library[id]||library.line;
const eligible=(q,id)=>Object.hasOwn(library,id)&&(!library[id].roles||library[id].roles.includes(q?.role));
const set=(s,q,id)=>{
 if(!eligible(q,id))return false;
 if(q.formation!==id){q.formation=id;q.reformUntil=s.mode==='deploy'?0:s.time+get(id).settle;q.chargeRun=0;}
 return true;
};
const settled=(s,q)=>!q.travel&&!q.rout&&!q.stairActive&&!(q.stairWidth>.025)&&s.time>=(q.stairUntil||0)&&s.time>=(q.reformUntil||0)&&q.lastCohesion!==false;
const tightReady=(s,q)=>settled(s,q)&&!q.moving;
const brace=(s,q,front)=>q.role==='spears'&&tightReady(s,q)&&(q.formation==='square'||front&&(q.formation==='pike'||q.braceUntil>s.time));
function local(q,i,n){
 const f=get(q.formation),span=(Math.max(0,n-1));
 if(q.formation==='wedge'){
  // Rows 1, 2, 3, 4… from the tip, symmetrical about the squad axis.
  let row=0,j=i;while(j>row){j-=row+1;row++;}
  return {forward:14-row*8,side:(j-row/2)*8};
 }
 if(q.formation==='square'){
  const side=Math.max(9,Math.ceil(n/4)*3.25);
  const k=4*i/(span+1),edge=Math.floor(k)%4, pos=(k%1)*2-1;
  return [{forward:side,side:side*pos,face:0},{forward:-side*pos,side,face:Math.PI/2},
          {forward:-side,side:-side*pos,face:Math.PI},{forward:side*pos,side:-side,face:-Math.PI/2}][edge];
 }
 if(['stagger','echelon-left','echelon-right'].includes(q.formation)){
  const row=Math.floor(i/f.files),ranks=Math.ceil(n/f.files),members=Math.min(f.files,n-row*f.files);
  const side=(i%f.files-(members-1)/2)*f.wide;
  const ahead=((ranks-1)/2-row)*f.deep;
  if(q.formation==='stagger')return {forward:ahead,side:side+(ranks>1?f.wide*(row%2?.25:-.25):0),front:row===0};
  return {forward:ahead+side*.46*(q.formation==='echelon-left'?-1:1),side,front:row===0};
 }
 return {forward:(Math.floor(i/f.files)-1)*f.deep,side:(i%f.files-(f.files-1)/2)*f.wide};
}
function files(q){return get(q.formation).files??(q.formation==='wedge'?5:4);}
function footprint(q,n){const a=Array.from({length:Math.max(1,n)},(_,i)=>local(q,i,n));
 const span=k=>Math.max(...a.map(p=>p[k]))-Math.min(...a.map(p=>p[k]))+7;
 return {width:span('side'),depth:span('forward')};
}
function shield(s,q,covered,bow,factor){
 if(!settled(s,q))return 1;
 if(q.formation==='testudo'&&bow)return .48;
 if(covered&&q.formation==='guard')return factor;
 return 1;
}
const api={library,get,eligible,set,settled,brace,local,files,footprint,shield};
root.StoneForm=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
