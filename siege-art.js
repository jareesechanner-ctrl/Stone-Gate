/* Stonegate presentation only. Geometry and hit points come from the live battle. */
(function(global){
'use strict';
const ink='#1a201f',iron='#374443',edge='#a8afa0',gold='#eecc85',wood='#a47245';
const states={
 idle:'AWAITING CREW',manning:'CREW APPROACHING',moving:'APPROACHING',deploying:'SETTING UP',
 ready:'CROSSING OPEN',ramming:'STRIKING',uncrewed:'CREW LOST',destroyed:'DESTROYED',repelled:'REPELLED',spent:'GATE BREACHED'
};
const clamp=n=>Math.min(1,Math.max(0,n));
function gateStage(hp,max){return hp<=0?'open':hp<=max*.34?'splintered':hp<max?'scarred':'intact';}
function craftView(c,ramEvery,reduce=false){
 const p=clamp(c.progress||0),phase=c.status==='ramming'?clamp(c.worked/ramEvery):0;
 const pose=phase<.22?1-phase/.22:phase>.79?((phase-.79)/.21)**2:0;
 const bridge=c.status==='ready'?1:c.status==='deploying'?p:0;
 const loss=c.status==='destroyed'||c.status==='repelled'||c.hp<=0;
 return {loss,bridge:loss?0:bridge,ready:c.status==='ready'&&!loss,mode:states[c.status]||'',strike:c.status==='ramming'?(reduce?0.42:pose):0};
}
function line(c,points,f,w=1){
 c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=f;c.lineWidth=w;c.stroke();
}
function poly(c,points,f,stroke=ink,w=1){
 c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=f;c.fill();
 if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke();}
}
function rect(c,x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h);}
function oval(c,x,y,a,b,f,s){
 c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);c.fillStyle=f;c.fill();
 if(s){c.strokeStyle=s;c.lineWidth=.9;c.stroke();}
}
function gate(c,g,hp,max){
 const {x,y,w,h}=g,stage=gateStage(hp,max),half=h/2,low=stage==='splintered',hurt=stage!=='intact';
 c.save();c.translate(x,y);c.lineJoin='round';
 // Clear paving under the opening remains visible after the doors fall.
 rect(c,-w*.58,-half,w*1.16,h,'#303d3b');
 rect(c,-w*.44,-half,w*.88,h,'#85816b');
 for(let i=-half+2;i<half-1;i+=6)line(c,[[-w*.4,i],[w*.42,i]],'#464c42',.75);
 if(stage!=='open'){
  for(const side of [-1,1]){
   c.save();c.scale(1,side);
   const deflect=low?4:hurt?1.5:0;
   const seam=low?5.2:hurt?1.75:0;
   poly(c,[[-w*.4,-half],[w*.29,-half],[w*.29+deflect,-seam],[-w*.4+deflect,-seam]],hurt?'#785330':'#996d45');
   for(let j=-half+4;j<-seam-1;j+=4.8){
    const offset=deflect*(1+j/half);
    line(c,[[-w*.38+offset,j],[w*.26+offset,j]],'#4b3929',1.1);
    line(c,[[-w*.35+offset,j+1.1],[w*.22+offset,j+1.1]],'#c9975c',.65);
   }
   line(c,[[w*.03,-half+1],[w*.03+deflect,-seam]],iron,3.4);
   line(c,[[w*.03-1,-half+1],[w*.03-1+deflect,-seam]],edge,.85);
   if(hurt){
    const p=low?13:7;
    line(c,[[-w*.36,-p],[-w*.15,-p*.59],[w*.08,-p*.94],[w*.28+deflect,-p*.37]],'#231f1b',low?2.5:1.45);
    line(c,[[-w*.33,-p+1.6],[-w*.14,-p*.58+1.1],[w*.08,-p*.94+1.3]],gold,.75);
   }
   c.restore();
  }
  if(low){
   poly(c,[[-w*.51,-9],[-w*.7,-1],[-w*.48,3],[-w*.23,-4]],'#aa7646');
   poly(c,[[w*.53,5],[w*.9,9],[w*.64,11],[w*.41,8]],'#cf9a5f');
  }
 }else{
  for(const side of [-1,1])for(let i=0;i<5;i++){
   const a=-w*.65+i*w*.3,b=side*(half-4-(i%3)*1.65);
   line(c,[[a,b],[a+6,b+side*(i%2?3:-3)]],i%2?'#593e2a':'#b38453',2);
  }
 }
 for(const side of [-1,1]){
  const a=side*half;
  rect(c,-w*.75,a-2,w*1.5,4.35,'#344143');
  line(c,[[-w*.78,a-2],[w*.77,a-2]],'#b0b3a2',1.35);
 }
 c.restore();
}
function wheel(c,x,y,r){
 oval(c,x+1,y+2,r+1,r*.58,'#0c1716ab');
 oval(c,x,y,r,r*.57,'#3f372b',ink);
 oval(c,x,y,r*.73,r*.41,'#936e43',edge);
 for(let i=0;i<4;i++){
  const a=i*Math.PI/4;
  line(c,[[x-Math.cos(a)*r*.64,y-Math.sin(a)*r*.35],[x+Math.cos(a)*r*.64,y+Math.sin(a)*r*.35]],'#58402c',.8);
 }
 oval(c,x,y,1.65,1.35,'#c3b585');
}
function walkway(c,reach,width,metal,ready){
 const t=width/2;
 poly(c,[[0,-t],[reach,-t*.82],[reach,t*.82],[0,t]],'#221e18');
 poly(c,[[2,-t+2],[reach-1,-t*.82+1],[reach-1,t*.82-1],[2,t-2]],ready?'#b29a60':'#8b714d');
 for(let x=4;x<reach-1;x+=5)line(c,[[x,-t+1.3],[x,t-1.3]],'#4c382b',metal?.85:1.35);
 for(const v of [-1,1])line(c,[[0,v*t],[reach,v*t*.82]],ready?'#efca82':'#ab834f',1.2);
}
function ladder(c,pose,dx){
 // Distinct artwork for carried bundles, partial setup, and a traversable route.
 if(pose.bridge>0){
  const t=pose.bridge,len=(dx||48)*(.22+.78*t);
  for(const y of [-4,4])line(c,[[-9,y],[len,y]],'#32251c',4.2);
  for(const y of [-4,4])line(c,[[-9,y-1],[len,y-1]],'#e1bc7b',1.7);
  for(let x=-7;x<len;x+=4.5)line(c,[[x,-4.5],[x,4.5]],'#ac8652',1.35);
  if(pose.ready)for(const y of [-4,4])line(c,[[len-2,y],[len+1,y]],gold,2);
 }else{
  c.save();c.rotate(-.37);
  for(const y of [-5,1,5])line(c,[[-15,y],[16,y]],'#382b22',3.3);
  for(const y of [-5,5])line(c,[[-15,y-.65],[16,y-.65]],'#d0aa6e',1.65);
  for(let x=-13;x<14;x+=5)line(c,[[x,-5],[x,5]],wood,1.8);
  for(const x of [-6,6])line(c,[[x-1,-7],[x+1,7]],iron,2.25);
  c.restore();
 }
}
function ram(c,pose,cutaway){
 oval(c,0,7,24,12,'#0f181878');
 for(const x of [-11,11])for(const y of [-6,9])wheel(c,x,y,5.6);
 const shift=-10+pose.strike*11;
 line(c,[[-17+shift,2],[22+shift,2]],ink,6);
 line(c,[[-17+shift,.7],[21+shift,.7]],'#c19055',3.5);
 poly(c,[[15+shift,-3],[21+shift,-4],[24+shift,0],[23+shift,4],[15+shift,4]],iron);
 line(c,[[20+shift,-3],[23+shift,0],[22+shift,2]],edge,1);
 for(const x of [-13,12]){
  line(c,[[x,-13],[x,5]],'#3b2b20',3.3);
  line(c,[[x-1,-12],[x-1,3]],'#b58b57',.85);
 }
 c.save();if(cutaway)c.globalAlpha*=.32;
 poly(c,[[-18,-9],[-14,-22],[14,-22],[18,-8],[12,-4],[-15,-4]],'#4d574e');
 poly(c,[[-18,-9],[-14,-22],[14,-22],[16,-15],[-14,-15]],'#77806b',null);
 for(let x=-11;x<=12;x+=5){
  line(c,[[x,-21],[x-2,-15],[x,-6]],'#2c3733',.68);
  line(c,[[x+1,-20],[x,-16]],'#a0a184',.64);
 }
 line(c,[[-16,-15],[16,-15]],'#c3a575',1.35);
 // Blue crew's livery makes the canopy read as siege equipment even at overview.
 poly(c,[[-15,-20],[-8,-20],[-9,-7],[-14,-8]],'#34637f','#31463e',.65);
 line(c,[[-14,-19],[-9,-19]],'#dec28a',.9);
 poly(c,[[-12,-17],[-10,-15],[-12,-13],[-14,-15]],'#e6c583',null);
 c.restore();
}
function tower(c,pose,dx,cutaway){
 if(pose.bridge>0){c.save();c.translate(11,0);walkway(c,Math.max(8,(dx-11)*pose.bridge),15,true,pose.ready);c.restore();}
 oval(c,4,7,25,13,'#131c197d');
 for(const x of [-12,12])for(const y of [-8,10])wheel(c,x,y,6.3);
 c.save();if(cutaway)c.globalAlpha*=.36;
 poly(c,[[-17,-28],[16,-28],[17,8],[-16,8]],'#6b4933');
 poly(c,[[8,-26],[16,-28],[17,8],[8,11]],'#463626');
 for(let y=-23;y<6;y+=5)line(c,[[-15,y],[8,y]],'#603d29',1.15);
 line(c,[[-14,5],[9,-21]],'#3d3127',3);line(c,[[-13,5],[9,-20]],'#9a754a',.9);
 poly(c,[[-18,-28],[14,-29],[19,-22],[-15,-22]],'#a48254');
 rect(c,-13,-38,28,13,'#726c54');
 rect(c,-9,-35,20,7,'#272723');
 for(const x of [-14,-6,3,12])rect(c,x,-40,4.5,7,'#adaa80');
 line(c,[[-13,-38],[15,-38]],'#c7b683',1.25);
 c.restore();
}
function craft(c,engine,ramEvery,reduce,cutaway=false){
 const p=craftView(engine,ramEvery,reduce);
 c.save();c.translate(engine.x,engine.y);c.lineJoin='round';c.lineCap='round';
 if(p.loss||engine.status==='spent'){
  c.globalAlpha*=p.loss?.74:.87;
  if(engine.status==='spent'&&engine.id==='ram'){c.translate(-7,15);c.rotate(-.44);ram(c,{strike:0});}
  else for(let i=0;i<7;i++){
   const x=-14+(i*13)%29,y=-7+(i*5)%15;
   line(c,[[x,y],[x+6,y+(i%2?6:-3)]],i%2?'#56402f':'#9d724b',2.45);
  }
 }else if(engine.id==='ladder')ladder(c,p,engine.exitX-engine.x);
 else if(engine.id==='tower')tower(c,p,engine.exitX-engine.x,cutaway);
 else ram(c,p,cutaway);
 c.restore();
}
const api={gateStage,craftView,gate,craft};
global.StoneSiegeArt=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
