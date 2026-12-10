(function(){
'use strict';
const W=1100,H=660;
let atlas;
function poly(c,p,f,s,l=1){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();if(f){c.fillStyle=f;c.fill();}if(s){c.strokeStyle=s;c.lineWidth=l;c.stroke();}}
function line(c,p,style,w=1){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=style;c.lineWidth=w;c.stroke();}
function ellipse(c,x,y,rx,ry,f,angle=0){c.beginPath();c.ellipse(x,y,rx,ry,angle,0,Math.PI*2);c.fillStyle=f;c.fill();}
function rect(c,x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h);}
function fog(c,x,y,r,inner,outer){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,inner);g.addColorStop(1,outer);return g;}
function tree(c,rnd,x,y,r){
  ellipse(c,x+r*.55,y+r*.55,r*1.43,r*.56,'#0f191e82',.51);
  ellipse(c,x,y,r*.85,r*.69,'#1e302e');
  for(let j=0;j<7;j++){
   const a=j*.89,d=r*(.2+rnd()*.46),v=r*(.34+rnd()*.24);
   ellipse(c,x+Math.cos(a)*d-r*.16,y+Math.sin(a)*d*.7-r*.24,v,v*.78,['#253c36','#344736','#2f3c2e','#42503a','#36463b','#536049','#273e38'][j]);
  }
  ellipse(c,x-r*.38,y-r*.48,r*.34,r*.13,'#77825b65',-.15);
}
function bake(){
 const bm=document.createElement('canvas');bm.width=W*3;bm.height=H*3;
 const c=bm.getContext('2d');c.scale(3,3);
 let seed=86281;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const dust=['#c9ac6a27','#8d9b652e','#1b2d3039','#4a564036','#171f2c37'];
 const stones=['#767166','#888070','#837867','#918675','#777568','#93826c','#a09075','#6f6e68'];
 const g=c.createLinearGradient(0,0,W,H);
 g.addColorStop(0,'#273332');g.addColorStop(.45,'#4d5340');g.addColorStop(.73,'#564d3b');g.addColorStop(1,'#282d2c');
 rect(c,0,0,W,H,g);
 rect(c,0,0,W,H,fog(c,401,350,595,'#a49a5a52','#a49a5a00'));
 rect(c,0,0,W,H,fog(c,739,268,370,'#c5965148','#c5965100'));
 // Slow-stippled ink texture and small hill contour strokes.
 for(let i=0;i<12400;i++){
  const x=rnd()*W,y=rnd()*H,r=rnd();
  ellipse(c,x,y,.23+3.4*r,.24+r*.63,dust[i%5],-.27);
 }
 const hills=[[195,128,24,8],[154,533,23,10],[302,542,19,6],[102,278,15,7],[333,104,17,6],[1090,297,19,9]];
 for(const [x,y,a,b] of hills)for(let j=0;j<7;j++){c.beginPath();c.ellipse(x,y,a+j*8,b+j*3,-.24,.18,Math.PI*1.74);c.strokeStyle=j%3===0?'#bcb7792d':'#232d284a';c.lineWidth=.8;c.stroke();}
 // Three readable tracks, then independent flecks and wagon ruts.
 function road(p,w){
  c.save();c.lineCap='round';c.lineJoin='round';
  line(c,p,'#26291e62',w+10);line(c,p,'#8575589b',w);line(c,p,'#b39a6b75',w*.73);
  for(const y of [-w*.19,w*.19])line(c,p.map(([a,b])=>[a,b+y]),'#57463255',1.3);
  c.restore();
 }
 road([[0,389],[102,383],[194,374],[279,371],[357,367],[417,367]],43);
 road([[92,380],[150,325],[220,310],[300,258],[354,211],[390,202]],21);
 road([[143,382],[205,433],[283,456],[335,487],[390,500]],22);
 const trees=[];
 for(const [cx,cy,rx,ry,n] of [[55,72,102,67,73],[150,52,107,52,61],[56,170,71,68,54],[104,565,115,132,94],[196,617,103,46,49],[359,625,79,30,70],[1055,86,66,103,60],[1084,539,40,130,63],[1050,623,76,38,54]]){
  for(let i=0;i<n;i++){const a=rnd()*Math.PI*2,d=Math.sqrt(rnd());trees.push([cx+Math.cos(a)*d*rx,cy+Math.sin(a)*d*ry,5+rnd()*12]);}
 }
 trees.sort((a,b)=>a[1]-b[1]);
 for(const [x,y,r] of trees)tree(c,rnd,x,y,r);
 // Field boundary marks; don't imply extra collision.
 function rocks(x,y,n){for(let i=0;i<n;i++){const a=x+(rnd()-.5)*32,b=y+(rnd()-.5)*25,s=1.8+rnd()*5;
  ellipse(c,a+2,b+1,s*1.2,s*.6,'#1a222b64');poly(c,[[a-s,b],[a-s*.39,b-s*.52],[a+s*.5,b-s*.63],[a+s,b+.6],[a+s*.4,b+s*.48],[a-s*.61,b+s*.31]],stones[i%8],'#33312b6b',.6);
 }}
 for(const p of [[298,127],[211,192],[23,316],[345,420],[249,529],[307,584],[1049,167],[1060,373],[1023,622],[355,287],[286,338]])rocks(...p,6);
 // Courtyard base and paving stones.
 rect(c,406,100,621,493,'#242626c9');
 rect(c,412,107,601,467,'#69604c');
 rect(c,415,110,595,460,fog(c,668,326,442,'#b5a07c55','#221f250e'));
 for(let yy=116;yy<574;yy+=11)for(let xx=421+(yy%2?4:0);xx<1008;xx+=15){
  if(rnd()<.22)continue;
  const a=xx+rnd()*2,b=yy+rnd()*2,s=7+rnd()*9;
  poly(c,[[a,b+1],[a+3,b],[a+s,b+.8],[a+s-1,b+7],[a+1,b+7]],stones[(rnd()*8)|0]+'4c','#392e2963',.6);
 }
 // Yard flags and an inlaid fighting square under the gatehouse point.
 line(c,[[450,368],[559,368],[639,349],[849,336]],'#d3b78a54',39);
 line(c,[[449,350],[565,351],[635,330],[841,317]],'#382d2e64',1.6);
 line(c,[[451,388],[564,388],[645,365],[846,355]],'#392d2e64',1.6);
 c.save();c.translate(500,367);c.rotate(Math.PI/4);
 rect(c,-32,-32,64,64,'#887757');rect(c,-26,-26,52,52,'#696859');
 c.strokeStyle='#d2ad746d';c.strokeRect(-23,-23,46,46);c.strokeRect(-18,-18,36,36);
 c.restore();
 function wall(x,y,w,h,axis){
   const k=axis==='h';
   poly(c,[[x+3,y+7],[x+w+10,y+9],[x+w+17,y+h+18],[x+10,y+h+19]],'#191d246f');
   rect(c,x,y,w,h,'#554e47');rect(c,x+w-1,y+3,5,h+4,'#322e30');rect(c,x,y+h-2,w+3,6,'#41372f');
   rect(c,x+2,y+2,w-4,h-5,'#8a7b66');
   c.save();c.beginPath();c.rect(x+2,y+2,w-4,h-5);c.clip();
   for(let j=0;j<h-2;j+=5)for(let i=0;i<w-4;i+=12){
     const a=x+i+(j%2?5:0),b=y+j+1,s=stones[(rnd()*8)|0];
     poly(c,[[a,b+1],[a+9,b],[a+11,b+1.6],[a+10,b+4.1],[a+1,b+4.5]],s,'#51483d9b',.46);
   }
   c.restore();
   line(c,[[x,y+h],[x,y],[x+w,y]],'#cbbb986f',1.4);
   const length=k?w:h;
   for(let z=2;z<length-6;z+=12){
    if(k){rect(c,x+z,y-3,7,8,'#3d3534');rect(c,x+z,y-3,7,4,'#b5a183');}
    else{rect(c,x-3,y+z,9,7,'#4b423a');rect(c,x-3,y+z,5,7,'#b2a080');}
   }
 }
 function ramp(x,y,n){
  poly(c,[[x-7,y-10],[x+n+6,y-13],[x+n+9,y+14],[x-7,y+12]],'#473e38b0');
  for(let i=0;i<n;i+=4){rect(c,x+i,y-9,3.6,17,stones[(i/4)%8]);line(c,[[x+i,y-9],[x+i,y+8]],'#e0cc9d80',1);}
  line(c,[[x-2,y-12],[x+n+5,y-12]],'#9f8c72',2.4);line(c,[[x-2,y+11],[x+n+3,y+11]],'#47382e',3);
 }
 // Broad WEST ramparts: the top walk reads lighter than the courtyard.
 wall(405,100,48,230,'v');wall(405,404,48,181,'v');
 rect(c,432,132,17,193,'#b09c7d');rect(c,432,407,17,142,'#a89475');
 for(let y=134;y<550;y+=5){if(y>324&&y<406)continue;line(c,[[433,y],[448,y]],'#5f514578',.6);line(c,[[434,y+1],[448,y+1]],'#c5b09055',.6);}
 line(c,[[450,136],[450,326]],'#e4cb9c9c',1.7);line(c,[[450,406],[450,547]],'#e4cb9c9c',1.7);
 ramp(446,257,42);ramp(446,483,34);
 wall(451,100,568,22,'h');wall(1001,121,19,445,'v');wall(452,567,568,18,'h');
 // Castle keep: dark roof towers and sunlit ring around the playable inner yard.
 rect(c,845,225,147,223,'#453936');
 rect(c,853,239,132,195,'#78654f');
 rect(c,861,249,115,174,fog(c,935,321,120,'#b69a686f','#64564000'));
 for(let j=253;j<425;j+=7)for(let i=861;i<977;i+=10)if(rnd()<.8)rect(c,i+(j%2?3:0),j,7,4,stones[(rnd()*8)|0]+'66');
 wall(844,224,149,15,'h');wall(979,241,13,189,'v');wall(844,431,149,17,'h');wall(841,238,13,74,'v');wall(841,360,13,70,'v');
 circleSigil(c,933,336,23);
 // Workshops sit clear of combat and the stairheads. Roof ridge has wood shingles.
 function roof(x,y,w,h){
  rect(c,x+5,y+7,w,h,'#211e235c');
  poly(c,[[x,y],[x+w,y],[x+w+3,y+h*.54],[x+w,y+h],[x,y+h],[x-2,y+h*.54]],'#684e3a','#342b2b',1);
  poly(c,[[x,y],[x+w,y],[x+w+3,y+h*.54],[x-2,y+h*.54]],'#9a7c50');
  for(let z=2;z<w;z+=4)line(c,[[x+z,y+1],[x+z-1,y+h*.51],[x+z,y+h-1]],'#3b302c63',.7);
  line(c,[[x-2,y+h*.53],[x+w+3,y+h*.53]],'#c6a372',1.5);
 }
 roof(526,151,53,20);roof(587,151,46,18);roof(709,498,62,18);roof(779,514,39,19);
 function tower(x,y,r){
  ellipse(c,x+5,y+8,r+3,r*.84,'#1a1f26aa');
  ellipse(c,x,y+3,r,r*.86,'#544a43');
  ellipse(c,x-1,y-1,r,r*.8,'#9a8a73');
  ellipse(c,x-1,y-2,r*.70,r*.56,'#65594a');
  ellipse(c,x-3,y-3,r*.56,r*.43,'#82785e');
  for(let i=0;i<10;i++){
   const a=i*Math.PI*.2,v=x+Math.cos(a)*r*.92,z=y-1+Math.sin(a)*r*.73;
   rect(c,v-2.6,z-2.6,5.2,5.4,'#574b41');rect(c,v-2.6,z-3.3,5,3.3,i>4?'#c0ad8a':'#9f8971');
  }
 }
 for(const [x,y,r] of [[422,116,21],[423,571,21],[1004,113,19],[1004,573,19],[429,318,15],[429,416,15],[854,231,11],[980,233,12],[983,439,12],[855,441,11]])tower(x,y,r);
 function banner(x,y,color){
    line(c,[[x,y+13],[x,y-7]],'#2a2924',1.1);
    poly(c,[[x+1,y-8],[x+14,y-7],[x+11,y-3],[x+14,y+1],[x+1,y]],color,'#412d26',.7);
    line(c,[[x+2,y-7],[x+12,y-6]],'#f1be8790',.65);
 }
 banner(428,110,'#8a4540');banner(430,565,'#8a4540');banner(849,222,'#a15445');banner(981,225,'#a15445');
 for(const [x,y] of [[463,320],[464,414],[811,301],[812,373],[549,347],[550,390]]){
  rect(c,x-18,y-19,36,38,fog(c,x,y,18,'#d57f3b5d','#d57f3b00'));
  ellipse(c,x,y,2.2,3.4,'#e3a762');ellipse(c,x-.4,y-.8,.8,1.6,'#ffe1ad');
 }
 // Hand-lettered map furniture in quiet negative space.
 label(c,'THE ASHFALL WOOD',52,225,'#c6c39f77',12,'left');
 label(c,'LOWER RIDGE',193,589,'#d2b98388',10,'left');
 for(const [x,y] of [[390,202],[390,500]]){
  c.save();c.setLineDash([2.5,3.5]);line(c,[[x-15,y],[x+13,y]],'#f1d598b0',1.25);c.restore();
  poly(c,[[x,y-5],[x+5,y],[x,y+5],[x-5,y]],'#6f7050','#e7cb8a',.9);
 }
 for(const [x,y] of [[440,202],[440,500]]){circleSigil(c,x,y,9);}
 compass(c,74,77);
 return bm;
}
function circleSigil(c,x,y,r){
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle='#4242386b';c.fill();c.strokeStyle='#d5b88e92';c.lineWidth=.9;c.stroke();
 c.beginPath();c.arc(x,y,r*.81,0,Math.PI*2);c.strokeStyle='#c5a67863';c.stroke();
 poly(c,[[x,y-r*.52],[x+r*.4,y],[x,y+r*.52],[x-r*.4,y]],'#af98736f','#ead4a28a',.8);
}
function label(c,txt,x,y,col,size,align='center'){
 c.font='600 '+size+'px Georgia,serif';c.textAlign=align;c.fillStyle=col;c.fillText(txt,x,y);c.textAlign='start';
}
function compass(c,x,y){
 c.beginPath();c.arc(x,y,24,0,Math.PI*2);c.strokeStyle='#ccbb8483';c.lineWidth=.7;c.stroke();
 for(let i=0;i<8;i++){const a=i*Math.PI/4,r=i%2===0?21:14;line(c,[[x+Math.cos(a)*7,y+Math.sin(a)*7],[x+Math.cos(a)*r,y+Math.sin(a)*r]],'#d4c39293',.85);}
 poly(c,[[x,y-21],[x+4,y],[x,y+14],[x-4,y]],'#ddbf83b2','#282e27',.8);
 label(c,'N',x,y-30,'#efd7a3ad',10);
}
function gate(c,x,y,w,h,hp){
 c.save();c.translate(x,y);c.lineJoin='round';
 const barW=hp>0?w:4;
 rect(c,-w/2,-h/2,w,h,'#282923');
 rect(c,-w/2+1,-h/2+1,w-2,h-2,'#777867');
 if(hp>0){
  poly(c,[[-w/2,-h/2],[-w/2+w*.81,-h/2],[-w/2+w*.81,h/2],[-w/2,h/2]],'#46332b','#1b2024',2);
  for(let i=0;i<h-2;i+=6){rect(c,-w/2+1,-h/2+i+1,w*.79,4.6,Math.floor(i/6)%3===0?'#8d6340':'#795436');line(c,[[-w/2+1,-h/2+i+1],[w*.3,-h/2+i+1]],'#cba46b72',.7);}
  for(const s of [-1,1]){
    const a=s*h*.32;rect(c,-w/2-1,a,w*.8+2,3,'#3c3c36');line(c,[[-w/2,a],[w*.3,a]],'#bab69a8a',.7);
  }
  line(c,[[-w/2,-h/2],[w*.35,-h/2]],'#d2a578',1.5);
 }else{
  line(c,[[0,-h*.44],[0,h*.44]],'#a98d5980',1.1);
  for(const k of [-1,1])for(let i=0;i<6;i++){
   const a=(i%3-1)*3.2,b=k*(h*.44-i*1.7);line(c,[[a,b],[a+3.1,b+k*2]],i%2?'#4b3730':'#ba8952',1.7);
  }
 }
 for(const k of [-1,1]){rect(c,-barW*.54,k*h/2-2,w+4,4.5,'#524b40');rect(c,-barW*.54,k*h/2-2,w+4,1.2,'#c6b18c');}
 c.restore();
}
// Country beyond the field, so the map reaches the edges of any screen. Scenery only.
const REACH={x:640,y:520};
function country(){
 const k=1.25,w=W+REACH.x*2,h=H+REACH.y*2;
 const bm=document.createElement('canvas');bm.width=w*k;bm.height=h*k;
 const c=bm.getContext('2d');c.scale(k,k);c.translate(REACH.x,REACH.y);
 let seed=40927;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const all=(f)=>rect(c,-REACH.x,-REACH.y,w,h,f);
 // The same ground colours as the field, so the two meet without a seam.
 const g=c.createLinearGradient(0,0,W,H);
 g.addColorStop(0,'#273332');g.addColorStop(.45,'#4d5340');g.addColorStop(.73,'#564d3b');g.addColorStop(1,'#282d2c');
 all(g);all(fog(c,401,350,595,'#a49a5a52','#a49a5a00'));all(fog(c,739,268,370,'#c5965148','#c5965100'));
 const dust=['#c9ac6a27','#8d9b652e','#1b2d3039','#4a564036','#171f2c37'];
 for(let i=0;i<46000;i++){const r=rnd();ellipse(c,rnd()*w-REACH.x,rnd()*h-REACH.y,.23+3.4*r,.24+r*.63,dust[i%5],-.27);}
 line(c,[[-REACH.x,404],[-300,372],[-120,398],[4,389]],'#8575589b',43);
 const trees=[];
 for(let i=0;i<170;i++){
  const cx=rnd()*w-REACH.x,cy=rnd()*h-REACH.y;
  for(let j=0;j<22;j++){
   const a=rnd()*Math.PI*2,d=Math.sqrt(rnd()),x=cx+Math.cos(a)*d*74,y=cy+Math.sin(a)*d*52,r=5+rnd()*12;
   const onField=x>-20&&x<W+20&&y>-20&&y<H+20,onRoad=x<10&&Math.abs(y-390)<45;
   if(!onField&&!onRoad)trees.push([x,y,r]);
  }
 }
 trees.sort((a,b)=>a[1]-b[1]);
 for(const [x,y,r] of trees)tree(c,rnd,x,y,r);
 return bm;
}
let around;
window.StoneArt={surround(c){
 if(!around)around=country();
 c.drawImage(around,-REACH.x,-REACH.y,W+REACH.x*2,H+REACH.y*2);
},draw(c,state){
 if(!atlas)atlas=bake();
 c.save();
 c.drawImage(atlas,0,0,W,H);
 for(const id of ['outer','inner']){const g=window.StoneMap.gateArt[id];gate(c,g.x,g.y,g.w,g.h,state?.gates?.[id]??1);}
 c.restore();
}};
})();
