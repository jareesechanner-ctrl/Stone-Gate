/* Soldier artwork and animation, adapted from the Commanders Edition. Drawing only:
 * poses are worked out by watching the battle state, which is never written to. */
(function(global){
'use strict';
const heraldry={
 blue:{cloth:'#285e9e',hi:'#68aff3',shade:'#163a66',edge:'#b7e0ec',metal:'#adc7cc',steel:'#294751',belt:'#413a32',leather:'#956642',horse:'#665048',mark:'#f1e3ad'},
 red:{cloth:'#ac4035',hi:'#f68960',shade:'#6d2828',edge:'#efb28a',metal:'#ba9074',steel:'#49383a',belt:'#442d26',leather:'#8d5034',horse:'#514a43',mark:'#f4bd6a'}
};
const KIND={swords:'sword',spears:'spear',archers:'bow',cavalry:'horse'};
const outline='#192422';
const cache=new Map();

/** One figure facing +x on its own canvas. 5 sprite pixels are one map pixel. */
function sprite(pose){
 const {side,type,routed,leader,set,flash,stride,moving,thrust,tucked,braced}=pose;
 const key=[side,type,routed,leader,set,flash,stride,moving,thrust,tucked,braced].join('|');
 if(cache.has(key))return cache.get(key);
 const spr=document.createElement('canvas');spr.width=172;spr.height=120;
 const g=spr.getContext('2d');g.translate(67,60);g.scale(5,5);
 const p=heraldry[side];
 const cloth=routed?'#72766c':flash?'#f7e9cb':p.cloth,cap=routed?'#9da095':p.metal;
 const path=(points,fill,edge=outline,w=.38)=>{
  g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();
  if(fill){g.fillStyle=fill;g.fill();}if(edge){g.lineWidth=w;g.strokeStyle=edge;g.stroke();}
 };
 const oval=(x,y,rx,ry,fill,edge=null,rot=0,w=.36)=>{
  g.beginPath();g.ellipse(x,y,rx,ry,rot,0,Math.PI*2);g.fillStyle=fill;g.fill();
  if(edge){g.lineWidth=w;g.strokeStyle=edge;g.stroke();}
 };
 const line=(x,y,a,b,colour,w=.55)=>{
  g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.lineWidth=w;g.lineCap='round';g.strokeStyle=colour;g.stroke();
 };
 const phase=moving?[0,1,0,-1][stride]:0;
 oval(.75,1.9,type==='horse'?8:type==='spear'?5:4.6,2.8,'#24332140',null,-.04);
 function shield(x,y,large){
  g.save();g.translate(x,y);const infantry=type==='sword';g.scale(infantry?(large?1.27:1.14):.82,infantry?(large?1.36:1.19):.82);
  if(side==='blue'){
   oval(0,0,2.35,2.47,p.shade,p.edge,0,.56);
   oval(-.35,-.32,1.86,1.88,p.cloth);
   line(-1.45,-.76,1.05,1.18,p.mark,.42);line(-1.3,.88,1.02,-1.07,p.mark,.42);
   oval(.24,.12,.62,.66,p.metal,outline,0,.32);oval(.08,-.07,.26,.24,'#eef1de');
  }else{
   path([[-1.8,-2.5],[1.5,-2.3],[2.5,-.35],[.8,2.47],[-.7,2.17],[-1.9,.86]],p.shade,p.edge,.48);
   path([[-1.25,-1.85],[1.27,-1.65],[1.67,-.05],[.56,1.76],[-.98,.83]],p.cloth,null);
   line(-.12,-1.36,.65,1.03,p.mark,.49);line(-1.11,.04,1.24,-.5,p.mark,.49);
   oval(.23,-.17,.49,.5,p.metal,outline,0,.3);
  }
  g.restore();
 }
 function helmet(x,y,kind){
  g.save();g.translate(x,y);
  if(kind==='hood'){
   path([[-2,-1.4],[-.8,-2.17],[1.38,-1.51],[2.25,.14],[.8,1.54],[-1.68,1.64]],p.shade);
   path([[.63,-1.03],[1.87,-.31],[1.9,.73],[.58,1.1],[.08,.21]],'#c99b70',outline,.28);
   line(-1.08,-1.52,.61,-1.46,p.hi,.49);
  }else if(side==='blue'){
   oval(0,0,2.03,1.92,cap,outline,-.02,.43);
   oval(-.36,-.36,1.52,1.38,p.steel);oval(-.59,-.59,.98,.92,cap);
   line(-1.66,-.93,-.38,-1.63,'#e7f1de',.48);
   if(kind==='sallet'){line(.76,-1.36,1.72,-.63,p.edge,.47);line(1.12,.53,1.82,.35,outline,.44);}
  }else{
   path([[-1.76,-1.48],[-.14,-2.03],[1.59,-1.26],[1.98,.62],[.84,1.72],[-1.2,1.7],[-1.95,.38]],p.steel);
   line(-1.15,-.96,1.58,.57,cap,.55);line(-.94,-1.68,.42,-1.47,p.edge,.5);line(1.22,-.64,1.65,-.16,'#171b17',.38);
  }
  if(leader){
   path([[-1.65,-1.47],[-2.38,-2.46],[-1.85,-2.87],[.37,-2.13],[1.05,-1.27]],p.mark,outline,.26);
   line(-1.99,-2.39,.12,-1.86,'#ffeec7',.36);
  }
  g.restore();
 }
 function clothes(){
  const bow=type==='bow';
  if(moving){
   line(-2.8,-1.4,-4.4+phase*1.2,-1.4,p.belt,1.2);line(-2.8,1.3,-4.4-phase*1.2,1.3,p.belt,1.2);
   oval(-4.15+phase*1.2,-1.4,.82,.45,'#30332a');oval(-4.15-phase*1.2,1.3,.82,.45,'#30332a');
  }
  if(bow)path([[-4.6,-2.7],[-1.6,-3.02],[1.6,-2],[2.7,.5],[.8,2.31],[-2.3,2.75],[-4.38,1.68]],cloth);
  else path([[-3.26,-2.49],[-1.52,-3.2],[1.27,-3.16],[2.69,-1.74],[2.79,1.88],[.34,3.12],[-2.26,2.82],[-3.44,1.27]],cloth);
  path([[-3,-2.04],[-.98,-2.62],[-1.17,2.35],[-2.86,1.85]],p.shade,null);
  line(-2.62,-2.01,-.72,-2.69,p.hi,.54);line(-1.95,-2.38,-1.78,2.47,p.belt,.6);
  if(!bow){oval(.7,-2.5,1.49,.8,p.metal,outline,-.08);oval(.48,2.43,1.38,.72,p.metal,outline,-.07);}
  if(leader){
   path([[-5,-2.2],[-2.65,-2.5],[-1,0],[-3.6,2.24],[-6,1.47]],p.mark,outline,.34);
   line(-5.4,1.04,-2.41,-1.77,p.shade,.42);
  }
 }
 if(type==='horse'){
  g.scale(1.12,1.13);
  const sway=phase*.28;
  line(-5.8,0,-9.5,1.2+phase*.25,'#302a24',1.05);
  for(const [l,r] of [[-4.3,-1.58],[-4.3,1.75],[3.25,-1.6],[3.43,1.64]])
   line(l,r,l+(l>0?1:-1)*(1.38+phase*.72*(r<0?1:-1)),r+(r>0?.65:-.54),outline,.8);
  oval(-.49,0,6.55,2.9,p.horse,outline,-.04,.45);
  oval(-2.71,-.51,3.14,2.4,side==='blue'?'#936e54':'#6d6054');
  path([[-3.73,-2.32],[1.21,-2.53],[3.82,-1.09],[3.51,1.3],[.72,2.29],[-4.09,2.18]],cloth);
  line(-3.53,-1.8,1.82,-1.97,p.edge,.55);line(-3.7,1.73,1.82,1.76,p.hi,.53);
  path([[3.55,-1.87],[5.35,-2.01],[7.81,-1.16],[8.96,.19],[7.69,1.36],[5.14,1.62],[3.8,1]],p.horse);
  path([[4.17,-1.71],[5.12,-2.27],[6.48,-1.14],[7.99,-.94],[6.58,.74],[4.23,1.36]],p.steel,p.metal,.38);
  oval(7.03,-.94,.42,.27,p.mark);oval(8.55,.17,.34,.45,'#332c24');
  line(1.9+.5*sway,-1.1,6.2,-.26,p.edge,.43);
  g.save();
  if(!thrust||tucked){g.translate(1.2,2.1);g.rotate(.53);g.scale(.68,.8);g.translate(-1.2,-2.1);}
  line(-2.7,2.7,10.2+(thrust?2:0),2.5,'#533921',.8);
  path([[10,2.2],[12+(thrust?2:0),2.47],[10,2.86]],'#dce2dc',outline,.26);
  if(leader||side==='red')path([[6.5,2.51],[5.01,4.45],[7.72,4.1],[8.93,2.52]],p.hi,outline,.3);
  g.restore();
  oval(-1.25+sway,.04,2.95,2.25,cloth,outline);helmet(-.45+sway,-.05,'sallet');
 }else if(type==='bow'){
  clothes();
  path([[-4.6,-1.15],[-1.8,-.82],[-1.53,.43],[-4.42,1.18]],side==='blue'?'#ba9c6c':p.leather);
  line(-4.2,-.71,-5.78,-1.13,p.edge,.46);line(-4.1,.13,-5.58,.19,p.edge,.46);
  g.save();
  if(!thrust){g.translate(-.6,1.48);g.rotate(.81);g.scale(.92,.84);}
  g.beginPath();g.ellipse(1.61,0,3.73,3.68,.08,-1.32,1.32);g.strokeStyle='#442d21';g.lineWidth=1.1;g.stroke();
  g.beginPath();g.ellipse(1.63,-.07,3.72,3.61,.08,-1.32,1.32);g.strokeStyle=p.leather;g.lineWidth=.63;g.stroke();
  line(2.74,-3.47,2.32,3.54,'#eadbb1',.28);
  if(thrust)line(1.78,.12,6.81,.15,p.mark,.45);
  g.restore();
  helmet(.08,-.38,'hood');
 }else{
  clothes();
  if(type==='spear'){
   const y=braced?.65:2.43,reach=thrust&&!tucked?1.35:0;
   g.save();
   if(!thrust&&!braced||tucked){
    // Top-down projection of a raised spear, offset at the weapon shoulder.
    g.translate(1.25,y);g.rotate(tucked?.60:-.93);g.scale(tucked?.60:.57,.88);g.translate(-1.25,-y);
   }
   line(-4.08,y+.23,12.20+reach,y-.16,'#4f3929',.98);line(-3.6,y+.05,11.65+reach,y-.3,'#b47c4f',.42);
   path([[11.0,y-.96],[14.3+reach,y-.29],[11.05,y+.56]],'#d6e3dc',outline,.3);
   if(side==='blue')path([[7.36,y-.22],[5.32,y-1.26],[5.79,y-.14],[4.89,y+.48],[7.28,y+.32]],p.mark,p.steel,.24);
   g.restore();
  }else{
   const tip=thrust&&!tucked?8.49:6.7;
   g.save();if(!thrust||tucked){g.translate(2.35,2.25);g.rotate(1.04);g.scale(.68,.90);g.translate(-2.35,-2.25);}
   line(1.89,2.3,3.16,2.1,'#43281f',.76);line(2.62,1.48,3.08,2.74,p.mark,.7);
   path([[3.06,1.66],[tip,1.43],[tip+.61,1.65],[tip,2.02],[3.09,2.3 ]],'#e0e8df',outline,.28);
   g.restore();
  }
  shield(set?3.1:1.8,set?-1.67:-2.13,set);
  helmet(.13,.05,type==='spear'?'helm':'sallet');
 }
 cache.set(key,spr);return spr;
}

/** The artwork for one battlefield. Make a new one when the battle restarts. */
function create(){
 const seen=new WeakMap();
 let dust=[],dustAt=0;
 // Compares a soldier with the last time the simulation moved on, to find steps, blows and wounds.
 function watch(u,time){
  let m=seen.get(u);
  if(!m){m={time,x:u.x,y:u.y,hp:u.hp,cd:u.cd,moving:false,gait:((u.i*2.399963)%6.283)/1.570796,hit:-1,strike:-1};seen.set(u,m);return m;}
  if(time>m.time){
   const walked=Math.hypot(u.x-m.x,u.y-m.y);
   m.moving=walked/(time-m.time)>6;
   if(m.moving)m.gait=(m.gait+walked*(.235+(u.i%7)*.011))%4;
   if(u.hp<m.hp)m.hit=time+.12;
   if(u.cd>m.cd+.2)m.strike=time+.18;
   m.time=time;m.x=u.x;m.y=u.y;m.hp=u.hp;m.cd=u.cd;
  }
  return m;
 }
 /** Draws one soldier of a squad at the simulation time given. `size` scales the figure. */
 function draw(ctx,squad,u,time,size){
  const p=heraldry[squad.team];
  if(time<u.landUntil){
   const k=1-(u.landUntil-time)/.28;
   ctx.beginPath();ctx.ellipse(u.x,u.y,3+6*k,1.4+2*k,0,0,Math.PI*2);
   ctx.fillStyle='rgba(193,170,127,'+(1-k)*.29+')';ctx.fill();
  }
  if(u.hp<=0){
   ctx.save();ctx.translate(u.x+1,u.y+1);ctx.rotate((u.angle||0)+.7);ctx.beginPath();ctx.ellipse(0,0,3.5,1.6,0,0,Math.PI*2);
   ctx.fillStyle=squad.team==='blue'?'#223c5890':'#622c2392';ctx.fill();ctx.restore();return;
  }
  const m=watch(u,time),leader=u.i===0,type=KIND[squad.role],moving=(m.moving||u.onStair)&&!u.fall&&!squad.rout;
  const pose=u.weaponPose?.until>time?u.weaponPose:null;
  const striking=!squad.rout&&(pose||time<(u.runningStrike||0));
  const braced=type==='spear'&&u.frontRank&&!moving&&!squad.rout&&!squad.stairActive&&!(squad.stairWidth>.025)&&
   time>=(squad.stairUntil||0)&&time>=(squad.reformUntil||0)&&squad.lastCohesion!==false&&['pike','guard'].includes(squad.formation);
  if(leader){
   ctx.beginPath();ctx.arc(u.x,u.y,6.5*size,0,Math.PI*2);ctx.strokeStyle='#72500e';ctx.lineWidth=2.6;ctx.stroke();
   ctx.strokeStyle='#facc15';ctx.lineWidth=1.2;ctx.stroke();
  }
  const art=sprite({side:squad.team,type,routed:!!squad.rout,leader,set:squad.formation==='guard'&&!squad.stairActive&&!(squad.stairWidth>.025)&&time>=(squad.stairUntil||0),flash:time<m.hit,
   stride:moving?(u.onStair?.step??Math.floor(m.gait)%4):0,moving:!!moving,thrust:!!striking,tucked:!!pose?.tucked,braced});
  const down=u.downUntil>time,lunge=striking&&!pose?.tucked&&type!=='bow'&&!down?1.35*size:0,a=(pose&&!down?pose.aim:(u.angle||0))+(down?.75:u.fall?1.12*(1-(u.fallLift||0)/u.fall.lift):0);
  const lift=u.fallLift||(u.onStair?.lift??(moving&&!down&&!striking?Math.abs(Math.sin(m.gait*Math.PI/2))*(type==='horse'?.58:.34)*size:0));
  ctx.save();ctx.translate(u.x+Math.cos(a)*lunge,u.y+Math.sin(a)*lunge-lift);ctx.rotate(a);ctx.scale(size,down?size*.56:size);
  ctx.drawImage(art,-13.4,-12,34.4,24);
  if(squad.formation==='testudo'&&!squad.travel&&!squad.rout&&!squad.brokenFormation&&!squad.stairActive&&!(squad.stairWidth>.025)&&time>=(squad.stairUntil||0)&&time>=(squad.reformUntil||0)&&squad.lastCohesion!==false){
   // Raised shields remain visible as a tiled roof, not a hidden armor multiplier.
   ctx.fillStyle='#291b12';ctx.fillRect(-3.3,-4.1,8.4,7.3);
   ctx.fillStyle=p.cloth;ctx.fillRect(-2.7,-3.6,7.2,6.2);
   ctx.strokeStyle=p.mark;ctx.lineWidth=.65;ctx.strokeRect(-2.7,-3.6,7.2,6.2);
   ctx.beginPath();ctx.arc(.8,-.5,.9,0,Math.PI*2);ctx.fillStyle='#d9b77d';ctx.fill();
  }
  ctx.restore();
  if(leader){
   const style={ward:0,pike:1,bow:2,vane:3,reserve:4,rednorth:2,redsouth:1,redgate:0,redbow:3,chief:4,innerward:5}[squad.parent||squad.id]??0;
   const x=u.x-.6,y=u.y-1.8,base=y-12,tip=x+7+Math.sin(time*5.5)*.9;
   const forms=[
    [[0,0],[1,0],[1,4],[0,4]],[[0,0],[1,1],[.8,4],[0,4]],[[0,0],[1,2],[0,5]],
    [[0,0],[1,0],[.68,2],[1,4],[0,4]],[[0,0],[.7,0],[1,2],[.7,5],[0,5]],[[0,0],[1,1],[.62,4],[0,5]]
   ];
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,base-.7);ctx.strokeStyle='#201812';ctx.lineWidth=1;ctx.stroke();
   ctx.beginPath();forms[style].forEach(([px,py],i)=>i?ctx.lineTo(x+(tip-x)*px,base+py):ctx.moveTo(x+(tip-x)*px,base+py));ctx.closePath();
   ctx.fillStyle=p.cloth;ctx.fill();ctx.strokeStyle=p.mark;ctx.lineWidth=.76;ctx.stroke();
   if(style===4||style===5){ctx.fillStyle=p.mark;ctx.fillRect(x+1,base+1.2,2.1,2.1);}
  }
 }
 /** Dust behind marching ground troops. Call once per frame, before the soldiers. */
 function marchDust(ctx,squads,time){
  if(time-dustAt>.18){
   dustAt=time;
   for(const q of squads){
    if(q.z!==0)continue;
    q.units.forEach((u,i)=>{
     if(i%(q.role==='cavalry'?3:6)||u.hp<=0||!seen.get(u)?.moving)return;
     const j=Math.sin(time*27.3+i*91);
     dust.push({x:u.x-2+4*j,y:u.y+2+j*2,t:time,b:q.role==='cavalry'?1.7:.85});
    });
   }
  }
  dust=dust.filter(d=>time-d.t<.85).slice(-144);
  for(const d of dust){
   const age=Math.max(0,Math.min(1,(time-d.t)/.85));
   ctx.beginPath();ctx.ellipse(d.x+3*age,d.y-4*age,(1.45+age*3.7)*d.b,(.9+age*2.35)*d.b,0,0,Math.PI*2);
   ctx.fillStyle='rgba(213,188,132,'+(.2*(1-age))+')';ctx.fill();
  }
 }
 return {draw,watch,marchDust};
}
global.StoneSoldiers={create};
})(window);
