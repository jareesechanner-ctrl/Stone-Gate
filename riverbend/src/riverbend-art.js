(()=>{
'use strict';
const m=window.StoneMap,G=window.RiverGeometry,W=m.size?.width||1100,H=m.size?.height||660;
let atlas,groundAtlas,projection;const scenicTrees=[];
const P=k=>m.nodes[k].slice(0,2);
function path(c,points,close=false){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(close)c.closePath();}
function poly(c,p,fill,stroke,w=1){path(c,p,true);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke();}}
function line(c,p,stroke,w=1){path(c,p);c.strokeStyle=stroke;c.lineWidth=w;c.stroke();}
function box(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
function ellipse(c,x,y,a,b,color){c.beginPath();c.ellipse(x,y,a,b,0,0,2*Math.PI);c.fillStyle=color;c.fill();}
let seed=62971;
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const noise=(c,count,width,height,x=0,y=0)=>{for(let i=0;i<count;i++){
 const a=x+rnd()*width,b=y+rnd()*height,r=.5+rnd()*2.6;
 ellipse(c,a,b,r,r*.45,['#e7c58e24','#1127223b','#d4bc7826','#12252720'][i%4]);
}};
function stone(c,p,w){
 c.lineCap='butt';c.lineJoin='round';
 line(c,p.map(([x,y])=>[x+5,y+8]),'#16221ed9',w+8);
 line(c,p,'#34342a',w+3);line(c,p,'#8d856a',w);
 line(c,p.map(([x,y])=>[x-2,y-3]),'#c0ab82',w*.53);
 line(c,p.map(([x,y])=>[x-4,y-5]),'#e0c79a',2);
 for(let i=1;i<p.length;i++){
  const a=p[i-1],b=p[i],n=Math.max(1,Math.floor(Math.hypot(a[0]-b[0],a[1]-b[1])/14));
  c.save();c.translate(...a);c.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));
  const d=Math.hypot(a[0]-b[0],a[1]-b[1]);
  for(let j=0;j<n;j++){
   const x=j*d/n;box(c,x,-w*.55,6,5,'#cdb88d');box(c,x,-w*.55+4,6,2,'#6e6049');box(c,x,d>0?1:0,1,3,'#574e3f');
  }
  c.restore();
 }
}
function tower(c,x,y,r){
 ellipse(c,x+6,y+10,r*1.2,r*1.03,'#17241dad');ellipse(c,x,y+5,r,r,'#564b39');ellipse(c,x,y,r,r,'#c8b285');ellipse(c,x,y,r-4,r-4,'#83816b');ellipse(c,x-1,y-1,r-6,r-6,'#9b8b6d');
 for(let i=0;i<8;i++){const a=i*Math.PI/4;c.save();c.translate(x,y);c.rotate(a);box(c,r-3,-2.6,4.4,5.2,'#e0c69b');c.restore();}
}
// Brush aggregate and drifting edges into paths; preserve all authored centre lines.
function road(c,p,w,dark='#4c5140',fill='#a89a7d'){
 c.save();c.lineCap='round';c.lineJoin='round';
 line(c,p,dark+'88',w+5);line(c,p,fill,w);
 for(let i=1;i<p.length;i++){
  const a=p[i-1],b=p[i],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1,nx=-dy/d,ny=dx/d;
  const shift=o=>[[a[0]+nx*o,a[1]+ny*o],[b[0]+nx*o,b[1]+ny*o]];
  for(const o of [-w*.24,w*.24])line(c,shift(o),'#544b3c38',w*.065);
  for(let k=0;k<d;k+=2.75){
   const f=k/d,t=Math.sin((k+i*31)*77.731),j=Math.sin((k+i*97)*33.113)*w*.48;
   const x=a[0]+dx*f+nx*j,y=a[1]+dy*f+ny*j;
   ellipse(c,x,y,1.1+Math.abs(t)*2.1,.48+Math.abs(t)*.8,t<0?'#362b2436':'#e8d0a251');
  }
 }
 c.restore();
}
function land(c,x,y,r,color){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
 ellipse(c,x,y,r,r,g);
}
function cobbles(c,p,dark,light,spacing=8){
 c.save();path(c,p,true);c.clip();box(c,0,0,W,H,dark);
 const xs=p.map(k=>k[0]),ys=p.map(k=>k[1]);const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
 for(let row=0,y=y0;y<y1+4;row++,y+=spacing*.69)
  for(let x=x0-spacing+(row%2)*spacing*.5;x<x1+spacing;x+=spacing){
   const u=(Math.sin(x*38.7+y*29.1)+1)*.6;
   c.beginPath();c.roundRect(x+u,y+.45,spacing-1.2-u,spacing*.57,1.15);
   c.fillStyle=light[(Math.floor((x+u)*4+y*7)&3)];c.fill();
   if(row%2===0)line(c,[[x+u+1,y+.8],[x+spacing-2.2,y+.8]],'#e5d1b338',.6);
  }
 c.restore();
}
function home(c,[x,y,w,h,k]){
 const pal=[['#a75532','#d18a56','#683c2e'],['#834833','#b7754c','#583c31'],['#605d55','#8c8371','#463f37']][k];
 box(c,x+4,y+5,w+4,h+5,'#1a241c90');box(c,x,y,w,h,'#c2a277');
 const mid=x+w*.52;
 poly(c,[[x-1,y],[mid,y+2],[mid,y+h-2],[x-1,y+h]],pal[1],'#503d30');
 poly(c,[[mid,y+2],[x+w+1,y],[x+w+1,y+h],[mid,y+h-2]],pal[0],'#503d30');
 for(let i=4;i<h-2;i+=3){line(c,[[x+1,y+i],[x+w-1,y+i]],'#30221936',.7);for(let j=5;j<w;j+=5)box(c,x+j+(i%2),y+i,.7,2,'#e8b17444');}
 line(c,[[mid,y+2],[mid,y+h-2]],'#e4a36d',1.5);
 if(w>29&&h>20){box(c,mid-7,y+h*.34,5,7,pal[2]);box(c,mid-7,y+h*.34,5,2,'#d2b48b');}
 box(c,x+w*.32,y+h+1,11,3,'#847358');box(c,x+w*.32+2,y+h-1,7,1.5,'#3b3028');
}
function tree(c,x,y,r){
 ellipse(c,x+r*.4,y+r*.56,r*1.12,r*.67,'#17271ebb');
 ellipse(c,x,y,r,r*.84,'#2b4531');
 for(let i=0;i<9;i++){const a=i*.72,d=r*(.22+rnd()*.45);ellipse(c,x+Math.cos(a)*d,y+Math.sin(a)*d*.8,r*.36,r*.32,['#425c39','#547047','#6e8060','#637447','#859060'][i%5]);}
}
function gate(c,a,open,vertical){
 c.save();c.translate(a.x,a.y);if(!vertical)c.rotate(Math.PI/2);
 box(c,-a.w/2,-a.h/2,a.w,a.h,open?'#b8a379':'#322c21');
 if(!open){for(let i=-a.h/2+1;i<a.h/2;i+=5)box(c,-a.w*.32,i,a.w*.64,4,i%2?'#624331':'#75513a');
 for(const d of [-.19,.19])box(c,-a.w*.09,d*a.h,a.w*.18,a.h*.115,'#302f28');
 }else{for(let i=-a.w/2;i<a.w/2;i+=6)box(c,i,a.h*.11,4,2,'#8b7559');}
 c.restore();
}
function bake(depth=false){
 seed=62971;
 const a=document.createElement('canvas');a.width=W*2;a.height=H*2;
 const c=a.getContext('2d');c.scale(2,2);
 if(depth)scenicTrees.length=0;
 const putTree=(x,y,r)=>{
  if(depth)scenicTrees.push([x,y,r]);
  for(let i=0;i<9;i++)rnd();
 };
 const terrain=window.RiverTerrainRedesign,materials=terrain.context(m);
 terrain.paint(c,materials);terrain.details(c,materials);
 // Keep random tree anchors stable for the concealment layer.
 for(let i=0;i<12500*3;i++)rnd();
 // Advance the former terrain pass RNG so existing concealment canopies stay fixed.
 for(let i=0;i<4700;i++){
  const x=rnd()*W,y=rnd()*H;
  if(x>402&&y>167&&y<570||G.inPoly(x,y,m.water)||Math.abs(y-420)<27)continue;
  if(Math.sin(x*.055)+Math.sin(y*.074)>-.18){rnd();rnd();}
 }
 for(let x=19;x<225;x+=29)for(let y=33;y<188;y+=28){const j=rnd(),k=rnd(),r=rnd();if(Math.hypot((x-100)*.65,y-93)<104||j>.58)putTree(x+j*21,y+k*17,8+r*8);}
 for(let y=481;y<680;y+=24)for(let x=9;x<100;x+=23){const j=rnd(),k=rnd(),r=rnd();if(j>.29)putTree(x+j*15,y+k*16,8+r*8);}
 for(let i=0;i<75;i++){
  const x=rnd()*W,y=rnd()*H;
  if(x>440&&G.inPoly(x,y,m.curtain)||G.inPoly(x,y,m.water)||y>192&&y<568&&x>84&&x<448)continue;
  putTree(x,y,8+rnd()*11);
 }
 c.save();path(c,m.water,true);c.clip();
 const water=c.createLinearGradient(866,330,1100,350);
 water.addColorStop(0,'#737d69');water.addColorStop(.34,'#527379');water.addColorStop(.70,'#3b5d66');water.addColorStop(1,'#2f4f63');box(c,760,0,341,H,water);
 const signed=(x,y)=>Math.sin(x*.019+y*.044);
 for(let i=0;i<2360;i++){
  const x=764+rnd()*336,y=rnd()*H,k=(4+rnd()*23)*(.72+signed(x,y)*.25);
  const a=x+1.7,b=y+k*.34;
  c.beginPath();c.moveTo(x,y);c.bezierCurveTo(a+5,b,a-4,b+k*.4,x-1,b+k*.42);
  c.strokeStyle=i%6===0?'#c1d2c661':i%2?'#c1d6c22d':'#1d3f521f';c.lineWidth=i%13===0?1.35:.61;c.lineCap='round';c.stroke();
 }
 c.restore();
 const bank=m.water.slice(0,m.water.findIndex(p=>p[0]===W));
 line(c,bank,'#47453780',5.5);
 for(let i=1;i<bank.length;i++){
  const a=bank[i-1],b=bank[i],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
  for(let p=2;p<l;p+=3.7){
   const t=p/l,j=Math.sin((p+i*31)*19.3),x=a[0]+dx*t,y=a[1]+dy*t,sh=(Math.sin(p*.19+i)+1)*3;
   if(j>-.75)ellipse(c,x+dy/l*sh,y-dx/l*sh,.7+Math.abs(j)*2,.5+Math.abs(j)*.95,j>.06?'#b4ad90a8':'#6c6b52a9');
   if(j>.33)line(c,[[x-dy/l*5,y+dx/l*5],[x-dy/l*4+dx/l*3,y+dx/l*4+dy/l*3]],'#d0dbc1a8',.66);
  }
 }
 for(const [x,y] of [[598,681],[723,694],[563,680],[770,724],[693,609]])for(let i=0;i<3;i++){
  box(c,x+i*5,y-i%2*4,4,4,'#64402b');box(c,x+i*5,y-i%2*4,3,1,'#bc8655');
 }
 // Millrace remains on its authored route, with damp edges rather than a bright canal border.
 line(c,m.millrace,'#534b3980',19);
 line(c,m.millrace,'#536b5d',13.4);
 line(c,m.millrace.map(([x,y])=>[x-2,y+1]),'#86a09080',2.25);
 const [bx,by]=P('bridge');c.save();c.translate(bx,by);c.rotate(-.17);
 box(c,-24,-9,48,19,'#463c33');box(c,-24,-7,48,15,'#b5a079');for(let i=-20;i<24;i+=5)box(c,i,-7,1,15,'#544c37');box(c,-24,-8,48,2,'#c8ad7b');box(c,-24,8,48,2,'#6d5a42');c.restore();
 for(let y=285;y<=357;y+=4){const x=620+(y-285)*.10;box(c,x-8,y,16,2,'#cfbea0');box(c,x-8,y+2,16,1.4,'#49453b');}
 if(!depth)for(const s of m.houses)if(!m.townBuildings?.some(b=>b.x===s[0]&&b.y===s[1]))home(c,s);
 for(const [x,y] of [[609,390],[648,396],[681,435],[837,269],[900,440],[969,391],[590,194],[757,190],[735,155],[603,235],[803,416],[577,526],[466,518]])putTree(x,y,7+rnd()*3);
 if(!depth){
 stone(c,m.curtain,14);
 stone(c,[[429,151],[429,383]],29);stone(c,[[429,455],[429,563]],29);
 for(const [x,y] of [m.curtain[2],m.curtain[7],m.curtain[9],m.curtain[10],m.curtain[12],m.curtain[14],[430,228],[430,523],[429,382],[429,456]])tower(c,x,y,13);
 // Draw the real side stairs that connect wall walk and courtyard.
 for(const [wall,top,bottom] of [['nwall','ns','nd'],['swall','ss','sd']]){
  road(c,[P(wall),P(top)],10,'#504b40','#a29882');
  const [x,y]=P(top),[xx,yy]=P(bottom),d=Math.hypot(xx-x,yy-y);
  c.save();c.translate(x,y);c.rotate(Math.atan2(yy-y,xx-x));
  box(c,0,-6,d+1,12,'#555044');
  for(let i=0;i<6;i++){const width=d/6;box(c,i*width,-5,width-.9,10,i%2?'#a49a82':'#b9ac8d');}
  line(c,[[0,-6],[d,-6]],'#d3c29d',1.1);line(c,[[0,6],[d,6]],'#6c5a43',1.1);c.restore();
 }
 for(const w of m.walls.filter(w=>w.x0>455&&!w.gate)){if(w.x1-w.x0>w.y1-w.y0)stone(c,[[w.x0,(w.y1+w.y0)/2],[w.x1,(w.y1+w.y0)/2]],13);else stone(c,[[(w.x1+w.x0)/2,w.y0],[(w.x1+w.x0)/2,w.y1]],13);}
 for(const [x,y] of [[580,82],[800,82],[580,256],[800,256],[606,255],[635,255],[727,255]])tower(c,x,y,10);
 home(c,[643,106,59,34,2]);tower(c,651,110,11);tower(c,692,108,12);
 }
 ellipse(c,545,398,10,7,'#655e47');ellipse(c,545,397,8,5,'#729185');ellipse(c,545,395,3,3,'#d1bf94');
 for(const [x,y] of [[505,383],[516,453],[584,392],[571,456],[897,463]]){box(c,x+2,y+3,12,7,'#2c291f80');box(c,x,y,12,7,'#714b37');for(let i=1;i<12;i+=3)box(c,x+i,y,1,7,'#bc906657');}
 for(const [x,y] of [[1029,359],[1035,474],[992,232]]){c.save();c.translate(x,y);c.rotate(-.54);ellipse(c,0,0,7,20,'#1f3936');ellipse(c,0,0,5,17,'#9f6e4a');box(c,-3,-11,6,23,'#634a36');line(c,[[0,-14],[0,13]],'#c39b69',1);c.restore();}
 return a;
}
function text(c,x,y,t){
 c.save();c.translate(x,y);
 if(projection?.mode==='battle')c.transform(...projection.billboard);
 c.font='bold 10.5px system-ui';c.textAlign='center';c.textBaseline='middle';
 const w=c.measureText(t).width;box(c,-w/2-5,-7,w+10,14,'#172321e6');c.fillStyle='#f6dcac';c.fillText(t,0,0);c.restore();
}
function liveRoof(c,b,time){
 const {x,y,w,h}=b,hp=Math.max(0,b.hp),p=b.pos||{x:x+w*.5,y:y+h*.5};
 if(hp>0){
  home(c,[x,y,w,h,b.palette??0]);
  if(b.door){box(c,b.door.x-3,b.door.y-2,6,4,'#b6a383');box(c,b.door.x-1.5,b.door.y-1,3,2,'#463a2b');}
  if(b.marked!==false){poly(c,[[x+w+5,y+3],[x+w+9,y+7],[x+w+5,y+11],[x+w+1,y+7]],'#b66337','#f5d498',1);}
  if((b.burnUntil||0)>time){
   for(let i=0;i<5;i++){
    const px=p.x+(i-2)*w*.15,py=p.y+Math.sin(i*2+time*7)*3,ht=7+Math.sin(time*8+i*2)*4;
    ellipse(c,px+Math.sin(time*3+i)*4,py-12,4,6,'#3c36349a');
    poly(c,[[px-3,py],[px-1,py-5],[px+1,py-ht],[px+4,py]],'#ff834c');
    poly(c,[[px-1.4,py],[px+1,py-5],[px+2.5,py]],'#ffdf9c');
   }
  }
 }else{
  poly(c,[[x-2,y+3],[x+w-1,y],[x+w+2,y+h],[x+1,y+h+3]],'#514c40ba','#746955',1);
  for(let i=0;i<13;i++){
   const a=x+(i*17)%Math.max(1,w),d=y+(i*11)%Math.max(1,h);
   poly(c,[[a-3,d+1],[a-1,d-3],[a+4,d-2],[a+5,d+2]],['#7d6c55','#9a8870','#4f4e46'][i%3],'#48453e',.55);
  }
  for(let n=0;n<5;n++)line(c,[[x+w*.10+n*w*.16,y+h*.29],[x+w*.32+n*w*.14,y+h*.62]],'#393328',1.7);
 }
}
function launcher(c,e){
 c.save();c.translate(e.x,e.y);if(e.team==='red')c.rotate(Math.PI);
 ellipse(c,1,4,17,8,'#1d2724aa');box(c,-14,-6,28,12,'#765438');
 for(const x of [-10,10])for(const y of [-6,6])ellipse(c,x,y,4,3.8,'#493c32');
 line(c,[[-14,-4],[13,-4],[13,4],[-14,4],[-14,-4]],'#c49159',1.2);
 line(c,[[-10,1],[0,-7],[13,-3]],'#cfa26e',2.8);
 ellipse(c,-10,0,4.5,4,'#535850');ellipse(c,-11,-1,2,1.5,'#9f9c81');
 c.restore();text(c,e.x,e.y+21,'CATAPULT · '+e.ammo);
}
function flying(c,p){
 const t=Math.max(0,Math.min(1,p.time/p.life)),a=Math.sin(Math.PI*t),stone=p.kind==='catapult';
 const wx=p.x+(p.tx-p.x)*t,wy=p.y+(p.ty-p.y)*t;
 const height=a*(stone?49:25),[x,y]=projection?.mode==='battle'?[...window.RiverDepth.raised(projection,wx,wy,height)]:[wx,wy-height];
 if(stone){line(c,[[x-(p.tx-p.x)*.045,y-(p.ty-p.y)*.045],[x,y]],'#ddd5ac9e',2);ellipse(c,x,y,4.7,3.7,'#333735');ellipse(c,x-1,y-1.4,3,1.65,'#c0b48b');}
 else{line(c,[[x-(p.tx-p.x)*.075,y-(p.ty-p.y)*.075],[x,y]],'#ffb465',1.5);ellipse(c,x,y,2.75,2,'#ffe5a3');}
}
const rootDepth=()=>window.RiverDepth;
function coverTrees(){if(!groundAtlas)groundAtlas=bake(true);return scenicTrees;}
function ownCanopy(s,x,y,r){
 return s.squads?.some(q=>q.team===s.playerTeam&&!q.inBuilding&&!q.z&&q.units?.some(u=>u.hp>0&&!u.z&&!u.fall&&Math.hypot(u.x-x,u.y-y)<r*.86));
}
function visibleDetail(s,x,y){
 return s.playerTeam!=='blue'||G.visible(s,{team:'red',x,y,z:0});
}
function visibleImpact(s,e){
 const {x,y}=e;
 if(!visibleDetail(s,x,y))return false;
 // No event or persistent mark telegraphs what happened inside fog or smoke.
 const B=window.StoneBattle;
 return e.team===s.playerTeam||!B?.canObserve||!s.foundation||B.canObserve(s,s.playerTeam,x,y,{x,y,z:0});
}
function overheadTrees(c,s,minimap){
 const old=seed;
 for(const [x,y,r] of coverTrees()){
  seed=Math.floor(x*8131+y*5371);
  if(minimap){ellipse(c,x,y,r*.84,r*.72,'#364f43');continue;}
  c.save();
  if(ownCanopy(s,x,y,r))c.globalAlpha=.36;
  tree(c,x,y,r);
  c.restore();
 }
 seed=old;
}
window.StoneArt={surround(c){
 // Neutral outer margins rather than the unrelated prototype forest tiled behind the map.
 c.fillStyle='#232d28';c.fillRect(-2400,-2400,W+4800,H+4800);
},draw(c,s,view){
 projection=view;
 const depth=view?.mode==='battle'&&rootDepth();
 if(depth){if(!groundAtlas)groundAtlas=bake(true);c.drawImage(groundAtlas,0,0,W,H);}
 else{if(!atlas)atlas=bake();c.drawImage(atlas,0,0,W,H);overheadTrees(c,s,view?.minimap);}
 for(const b of s.buildings||[])if(!depth||(b.hp<=0&&!window.RiverDestructionArt))liveRoof(c,b,s.time);
 if(!depth&&s.gates.outer)gate(c,m.gateArt.outer,false,true);
 if(!depth||!s.gates.inner){gate(c,m.gateArt.inner,!s.gates.inner,false);gate(c,m.gateArt.side,!s.gates.inner,false);}
 const courtHidden=s.playerTeam==='blue'&&!G.visible(s,{team:'red',x:535,y:420,z:0});
 if(s.foundation&&s.gates.breach<=0&&(!depth||!window.RiverDestructionArt)){
  box(c,405,324,48,42,'#75684d');
  for(let i=0;i<11;i++){
   const x=408+(i*13)%42,y=327+(i*17)%34;box(c,x,y,4+(i%3),3,'#99897a');
  }
 }
 if(!view?.minimap){
  const fx=window.RiverDestructionArt;
  for(const e of fx?.impactRead(s,e=>visibleImpact(s,e))||[])fx.patch(c,e);
 }
 if(courtHidden)poly(c,m.curtain,'#1f302c91');
 if(s.playerTeam==='blue'&&s.gates.inner>0)poly(c,[[587,91],[794,91],[794,249],[587,249]],'#26332bde','#ad9e77',1);
 if(!depth&&!view?.minimap)for(const e of s.siege?.engines||[])if(e.team===s.playerTeam||G.visible(s,{...e,z:0}))launcher(c,e);
 if(!view?.minimap&&!depth)for(const [label,x,y] of m.district?.labels||[])text(c,x,y,label);
 if(!depth&&!view?.minimap){text(c,897,328,'RIVER ROAD');text(c,619,368,'INFANTRY STAIRS');text(c,883,519,'MILL BRIDGE');text(c,679,203,'CITADEL WARD');}
},coverTrees,depthScene(s){return (rootDepth()?.scene(m,s,coverTrees())||[]).filter(e=>
 !['house','house-ruin','prop','tree'].includes(e.kind)||e.x<453||visibleDetail(s,e.x,e.y));},siegeEffects(c,s,view,arrow){if(view)projection=view;for(const p of s.siege?.projectiles||[])if(p.kind==='catapult'||!arrow)flying(c,p);else if(visibleDetail(s,p.x,p.y))arrow(p);
 const fx=window.RiverDestructionArt;
 for(const e of fx?.impactRead(s,e=>visibleImpact(s,e))||[])fx.contact(c,projection,rootDepth(),e);
}};
})();
