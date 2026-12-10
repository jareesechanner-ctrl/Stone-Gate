/* The far view: each squad as a ranked block under a standard. Drawing only.
 * Every mark sits on a real soldier, so a stretched, split or surrounded squad looks that way. */
(function(global){
'use strict';
const TEAM={
 blue:{fill:'#2f73c9',edge:'#0e2440',light:'#cfe8ff'},
 red:{fill:'#c4473a',edge:'#43140f',light:'#ffd9c8'}
};
const ROUT={fill:'#8b8d84',edge:'#33352f',light:'#e0e2da'};
const WAVERING=42;   // morale below this pales the block

/** Where a squad's living soldiers are and which way they face, or null if none live. */
function shape(squad){
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,sin=0,cos=0;
 for(const u of squad.units){
  if(u.hp<=0)continue;
  minX=Math.min(minX,u.x);maxX=Math.max(maxX,u.x);minY=Math.min(minY,u.y);maxY=Math.max(maxY,u.y);
  sin+=Math.sin(u.angle||0);cos+=Math.cos(u.angle||0);
 }
 return minX===Infinity?null:{minX,maxX,minY,maxY,x:(minX+maxX)/2,y:(minY+maxY)/2,facing:Math.atan2(sin,cos)};
}
function mark(ctx,u,role,grow,angle){
 // A disordered soldier is drawn as they stand, so a flanked block looks ragged.
 ctx.save();ctx.translate(u.x,u.y);ctx.rotate(angle);ctx.beginPath();
 if(role==='archers'){ctx.arc(-.8,0,2.35+grow,0,Math.PI*2);ctx.moveTo(3+grow,-3);ctx.quadraticCurveTo(7+grow,0,3+grow,3);ctx.lineTo(2+grow,2);ctx.quadraticCurveTo(5+grow,0,2+grow,-2);ctx.closePath();}
 else if(role==='cavalry'){const l=6+grow,w=3+grow;ctx.moveTo(l,0);ctx.lineTo(0,w);ctx.lineTo(-l,0);ctx.lineTo(0,-w);ctx.closePath();}
 else if(role==='swords'){const r=3.8+grow;ctx.moveTo(-r,-r);ctx.lineTo(r*.48,-r);ctx.lineTo(r,0);ctx.lineTo(r*.48,r);ctx.lineTo(-r,r);ctx.closePath();}
 else ctx.rect(-2.6-grow,-2.6-grow,5.2+grow*2,5.2+grow*2);
 ctx.fill();ctx.restore();
}
// Tiny directional soldiers stay legible on the phone overview. The pointed
// nose follows the soldier, not the squad compass.
function pip(ctx,u,role){
 const l=role==='cavalry'?4.3:3.45,w=role==='cavalry'?2.15:1.8;
 ctx.save();ctx.translate(u.x,u.y);ctx.rotate(u.angle||0);
 ctx.beginPath();ctx.moveTo(l,0);ctx.lineTo(0,w);ctx.lineTo(-l*.70,w*.83);ctx.lineTo(-l*.70,-w*.83);ctx.lineTo(0,-w);ctx.closePath();
 ctx.fill();ctx.lineWidth=.65;ctx.stroke();ctx.restore();
}
/** Moves each standard sideways until it clears the ones already placed. */
function spread(spots,width,height){
 const placed=[];
 for(const spot of spots){
  let x=spot.x;
  for(let i=1;i<=6&&placed.some(p=>Math.abs(p.x-x)<width&&Math.abs(p.y-spot.y)<height);i++)
   x=spot.x+(i%2?1:-1)*Math.ceil(i/2)*width;
  placed.push({...spot,x});
 }
 return placed;
}
/** The squad as one block: solid for swords, bristling for spears, stippled for bows, pointed for horse. */
function block(ctx,squad,time=0,{individual=false}={}){
 const s=shape(squad);if(!s)return;
 if(squad.face!==undefined)s.facing=squad.face;
 const broken=u=>time<u.disorder,set=u=>broken(u)?u.angle:s.facing;
 const c=squad.rout?ROUT:TEAM[squad.team],living=squad.units.filter(u=>u.hp>0&&!u.fall);
 if(!living.length)return;
 ctx.save();
 if(individual&&!squad.rout){
  ctx.strokeStyle=c.edge;
  for(const u of living){ctx.fillStyle=u.i===0?'#facc15':broken(u)?c.light:c.fill;pip(ctx,u,squad.role);}
  ctx.restore();return;
 }
 if(squad.role==='spears'){
  ctx.strokeStyle=c.light;ctx.lineWidth=.9;ctx.beginPath();
  for(const u of living){ctx.moveTo(u.x,u.y);ctx.lineTo(u.x+Math.cos(s.facing)*11,u.y+Math.sin(s.facing)*11);}
  ctx.stroke();
 }
 ctx.fillStyle=c.edge;for(const u of living)mark(ctx,u,squad.role,1.3,set(u));
 ctx.globalAlpha=!squad.rout&&squad.morale<WAVERING?.62:1;
 for(const u of living){ctx.fillStyle=broken(u)?c.light:c.fill;mark(ctx,u,squad.role,0,set(u));}
 ctx.globalAlpha=1;
 const officer=living.find(u=>u.i===0);
 if(officer){ctx.fillStyle='#facc15';ctx.fillRect(officer.x-2.2,officer.y-2.2,4.4,4.4);}
 // Chevron on the side the squad faces
 const reach=Math.abs(Math.cos(s.facing))*(s.maxX-s.minX)/2+Math.abs(Math.sin(s.facing))*(s.maxY-s.minY)/2+9;
 ctx.translate(s.x+Math.cos(s.facing)*reach,s.y+Math.sin(s.facing)*reach);ctx.rotate(s.facing);
 ctx.beginPath();ctx.moveTo(-2,-6);ctx.lineTo(4,0);ctx.lineTo(-2,6);
 ctx.lineJoin='round';ctx.strokeStyle=c.edge;ctx.lineWidth=4;ctx.stroke();ctx.strokeStyle=c.light;ctx.lineWidth=2;ctx.stroke();
 ctx.restore();
}
function glyph(ctx,role){
 ctx.beginPath();
 if(role==='swords'){ctx.moveTo(-4,4);ctx.lineTo(5,-5);ctx.moveTo(-4,0);ctx.lineTo(0,4);}
 else if(role==='spears'){ctx.moveTo(0,6);ctx.lineTo(0,-3);ctx.moveTo(-2.6,-2);ctx.lineTo(0,-6);ctx.lineTo(2.6,-2);ctx.closePath();}
 else if(role==='archers'){ctx.arc(-2,0,6,-1.25,1.25);ctx.closePath();ctx.moveTo(-4,0);ctx.lineTo(5,0);}
 else{ctx.arc(0,-1,4.6,Math.PI*.75,Math.PI*2.25);}
 ctx.stroke();
}
/** A standard with its foot at (0, 0): role emblem, key number for your squads, and morale. */
function standard(ctx,squad,{selected=false,number=0,general=false}={}){
 const c=squad.rout?ROUT:TEAM[squad.team],w=number?32:22,left=-w/2;
 ctx.save();
 ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-32);ctx.strokeStyle='#221c14';ctx.lineWidth=2;ctx.stroke();
 ctx.beginPath();ctx.moveTo(left,-34);ctx.lineTo(left+w,-34);ctx.lineTo(left+w,-13);ctx.lineTo(0,-17);ctx.lineTo(left,-13);ctx.closePath();
 ctx.fillStyle=c.fill;ctx.fill();
 ctx.strokeStyle=selected?'#ffe4a1':general?'#facc15':c.edge;ctx.lineWidth=selected||general?2.4:1.4;ctx.stroke();
 if(number){ctx.font='800 11px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText(String(number),left+8,-21);}
 ctx.translate(number?7:0,-25);ctx.strokeStyle=c.light;ctx.lineWidth=1.6;ctx.lineCap='round';glyph(ctx,squad.role);
 ctx.translate(number?-7:0,25);
 ctx.fillStyle='#141c1c';ctx.fillRect(-13,-10,26,3.5);
 ctx.fillStyle=squad.morale<WAVERING?'#ed9b28':c.light;ctx.fillRect(-13,-10,26*Math.max(0,squad.morale)/100,3.5);
 if(general){ctx.font='800 10px system-ui';ctx.textAlign='center';ctx.fillStyle='#ffe79a';ctx.fillText('◆',0,-37);}
 ctx.restore();
}
const blocks={shape,spread,block,standard};
global.StoneBlocks=blocks;
if(typeof module!=='undefined')module.exports=blocks;
})(typeof window==='undefined'?globalThis:window);
