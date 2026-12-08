(function(){
'use strict';
const W=1100,H=660,MAP=window.StoneMap,DESIGN=MAP.design,SIEGE=window.StoneSiegeArt;
let atlas,west;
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
 const stones=['#68706a','#899185','#7d857a','#949083','#747e78','#9a9786','#a4a392','#626d69'];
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
 road([[0,245],[52,258],[96,280],[153,301],[220,310]],18);
 road([[0,493],[65,495],[124,478],[168,459],[205,433]],18);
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
 rect(c,412,107,601,467,'#5b5c50');
 rect(c,415,110,595,460,fog(c,668,326,442,'#b5a07c55','#221f250e'));
 for(let yy=116;yy<574;yy+=11)for(let xx=421+(yy%2?4:0);xx<1008;xx+=15){
  if(rnd()<.22)continue;
  const a=xx+rnd()*2,b=yy+rnd()*2,s=7+rnd()*9;
  poly(c,[[a,b+1],[a+3,b],[a+s,b+.8],[a+s-1,b+7],[a+1,b+7]],stones[(rnd()*8)|0]+'4c','#392e2963',.6);
 }
 townGround(c);
 // Yard flags and an inlaid fighting square under the gatehouse point.
 // Two different widths are visible in the paving, not just in the command tooltip.
 const lane=[[374,367],[449,367],[552,367],[615,351],[758,336],[815,336]];
 line(c,lane,'#303a337c',52);
 line(c,lane,'#b6a4719e',45);
 line(c,lane,'#c0ab7b70',32);
 for(let x=381;x<550;x+=7)line(c,[[x,348],[x+1,386]],'#635d4859',.75);
 for(let x=818;x<875;x+=5)line(c,[[x,327],[x+1,345]],'#b1a17b89',1.35);
 line(c,[[817,324],[881,324]],'#d4ac5d8d',1.2);line(c,[[817,348],[881,348]],'#d4ac5d8d',1.2);
 line(c,[[449,350],[565,351],[635,330],[841,317]],'#382d2e64',1.6);
 line(c,[[451,388],[564,388],[645,365],[846,355]],'#392d2e64',1.6);
 c.save();c.translate(500,367);c.rotate(Math.PI/4);
 rect(c,-32,-32,64,64,'#887757');rect(c,-26,-26,52,52,'#696859');
 c.strokeStyle='#d2ad746d';c.strokeRect(-23,-23,46,46);c.strokeRect(-18,-18,36,36);
 c.restore();
 function wall(x,y,w,h,axis){
   const k=axis==='h';
   poly(c,[[x+3,y+7],[x+w+10,y+9],[x+w+17,y+h+18],[x+10,y+h+19]],'#191d246f');
   rect(c,x,y,w,h,'#3e4b48');rect(c,x+w-1,y+3,5,h+4,'#283633');rect(c,x,y+h-2,w+3,6,'#323e3b');
   rect(c,x+2,y+2,w-4,h-5,'#828982');
   c.save();c.beginPath();c.rect(x+2,y+2,w-4,h-5);c.clip();
   for(let j=0;j<h-2;j+=5)for(let i=0;i<w-4;i+=12){
     const a=x+i+(j%2?5:0),b=y+j+1,s=stones[(rnd()*8)|0];
     poly(c,[[a,b+1],[a+9,b],[a+11,b+1.6],[a+10,b+4.1],[a+1,b+4.5]],s,'#51483d9b',.46);
   }
   c.restore();
   line(c,[[x,y+h],[x,y],[x+w,y]],'#cbbb986f',1.4);
   const length=k?w:h;
   for(let z=2;z<length-6;z+=12){
    if(k){rect(c,x+z,y-3,7,8,'#3d3534');rect(c,x+z,y-3,7,4,'#b4b8a6');}
    else{rect(c,x-3,y+z,9,7,'#4b423a');rect(c,x-3,y+z,5,7,'#b4b8a6');}
   }
 }
 function ramp(from,to){
  const [x,y]=DESIGN.nodes[from],[a,b]=DESIGN.nodes[to],n=Math.hypot(a-x,b-y);
  c.save();c.translate(x,y);c.rotate(Math.atan2(b-y,a-x));
  rect(c,-3,-9,n+10,21,'#26312da0');rect(c,-3,-8,n+5,16,'#525d55');
  for(let i=0;i<n;i+=4.75){
   rect(c,i,-7,3.75,14,stones[Math.floor(i/4.75)%8]);
   line(c,[[i,-7],[i,7]],'#ded7ba',.8);
  }
  line(c,[[-2,-8],[n+4,-8]],'#d2b16f',1.65);line(c,[[-2,8],[n+4,8]],'#857d55',2);
  c.restore();
 }
 // Broad WEST ramparts: the top walk reads lighter than the courtyard.
 wall(405,100,48,230,'v');wall(405,404,48,181,'v');
 rect(c,432,132,17,193,'#b09c7d');rect(c,432,407,17,142,'#a89475');
 for(let y=134;y<550;y+=5){if(y>324&&y<406)continue;line(c,[[433,y],[448,y]],'#5f514578',.6);line(c,[[434,y+1],[448,y+1]],'#c5b09055',.6);}
 line(c,[[450,136],[450,326]],'#e4cb9c9c',1.7);line(c,[[450,406],[450,547]],'#e4cb9c9c',1.7);
 ramp('ns','nd');ramp('ss','sd');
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
 townBlocks(c,roof);
 function tower(x,y,r){
  ellipse(c,x+5,y+8,r+3,r*.84,'#1a1f26aa');
  ellipse(c,x,y+3,r,r*.86,'#544a43');
  ellipse(c,x-1,y-1,r,r*.8,'#90988c');
  ellipse(c,x-1,y-2,r*.73,r*.57,'#3c4a46');
  ellipse(c,x-3,y-3,r*.61,r*.46,'#65766b');
  for(const dx of [-.4,0,.4])line(c,[[x+dx*r,y-r*.42],[x+dx*r+1,y+r*.43]],'#39473e85',.7);
  for(let i=0;i<10;i++){
   const a=i*Math.PI*.2,v=x+Math.cos(a)*r*.92,z=y-1+Math.sin(a)*r*.73;
   rect(c,v-2.6,z-2.6,5.2,5.4,'#574b41');rect(c,v-2.6,z-3.3,5,3.3,i>4?'#c1c5af':'#949d8a');
  }
 }
 for(const [x,y,r] of [[422,116,21],[423,571,21],[1004,113,19],[1004,573,19],[854,231,11],[980,233,12],[983,439,12],[855,441,11]])tower(x,y,r);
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
 // The roofs are offset to show stone faces; the route remains open between them.
 function bastion(x,y){
  poly(c,[[x-18,y-15],[x+17,y-17],[x+46,y+2],[x+43,y+25],[x+16,y+26],[x-16,y+14]],'#18222259');
  const cap=[[x-22,y-23],[x-4,y-32],[x+19,y-26],[x+23,y-11],[x+7,y-2],[x-17,y-5]];
  const plinth=cap.map(([a,b])=>[a+5,b+16]);
  for(let k=2;k<6;k++){
   const j=(k+1)%6,a=cap[k],b=cap[j],u=plinth[k],v=plinth[j];
   poly(c,[a,b,v,u],['#4a5854','#64726a','#526158','#40514e'][k-2],'#303a38',1);
   for(const n of [.28,.57,.82]){
    const lerp=(p,q)=>[p[0]+(q[0]-p[0])*n,p[1]+(q[1]-p[1])*n];
    line(c,[lerp(a,u),lerp(b,v)],'#293b36a4',.73);
   }
  }
  poly(c,cap,'#a3a898','#334541',1);
  poly(c,[[x-15,y-21],[x-3,y-27],[x+13,y-23],[x+15,y-13],[x+4,y-7],[x-12,y-10]],'#506658','#cad0b080',.85);
  for(const [a,b] of cap){
   rect(c,a-2.35,b-3,5.2,6.4,'#505b54');
   rect(c,a-2.35,b-3,5.2,3.6,'#bcc2ac');
  }
  poly(c,[[x-13,y-2],[x-1,y],[x+1,y+10],[x-5,y+15],[x-11,y+11]],'#843e3c','#432f2b',.75);
  line(c,[[x-12,y-1],[x-2,y+1]],'#dfb479',.9);
  poly(c,[[x-8,y+2],[x-5,y+6],[x-8,y+10],[x-11,y+6]],'#e4b775',null);
  const tx=x-18,ty=y+7;
  rect(c,tx-14,ty-14,28,28,fog(c,tx,ty,14,'#f998456f','#f9984500'));
  line(c,[[tx-1,ty+3],[tx+1,ty-1]],'#291e1a',2.4);
  ellipse(c,tx,ty-1,1.75,2.4,'#ffd78e');
 }
 // Shadow and worn paving give the gate a recessed threshold without masking units.
 const under=c.createLinearGradient(395,0,469,0);
 under.addColorStop(0,'#14242100');under.addColorStop(.35,'#1924238c');under.addColorStop(.65,'#1626234a');under.addColorStop(1,'#16262300');
 rect(c,395,334,74,65,under);
 for(const y of [338,395])line(c,[[393,y],[418,y+1],[457,y]],'#d8bb796c',1.15);
 bastion(426,321);bastion(426,414);
 for(const y of [304,378]){
  line(c,[[830,y],[854,y]],'#273630',6);
  line(c,[[830,y-1.3],[854,y-1.3]],'#b4b59b',1.9);
 }
 compass(c,74,77);
 return bm;
}
function townGround(c){
 const T=DESIGN.town;
 for(const d of T.districts){
  const [x,y,w,h]=d.bounds;
  poly(c,[[x+6,y],[x+w-14,y+3],[x+w,y+h-17],[x+w-9,y+h],[x+9,y+h-3],[x,y+h-23]],d.color);
  for(let iy=y+5;iy<y+h-5;iy+=8)for(let ix=x+5;ix<x+w-6;ix+=12){
   const n=(ix*371+iy*239)%29;if(n%4)continue;
   rect(c,ix,iy,5+n%5,2.4,n%2?'#d2b7803e':'#5755404d');
  }
 }
 for(const road of T.roads){
  c.save();c.lineCap='round';c.lineJoin='round';
  line(c,road.points,'#313b345b',road.w+8);
  line(c,road.points,'#9e8a6293',road.w);
  line(c,road.points,'#d0b18575',road.w*.61);
  line(c,road.points.map(([x,y])=>[x,y-3]),'#785f4460',.85);
  c.restore();
 }
 const wells=T.props.filter(p=>p.kind==='well');
 for(const {x,y} of wells)circleSigil(c,x,y,12);
}
function townBlocks(c,roof){
 for(const b of DESIGN.town.buildings){
  const {x0:x,y0:y,kind}=b,w=b.x1-x,h=b.y1-y;
  if(kind==='canal'){
   rect(c,x-2,y,w+4,h,'#454941');
   const g=c.createLinearGradient(x,y,x+w,y);g.addColorStop(0,'#183d40');g.addColorStop(.44,'#397079');g.addColorStop(1,'#223e48');
   rect(c,x,y,w,h,g);line(c,[[x-1,y],[x-1,y+h]],'#a8a28c',1.2);
   for(let i=6;i<h;i+=8){line(c,[[x+3,y+i],[x+8,y+i+2]],'#b4dad260',.7);if(i%2)line(c,[[x+w-3,y+i+3],[x+w-5,y+i+8]],'#d0eee243',.52);}
   continue;
  }
  if(kind==='stall'){
   rect(c,x+2,y+3,w+1,h+2,'#272d2584');
   rect(c,x,y,w,h,'#80544b');
   for(let i=1;i<w;i+=5)rect(c,x+i,y,2.8,h,'#bf9561');
   line(c,[[x,y+h*.53],[x+w,y+h*.53]],'#ecbf82',.9);
   for(const [a,d] of [[x,y],[x+w,y],[x,y+h],[x+w,y+h]])rect(c,a-1,d-1,2.25,2.25,'#352c25');
   continue;
  }
  // Lived-in roof blocks: ridges, timber, recessed eaves and warm windows.
  const palette=kind==='tile'?['#634333','#996344','#aa8054']:['#314348','#526871','#87938a'];
  rect(c,x+3,y+7,w+1,h+3,'#1d2b278b');
  rect(c,x+1,y+h-8,w-1,9,'#5e4935');
  for(let at=x+6;at<x+w-3;at+=9){
   rect(c,at,y+h-5,4,4,'#2b2923');rect(c,at+1,y+h-4,2,2,'#c49155');
  }
  poly(c,[[x,y],[x+w,y],[x+w,y+h*.74],[x,y+h*.74]],palette[0],'#2b312d',.85);
  poly(c,[[x,y],[x+w,y],[x+w-4,y+h*.33],[x+4,y+h*.33]],palette[1],null);
  line(c,[[x+4,y+h*.33],[x+w-4,y+h*.33]],palette[2],1.7);
  for(let a=x+3;a<x+w-2;a+=3.6)line(c,[[a,y+1],[a,y+h*.33],[a+1,y+h*.71]],'#1d32325e',.63);
  rect(c,x+w*.7,y+3,4.7,6,'#a08a6a');rect(c,x+w*.7+.8,y+3.8,3,3.7,'#554f45');
 }
 for(const b of DESIGN.town.props){
  const {x,y,kind}=b;
  if(kind==='well'){
   ellipse(c,x+2,y+2,7,5,'#252c269f');ellipse(c,x,y,6.5,5,'#afaa91');ellipse(c,x,y-.5,4.4,2.7,'#3f6460');
  }else if(kind==='garden'){
   rect(c,x-13,y-7,26,14,'#4e5031');
   for(let j=-9;j<=9;j+=5)line(c,[[x+j,y-5],[x+j-1,y+5]],'#809359',1.8);
  }else for(let j=0;j<5;j++){ellipse(c,x+j*2.4,y-(j%2)*4,2.7,2,'#926b3f');}
 }
}
function bakeWest(){
 const {x0:x,y1:h}=MAP.bounds,w=-x,img=document.createElement('canvas');
 img.width=w*2;img.height=h*2;
 const c=img.getContext('2d');c.scale(2,2);c.translate(w,0);
 let seed=90912;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const ground=c.createLinearGradient(x,60,40,620);
 ground.addColorStop(0,'#263735');ground.addColorStop(.52,'#515844');ground.addColorStop(1,'#3c4238');
 rect(c,x,0,w,h,ground);
 rect(c,x,0,w,h,fog(c,-145,333,490,'#b6a26642','#a49a5a00'));
 const seam=c.createLinearGradient(-70,0,0,0);
 seam.addColorStop(0,'#27333200');seam.addColorStop(1,'#3a4538');
 rect(c,-70,0,70,h,seam);
 for(let i=0;i<4850;i++){
  const sx=x+rand()*w,y=rand()*h,r=rand();
  ellipse(c,sx,y,.3+3*r,.25+r*.65,['#bda66f27','#87966237','#26362c65','#5e604940'][i%4],-.21);
 }
 for(const [cx,cy,n] of [[-319,261,16],[-118,567,17],[-67,106,11]]){
  for(let k=0;k<n;k++){
   const xx=cx+k*8.3;
   line(c,[[xx-23,cy-38],[xx-9,cy-10],[xx+11,cy+13]],k%2?'#b39a6878':'#2d302651',1);
  }
 }
 for(const [a,b,r,n] of [[-281,111,23,7],[-395,583,25,9],[-359,594,21,8],[-92,39,20,10]]){
  for(let i=0;i<n;i++)tree(c,rand,a+(rand()-.5)*r*2,b+(rand()-.5)*r*1.2,5+rand()*10);
 }
 function route(points,w){
  c.save();c.lineCap='round';c.lineJoin='round';
  line(c,points,'#272e2562',w+7);line(c,points,'#837355a0',w);
  line(c,points,'#b2996870',w*.67);
  for(const side of [-1,1])line(c,points.map(([a,b])=>[a,b+side*w*.21]),'#54463166',1.2);
  c.restore();
 }
 route([[x,403],[-304,382],[-200,370],[-101,376],[0,389]],43);
 route([[-317,387],[-277,321],[-197,273],[-119,235],[-44,234],[0,245]],18);
 route([[-192,374],[-161,422],[-106,465],[-59,481],[0,493]],18);
 label(c,'WESTERN APPROACH',-286,345,'#e8d5aaad',13);
 label(c,'FALLOW FIELD',-290,446,'#d9c39285',10);
 for(const [a,b] of [[-338,359],[-224,418],[-95,303],[-33,540]]){
  for(let j=0;j<6;j++){
   const dx=a+(rand()-.5)*23,dy=b+(rand()-.5)*16,rr=1+rand()*3;
   ellipse(c,dx,dy,rr,rr*.59,'#8a8570');
  }
 }
 return img;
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
// Country beyond the field, so the map reaches the edges of any screen. Scenery only.
const REACH={x:960,y:520};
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
function coverArt(c,h,faded){
 c.save();c.translate(h.x,h.y);
 if(h.kind==='wood'){
  c.globalAlpha=faded?.25:1;
  let seed=29317;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const crowns=[];
  for(let i=0;i<27;i++){
   const a=rnd()*Math.PI*2,d=Math.sqrt(rnd())*.83;
   crowns.push([Math.cos(a)*h.rx*d,Math.sin(a)*h.ry*d,6+rnd()*7]);
  }
  crowns.sort((a,b)=>a[1]-b[1]);
  for(const [x,y,r] of crowns)tree(c,rnd,x,y,r);
 }else{
  const w=h.rx,H=h.ry;
  rect(c,-w,-H,2*w,2*H,'#5b4935');
  c.globalAlpha=faded?.28:1;
  poly(c,[[-w,-H],[w,-H],[w+3,0],[w,H],[-w,H],[-w-3,0]],'#785544','#302921',1);
  poly(c,[[-w,-H],[w,-H],[w+3,0],[-w-3,0]],'#a98253');
  for(let x=-w+3;x<w;x+=4)line(c,[[x,-H+1],[x-1,0],[x,H-1]],'#3e342664',.75);
  line(c,[[-w-3,0],[w+3,0]],'#d8b280',1.35);
 }
 c.restore();
}
let around;
window.StoneArt={coverArt,surround(c){
 if(!around)around=country();
 c.drawImage(around,-REACH.x,-REACH.y,W+REACH.x*2,H+REACH.y*2);
},draw(c,state){
 if(!atlas)atlas=bake();
 c.save();
 if(!west)west=bakeWest();
 c.drawImage(west,MAP.bounds.x0,0,-MAP.bounds.x0,H);
 const seam=453,overscan=.2;
 c.drawImage(atlas,0,0,(seam+overscan)*3,H*3,0,0,seam+overscan,H);
 c.drawImage(atlas,seam*3,0,(W-seam)*3,H*3,seam,0,MAP.castleX(W)-seam,H);
 for(const id of ['outer','inner']){const g=window.StoneMap.gateArt[id];SIEGE.gate(c,g,state?.gates?.[id]??MAP.gates[id],MAP.gates[id]);}
 c.restore();
}};
})();
