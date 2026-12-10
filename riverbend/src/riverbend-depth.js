/* 2.5D Riverbend scene. Footprints and crossing nodes remain authoritative. */
(function(root){
'use strict';
const H=29, SUN={x:.62,y:.62}; // cast toward world SE; camera rotates the entire world
const buildingKits=new Map([
 ['557,355','market-hall'],
 ['814,365','quay-store'],['903,360','quay-store'],['835,546','quay-store'],
 ['638,298','timber-house'],['529,478','timber-house'],['538,312','timber-house'],
 ['509,536','timber-house'],['629,539','timber-house'],['725,568','timber-house'],
 ['666,272','timber-house'],['661,604','timber-house']
]);
const shadowOffset=h=>[SUN.x*h,SUN.y*h];
const painter=items=>items.sort((a,b)=>a.depth-b.depth||(a.priority||0)-(b.priority||0));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function raised(view,x,y,h=0){
 const p=view.unprojectVector(0,-h);return [x+p.x,y+p.y];
}
function groundDepth(view,x,y){return view.projectVector(x,y).y;}
function sceneDepth(view,e){
 const p=e.p??(e.r?box(e.x-e.r*.22,e.y-e.r*.22,e.r*.44,e.r*.44):box(e.x,e.y,e.w,e.d));
 return Math.max(...p.map(([x,y])=>groundDepth(view,x,y)))+(e.gateJamb?.52:e.kind==='stair-cheeks'?-20:0);
}
function segmentDist(x,y,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((x-a[0])*dx+(y-a[1])*dy)/Math.max(.1,dx*dx+dy*dy),0,1);
 return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);
}
function height(map,q,u=q){
 if(u.fall)return 0;
 const t=q.travel;
 if(t){
  if(t.kind==='stair'){
   const a=map.nodes[t.from],b=map.nodes[t.to],dx=b[0]-a[0],dy=b[1]-a[1];
   const k=clamp(((u.x-a[0])*dx+(u.y-a[1])*dy)/Math.max(1,dx*dx+dy*dy),0,1);
   return H*((1-k)*a[2]+k*b[2]);
  }
  if(Number.isFinite(u.crossHeight))return H*u.crossHeight;
 }
 return u.z===1?H:0;
}
function box(x,y,w,h){return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]];}
function strip(a,b,w){
 const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,nx=-dy*w*.5/len,ny=dx*w*.5/len;
 return [[a[0]+nx,a[1]+ny],[b[0]+nx,b[1]+ny],[b[0]-nx,b[1]-ny],[a[0]-nx,a[1]-ny]];
}
function poly(c,p,color,edge){
 c.beginPath();for(let i=0;i<p.length;i++)i?c.lineTo(...p[i]):c.moveTo(...p[i]);
 c.closePath();c.fillStyle=color;c.fill();if(edge){c.lineWidth=.8;c.strokeStyle=edge;c.stroke();}
}
function trace(c,a,b,f,w){
 c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineWidth=w;c.strokeStyle=f;c.stroke();
}
function blend(a,b,f){return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];}
function orientation(p){return Math.sign(p.reduce((sum,a,i)=>{
 const b=p[(i+1)%p.length];return sum+a[0]*b[1]-b[0]*a[1];
},0))||1;}
function block(c,v,p,h,colors,bottom=0,detail=false,endMask=0){
 const base=p.map(a=>raised(v,...a,bottom)),top=p.map(a=>raised(v,...a,h));
 // All assets use the same projection and north-west key light.
 const spin=orientation(p),edges=p.map((a,i)=>({i,depth:(groundDepth(v,...a)+groundDepth(v,...p[(i+1)%p.length]))*.5})).sort((a,b)=>a.depth-b.depth);
 for(const {i} of edges){
  if(endMask&(1<<i))continue;
  const j=(i+1)%p.length,dx=p[j][0]-p[i][0],dy=p[j][1]-p[i][1];
  poly(c,[base[i],base[j],top[j],top[i]],colors[spin*(dx*SUN.y-dy*SUN.x)>0?2:1],colors[3]);
 }
 poly(c,top,colors[0],colors[3]);
 if(detail){
  const i=edges.at(-1).i,j=(i+1)%p.length,a=top[i],b=top[j],u=base[i],w=base[j];
  const span=Math.hypot(p[i][0]-p[j][0],p[i][1]-p[j][1]);
  const courses=Math.max(1,Math.min(5,Math.ceil((h-bottom)/6)));
  for(let n=0;n<courses;n++){
   const lo=n/courses,k=(n+1)/courses;
   const l=blend(a,u,lo),r=blend(b,w,lo),ll=blend(a,u,k),rr=blend(b,w,k);
   if(n)trace(c,l,r,'#252b2777',.63);
   for(let m=0;span>8&&span<46&&m<span/7;m++){
    const t=(m+.35+(n%2)*.35)*7/span;
    if(t<.96)trace(c,blend(l,r,t),blend(ll,rr,t),'#3d413755',.60);
   }
  }
 }
 return top;
}
const stone=['#b1a68d','#64675d','#848375','#414840'];
const keepStone=['#aca999','#666b63','#888d81','#3a4643'];
function parapet(c,v,a,b,w=4,base=H,k=1){
 const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/10));
 block(c,v,strip(a,b,w),base+1.48*k,ashlar,base);
 for(let i=0;i<n;i++){
  const p=strip(blend(a,b,i/n),blend(a,b,(i+.57)/n),w);
  block(c,v,p,base+5.35*k,ashlar,base+1.3*k);
  block(c,v,p,base+6*k,capstone,base+5.35*k);
 }
}
function cornice(c,v,p,h){
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length],n=Math.max(1,Math.floor(Math.hypot(b[0]-a[0],b[1]-a[1])/11));
  for(let j=0;j<n;j++)block(c,v,strip(blend(a,b,j/n),blend(a,b,(j+.6)/n),3.2),h+5,stone,h);
 }
}
function stairParts(map){
 return [['nwall','ns','nd'],['swall','ss','sd']].filter(k=>k.every(n=>map.nodes[n])).flatMap(([w,top,bottom])=>{
  const a=map.nodes[top],b=map.nodes[bottom],abutment={p:strip(map.nodes[w],a,12),kind:'landing',h:H,y:Math.max(map.nodes[w][1],a[1])};
  const run=strip(a,b,12);
  const parts=[abutment,{p:run,kind:'stair-cheeks',h:H,zs:[H,0,0,H],y:Math.max(...run.map(p=>p[1]))}];
  for(let i=0;i<9;i++){
   const j=i/9,k=(i+1)/9,f=blend(a,b,j),t=blend(a,b,k);
   parts.push({p:strip(f,t,9.7),kind:'stair',h:H*(1-j),low:H*(1-k),y:Math.max(f[1],t[1]),step:i});
  }
  return parts;
 });
}
function drawCheeks(c,v,e){
 const {p,h}=e,deckZ=[h,0,0,h],winding=orientation(p);
 // One solid stone cheek follows each tread run down to ground. The walls
 // sit inside the authored stair footprint and do not add route geometry.
 for(const [a,b,otherA,otherB] of [[0,1,3,2],[2,3,1,0]]){
  const u=p[a],w=p[b],za=deckZ[a],zb=deckZ[b],dx=w[0]-u[0],dy=w[1]-u[1];
  if(groundDepth(v,winding*dy,winding*-dx)<-.02)continue;
  const F=(t,z)=>raised(v,...blend(u,w,t),z),shade=winding*(dx*SUN.y-dy*SUN.x)>0;
  const light=shade?'#9b9781':'#6d7465',edge=shade?'#625e50':'#50584d';
  poly(c,[F(0,0),F(1,0),F(1,zb+.48),F(0,za+.48)],light,edge);
  for(let i=1;i<6;i++){
   const z=i*h/6,q=clamp((z-za)/(zb-za),0,1);
   const l=za>zb?0:q,r=za>zb?q:1;
   if(r-l<.035)continue;
   trace(c,F(l,z),F(r,z),shade?'#6d6a58':'#50584c',.68);
   if(v.scale>.76)for(let j=1;j<7;j++){
    const t=(j+(i%2)*.37)/7,high=za+(zb-za)*t;
    if(t>l&&t<r&&high>z+.6)trace(c,F(t,z),F(t,Math.min(high,z+h/6)),edge,.47);
   }
  }
  const B=(t,z)=>raised(v,...blend(blend(u,w,t),blend(p[otherA],p[otherB],t),.105),z);
  poly(c,[F(0,za+1.44),F(1,zb+.28),B(1,zb+.28),B(0,za+1.44)],shade?'#b4ab90':'#969781',edge);
  trace(c,F(.005,za+1.42),F(.995,zb+.30),'#c1b89a',.58);
 }
}
function scene(map,s,trees=[]){
 const out=[],destruction=root.RiverDestructionArt;
 const outer=map.walls.find(w=>w.gate==='outer'&&!w.foot),breachSpan=map.walls.find(w=>w.gate==='breach'&&!w.foot);
 if(outer){
  const {x0,x1,y0,y1}=outer,x=x0+5,w=x1-x0-10,d=y1-y0;
  out.push({kind:'gatehouse',x,y:y0,w,d,p:box(x,y0,w,d),h:H+8,ySort:y1,closed:s.gates.outer>0,beat:destruction?.outerGateBeat(s),damage:destruction?.damage(s.gates.outer,map.gates?.outer)||0});
 }
 for(const w of map.walls){
  if(w.foot)continue;
  const dx=w.x1-w.x0,dy=w.y1-w.y0;
  const hp=w.gate?s.gates[w.gate]:null,collapseAge=w.gate?destruction?.stamp(s,'gate:'+w.gate,hp):null;
  if(w.gate&&!(hp>0)){
   if(destruction&&hp===0&&(w.gate!=='breach'||s.foundation)){
    const kind=w.gate==='breach'?'wall-rubble':'gate-rubble';
    out.push({kind,x:w.x0,y:w.y0,w:dx,d:dy,h:2.6,outer:w.gate==='outer',p:box(w.x0,w.y0,dx,dy),ySort:w.y1,collapseAge});
   }
   continue;
  }
  const damage=w.gate?destruction?.damage(hp,map.gates?.[w.gate]):0;
  const fracture=s.foundation&&breachSpan&&s.gates.breach===0&&!w.gate&&w.x0===breachSpan.x0&&w.x1===breachSpan.x1?
   (w.y1===breachSpan.y0?2:w.y0===breachSpan.y1?0:-1):-1;
  const longY=dy>dx,n=Math.ceil(Math.max(dx,dy)/24);
  for(let i=0;i<n;i++){
   const x=w.x0+(longY?0:dx*i/n),y=w.y0+(longY?dy*i/n:0);
   const a=longY?dx:dx/n,b=longY?dy/n:dy;
   // These slices exist for depth sorting, not as individual blocks of stone.
   // Hide internal cap faces; leave actual termini and break edges visible.
   const endMask=(i>0?1<<(longY?0:3):0)|(i<n-1?1<<(longY?2:1):0);
   out.push({kind:w.gate&&w.gate!=='breach'?'gate':'wall',gate:w.gate,p:box(x,y,a,b),x,y,w:a,d:b,h:w.gate&&w.gate!=='breach'?21:H,ySort:y+b,endMask,longY,damage,fracture:fracture===2&&i===n-1?2:fracture===0&&i===0?0:undefined});
  }
 }
 // The thin curtain follows the existing boundary. Share the same
 // mitered corners between runs instead of leaving independently cut ends.
 const edges=map.groundWalls||[],same=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])<.001;
 const unit=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],n=Math.hypot(dx,dy)||1;return [dx/n,dy/n];};
 const section=(p,d,neighbor)=>{
  const n=[-d[1],d[0]],o=neighbor?[-neighbor[1],neighbor[0]]:n;
  const den=Math.max(.46,1+n[0]*o[0]+n[1]*o[1]),x=(n[0]+o[0])*6.5/den,y=(n[1]+o[1])*6.5/den;
  return [[p[0]+x,p[1]+y],[p[0]-x,p[1]-y]];
 };
 const tie=(p)=>map.walls.some(w=>!w.gate&&!w.foot&&p[0]>=w.x0&&p[0]<=w.x1&&p[1]>=w.y0&&p[1]<=w.y1);
 for(const [a,b] of edges){
  const d=unit(a,b);
  const inEdge=edges.find(([f,t])=>same(t,a)&&!same(f,b)||same(f,a)&&!same(t,b));
  const outEdge=edges.find(([f,t])=>same(f,b)&&!same(t,a)||same(t,b)&&!same(f,a));
  const start=section(a,d,inEdge&&unit(same(inEdge[0],a)?inEdge[1]:inEdge[0],a));
  const end=section(b,d,outEdge&&unit(b,same(outEdge[0],b)?outEdge[1]:outEdge[0]));
  const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/22));
  for(let i=0;i<n;i++){
   const u=i/n,v=(i+1)/n,f=blend(a,b,u),t=blend(a,b,v);
   const endMask=(i>0||inEdge||tie(a)?1<<3:0)|(i<n-1||outEdge||tie(b)?1<<1:0);
   const p=[blend(start[0],end[0],u),blend(start[0],end[0],v),blend(start[1],end[1],v),blend(start[1],end[1],u)];
   out.push({kind:'curtain',p,a:f,b:t,h:H-4,ySort:Math.max(f[1],t[1])+4,endMask});
  }
 }
 for(const [x,y] of (map.curtain||[]).filter((p,i)=>[2,7,9,10,12,14].includes(i)).concat([[581,85],[798,85],[649,112],[690,112]])){
  const r=11,p=Array.from({length:8},(_,i)=>[x+Math.cos(i*Math.PI/4)*r,y+Math.sin(i*Math.PI/4)*r]);
  out.push({kind:'tower',x,y,p,h:H+12,ySort:y+r,keep:y<130});
 }
 if(outer)for(const [name,y] of [['north',outer.y0-11],['south',outer.y1+11]]){
  const x=outer.x0+9,ring=[[x-9,y-7],[x-6,y-10],[x+6,y-10],[x+8,y-7],[x+8,y+7],[x+6,y+10],[x-6,y+10],[x-9,y+7]];
  out.push({kind:'tower',gateJamb:name,x,y,p:ring,h:H+20,ySort:y+10,keep:false});
 }
 for(const b of map.houses||[]){
  const [x,y,w,d,tone]=b,live=(s.buildings||[]).find(g=>g.x===x&&g.y===y),own=live?.garrison&&s.squads?.some(q=>q.id===live.garrison&&q.team===s.playerTeam);
  const collapseAge=live?destruction?.stamp(s,'building:'+live.id,live.hp):null;
  const kit=buildingKits.get(x+','+y);
  const door=(live||map.townBuildings?.find(t=>t.x===x&&t.y===y))?.door;
  const district=y<135?'keep':x>=810?'quay':x<675&&y>=475?'workshop':x<610&&y<476?'market':'residential';
  const fire=live?destruction?.burnRead(s,live):null,wind=fire?s.weather?.wind:null;
  if(live?.hp<=0){
   if(destruction)out.push({kind:'house-ruin',district,kit,x,y,w,d,h:3.1,p:box(x,y,w,d),ySort:y+d,collapseAge,fire,wind});
   continue;
  }
  out.push({kind:'house',district,door,x,y,w,d,tone,h:12+Math.min(11,d*.30),...(kit?{kit}:{}),ward:y<250&&x>=575&&x<794,wharf:x>800,market:x<610&&y>330&&y<478,live:!!live,ySort:y+d,cut:!!own,burning:live?.burnUntil>s.time,fire,wind,damage:live?destruction?.damage(live.hp,live.maxHp):0});
 }
 for(const c of s.craft||[])if(c.enabled){
  const k=c.id==='tower'?{w:34,d:23,h:51}:c.id==='ram'?{w:39,d:22,h:23}:{w:32,d:12,h:6};
  out.push({...k,kind:'gear',gear:c.id,x:c.x,y:c.y,p:box(c.x-k.w/2,c.y-k.d/2,k.w,k.d),ySort:c.y+k.d*.5,
   destroyed:c.hp<=0,bridge:c.id!=='ram'&&c.status==='ready'&&c.hp>0?[c.exitX,c.exitY]:null});
 }
 for(const c of s.siege?.engines||[])if(c.team===s.playerTeam||!root.RiverGeometry||root.RiverGeometry.visible(s,{...c,z:0})){
  const w=35,d=20;out.push({kind:'gear',gear:'catapult',team:c.team,x:c.x,y:c.y,w,d,h:24,p:box(c.x-w/2,c.y-d/2,w,d),ySort:c.y+d*.5});
 }
 for(const e of stairParts(map))out.push({...e,ySort:e.y});
 for(const [x,y,r] of trees)out.push({kind:'tree',x,y,r,ySort:y+4,cut:s.squads?.some(q=>q.team===s.playerTeam&&!q.inBuilding&&!q.z&&q.units?.some(u=>u.hp>0&&!u.z&&!u.fall&&Math.hypot(u.x-x,u.y-y)<r*.86))});
 // Landmarks are decorative layers, never navigation obstacles or occupiable buildings.
 for(const [x,y,w,d,h,prop,tone] of [[513,351,15,7,7,'stall',0],[560,493,16,7,7,'stall',1],
  [482,494,14,7,7,'stall',2],[731,718,14,7,7,'stall',0],[887,465,14,9,5,'cargo',0],
  [918,478,17,9,5,'cargo',1],[802,492,13,8,5,'cargo',1],[631,561,13,6,3,'rack',0]]){
   if(!map.nodes?.marketSteps)continue;
   out.push({kind:'prop',x,y,w,d,h,prop,tone,p:box(x,y,w,d),ySort:y+d});
 }
 return out;
}
// Shared architectural vocabulary, with intentional variations by district.
const districtPal={
 keep:{walls:['#b4ab93','#646e65','#a29881','#454941'],light:['#c3b99f','#b7ad95','#b2a78f'],shade:['#8e9583','#9a9b89','#87917e'],roof:[['#687670','#a2a494','#3d4b46'],['#505d56','#879080','#303d38']],timber:'#73614e'},
 quay:{walls:['#aab0a1','#5b6663','#a1a89a','#434e47'],light:['#b8bbab','#a9b1a0','#afaf96'],shade:['#879b91','#92a096','#9fa695'],roof:[['#657c7a','#96a8a1','#3c5654'],['#4e6563','#819995','#334946']],timber:'#6c6555'},
 workshop:{walls:['#9b917b','#62564a','#aa987a','#4a4438'],light:['#ae9a78','#a58e71','#bda180'],shade:['#8d7c63','#9f8268','#958066'],roof:[['#93644e','#c29876','#543e34'],['#704d43','#a57963','#4e3b33']],timber:'#72533d'},
 market:{walls:['#c4b392','#887966','#c4ae8d','#685849'],light:['#d1b895','#c7ab82','#d5bc9b'],shade:['#ab947b','#b09d81','#9b876f'],roof:[['#827668','#ab9a81','#49453d'],['#655d56','#988578','#433d36']],timber:'#755842'},
 residential:{walls:['#b9a183','#7b6756','#bdab8d','#554a3d'],light:['#c9b393','#cdb99e','#bba98e'],shade:['#9e876f','#a79377','#9c8d76'],roof:[['#788176','#a8a58e','#46564a'],['#59675e','#84928a','#3d4d44']],timber:'#6a5848'}
};
const foundationPal=['#969587','#4c534c','#62675e','#414841'];
const oakPal=['#8e7357','#4e4135','#6a5644','#463a32'];
const shutterPal=['#77614b','#423a31','#604d3c','#453931'];
const plasterPal=['#bbad90','#9d8d73','#b9a88b','#887e66'];
// Reusable, world-space parts from the Stitch architect handoff. Relative
// boxes stay inside the navigation footprint, including porches and workyards.
const hallRoof=[['#756447','#9e8b61','#514a38'],['#5b5341','#8b7759','#463f33']];
const timberRoof=[['#77695c','#a79883','#4a453d'],['#5d5149','#8a7d70','#413c36']];
const slateRoof=[['#6d7060','#a29d85','#444c42'],['#555e53','#8c8d78','#3e483f']];
const quayRoof=[['#6b7b76','#a0a69b','#40534e'],['#4d625e','#88938b','#374744']];
const quayPlanks=['#7f8b81','#4d5950','#788478','#404b42'];
function stitchRoofSpec(e){
 const {h,kit}=e;
 if(kit==='market-hall')return {rect:[.018,.035,.982,.965],ridge:.49,h:h-4,g:h+4.4,pal:hallRoof,hip:.14};
 if(kit==='quay-store')return {rect:[.045,.052,.77,.95],ridge:.34,h:h-3.9,g:h+5.6,pal:quayRoof,hip:0};
 const extra=e.tone===1?1.15:e.tone===2?-1.45:0;
 return {rect:[.04,.25,.70,.95],ridge:e.tone===1?.47:.54,h:h+1.4,g:h+10.8+extra,pal:e.tone===1?slateRoof:timberRoof,hip:0};
}
function stitchRoof(c,v,e,P,s,orientation='ew',gable='#a89071'){
 const {rect:[l,n,r,b],ridge,h,g,pal,hip}=s;
 const R=orientation==='ew'?(a,k,z)=>P(l+a*(r-l),n+k*(b-n),z):(a,k,z)=>P(l+k*(r-l),n+a*(b-n),z);
 const ridgeAt=[R(hip,ridge,g),R(1-hip,ridge,g)];
 const edges=[0,1].map((f,i)=>({i,line:[R(0,f,h),R(1,f,h)]}));
 const z=p=>groundDepth(v,...p);
 edges.sort((a,b)=>(z(a.line[0])+z(a.line[1]))-(z(b.line[0])+z(b.line[1])));
 for(const i of [0,1]){
  const side=edges.map(e=>e.line[i]),p=[...side,ridgeAt[i]];
  poly(c,p,hip?pal[0][0]:gable);
  trace(c,side[0],side[1],pal[0][2],.92);
  if(!hip)trace(c,blend(...side,ridge),ridgeAt[i],'#785f49',.94);
 }
 const rows=v.scale>.91?6:4,cols=Math.max(3,Math.ceil((orientation==='ew'?e.w*(r-l):e.d*(b-n))/(v.scale>.91?3.7:5.4)));
 for(const {i,line:[a,b]} of edges){
  const [base,high,dark]=pal[i];
  poly(c,[...ridgeAt,b,a],base);
  const uv=(a0,b0)=>blend(blend(...ridgeAt,a0),blend(a,b,a0),b0);
  for(let j=1;j<=rows;j++){
   const f=j/rows;
   trace(c,uv(0,f),uv(1,f),dark,j===rows?1.31:.47);
   if(j<rows&&v.scale>.69){
    c.beginPath();
    for(let k=1;k<cols;k++){
     const x=(k+(j%2)*.39+.12*Math.sin(j*20+k*7))/cols;
     c.moveTo(...uv(x,f));c.lineTo(...uv(x+.006,f+.89/rows));
    }
    c.strokeStyle=dark+'a7';c.lineWidth=.53;c.stroke();
    for(let k=0;k<cols;k+=2){
     const x=((k+j*7)%cols)/cols;
     trace(c,uv(x,f-.015),uv(Math.min(1,x+.71/cols),f-.015),high+'b4',.76);
    }
   }
  }
  trace(c,a,b,high+'a0',.52);
 }
 trace(c,...ridgeAt,pal[0][1],1.16);
 return ridgeAt;
}
function drawStitchBuilding(c,v,e){
 const {x,y,w,d,h,cut}=e,kit=e.kit,hall=kit==='market-hall',quay=kit==='quay-store';
 const P=(a,b,z)=>raised(v,x+a*w,y+b*d,z),U=(a,b)=>[x+a*w,y+b*d];
 const B=(a,b,f,g,z,pal,z0=0,detail=false)=>block(c,v,box(...U(a,b),(f-a)*w,(g-b)*d),z,pal,z0,detail);
 const beam=(a,b,col,width)=>{trace(c,a,b,'#46362b',width+.35);trace(c,a,b,col,width);};
 const qsort=items=>items.sort((a,b)=>groundDepth(v,...U(a.a,a.b))-groundDepth(v,...U(b.a,b.b)));
 // Threshold graphics align the wall aperture with the immutable external door.
 const isNear=(a,b,f,g)=>{
  const depths=[[a,b],[f,g]].map(([x,y])=>groundDepth(v,...U(x,y)));
  return Math.abs(depths[0]-depths[1])<.003;
 };
 const isFacing=(a,b,f,g,aa,bb)=>isNear(a,b,f,g)&&groundDepth(v,...U(a,b))>groundDepth(v,...U(aa,bb))+.003;
 const doorA=clamp(((e.door?.x??x+w*.70)-x)/w,.13,.89);
 const doorB=clamp(((e.door?.y??y+d*.65)-y)/d,.17,.84);
 const spec=stitchRoofSpec(e);
 c.save();if(cut)c.globalAlpha=.43;
 if(hall)B(0,0,1,1,2.65,foundationPal,0,true);
 else if(quay)B(.017,.035,.98,.965,1.9,foundationPal,0,true);
 else B(.083,.31,.93,.95,3.35,foundationPal,0,true);
 if(cut){
  // Keep ankle/waist-height landmarks and the real threshold; drop the roof,
  // upper volume, and visual occluders so friendly figures remain readable.
  if(hall){
   for(const [a,r] of [[.085,doorA-.088],[doorA+.088,.935]])if(r>a)B(a,.877,r,.955,3.68,foundationPal,2.6);
   B(doorA-.079,.81,doorA+.082,.995,1.4,foundationPal);
  }else if(quay){
   B(.05,.1,.74,.9,3.8,quayPlanks,1.9);
   B(.74,.14,.966,.88,2.74,['#9a8768','#58574c','#786d58'],1.9);
  }else{
   B(.145,.355,.854,.885,5.2,plasterPal,3.35);
   if(e.door?.x<x)B(.013,doorB-.095,.159,doorB+.095,1.65,foundationPal);
   else B(doorA-.095,.89,doorA+.095,.989,1.65,foundationPal);
  }
  c.restore();return;
 }
 if(hall){
  const floor=2.65,eaves=spec.h;
  for(let i=1;i<9;i++)trace(c,P(i/9,.06,2.72),P(i/9,.94,2.72),'#4b51436e',.53);
  for(const b of [.34,.65])trace(c,P(.03,b,2.77),P(.97,b,2.77),'#b8b19a95',.63);
  const parts=[];
  for(const a of [.07,.35,.67,.935])for(const b of [.11,.89])parts.push({a,b,paint(){
   B(a-.025,b-.063,a+.025,b+.063,4,foundationPal,floor);
   B(a-.017,b-.046,a+.017,b+.046,eaves,oakPal,4);
   beam(P(a,b,eaves-3.9),P(a+(a>.85?-.104:.102),b,eaves-.48),'#8e765a',1.04);
  }});
  for(const [a,b,aa,bb] of [[.16,.16,.47,.46],[.51,.17,.84,.49],[.18,.58,.56,.79]])parts.push({a:(a+aa)/2,b:(b+bb)/2,paint(){
   B(a,b,aa,bb,5.75,shutterPal,2.7,true);
   for(let i=0;i<4;i++){
    const s=a+(aa-a)*(i+.47)/4,t=(b+bb)/2+((i%2)-.5)*.11;
    poly(c,[P(s-.019,t,6),P(s,t-.09,6.5),P(s+.021,t,6.6),P(s+.012,t+.081,5.91)],['#aa8653','#85764e','#a06e51','#a89566'][i]);
   }
  }});
  // Far rail, counters, posts and close rail follow ground depth in every heading.
  for(const b of [.12,.87])parts.push({a:.49,b,paint(){
   beam(P(.065,b,eaves-.66),P(.944,b,eaves-.66),'#8d7456',1.29);
   if(b<.5)beam(P(.071,b,4.40),P(.936,b,4.40),'#79684e',.82);
  }});
  for(const part of qsort(parts))part.paint();
  // An unmistakable solid raised hall with one approved entrance.
  B(doorA-.079,.81,doorA+.082,.995,1.40,foundationPal);
  for(const [a,r] of [[.085,doorA-.088],[doorA+.088,.935]])
   if(r>a)B(a,.877,r,.955,3.68,foundationPal,2.6);
  stitchRoof(c,v,e,P,spec,'ew','#6c5942');
  // Raised ridge vent decouples the civic market silhouette from house gables.
  B(.26,.435,.72,.566,spec.g+1.05,oakPal,spec.g-.77);
  const vent={rect:[.245,.402,.735,.597],ridge:.51,h:spec.g+1,g:spec.g+2.7,pal:hallRoof,hip:.16};
  stitchRoof(c,v,e,P,vent);
  const nearB=groundDepth(v,x,y+d)>groundDepth(v,x,y)?1:0;
  for(let j=1;j<6;j++)trace(c,P(.255+j*.071,nearB?.57:.43,spec.g+.08),P(.255+j*.071,nearB?.57:.43,spec.g+.93),'#ae9870',.65);
 }else if(quay){
  const q=quayPlanks,plinth=1.9,apron=.74,front=.755,eave=spec.h;
  B(.05,.1,apron,.9,eave,q,plinth);
  // Heavy crates and rope on the inset east loading deck. Wing and apron
  // are a single collision footprint, never a separate navigable dock.
  B(apron,.14,.966,.88,2.74,['#9a8768','#58574c','#786d58'],plinth);
  for(let j=1;j<6;j++)trace(c,P(apron,.14+j*.12,2.78),P(.963,.14+j*.12,2.78),'#4d574c',.57);
  const loading=doorB;
  const paintPlanks=(Q,span)=>{
   for(let i=1;i<span/2.7;i++){
    const t=i*2.7/span,z=eave-.45*Math.sin(i*5);
    trace(c,Q(t,plinth+.18),Q(t,z),'#424d437d',.59);
    if(v.scale>.72)trace(c,Q(t+.014,plinth+.40),Q(t+.018,z-.26),'#a5aa8a89',.39);
   }
   for(const z of [2.75,eave*.54,eave-.72])beam(Q(.014,z),Q(.986,z),'#776249',1.19);
  };
  if(isFacing(.05,.1,.05,.9,.74,.9))paintPlanks((t,z)=>P(.05,.10+t*.80,z),d*.8);
  if(isFacing(.05,.9,.74,.9,.05,.1))paintPlanks((t,z)=>P(.05+t*.69,.9,z),w*.69);
  if(isFacing(.05,.1,.74,.1,.05,.9))paintPlanks((t,z)=>P(.05+t*.69,.10,z),w*.69);
  const faceDoor=isFacing(front,.1,front,.9,.05,.9);
  if(faceDoor){
   paintPlanks((t,z)=>P(front,.10+t*.80,z),d*.8);
   const door=(a,z)=>P(front,a,z);
   poly(c,[door(loading-.16,2.73),door(loading+.16,2.73),door(loading+.16,eave*.769),door(loading+.105,eave*.826),door(loading-.147,eave*.82)],'#323c32','#b09d7b');
  for(const t of [-.16,.16])beam(door(loading+t,2.8),door(loading+t,eave*.827),'#9a8061',1.45);
   beam(door(loading-.18,eave*.831),door(loading+.18,eave*.831),'#947e5c',1.57);
  }
  B(.80,.14,.94,.32,4.82,oakPal,2.7);
  B(.81,.74,.953,.865,4.27,shutterPal,2.7);
  const deckEast=groundDepth(v,x+w,y)>groundDepth(v,x,y);
  for(const b of [.20,.84])beam(P(.963,b,2.74),P(.963,b,6.6),'#8a795e',.91);
  if(deckEast)beam(P(.965,.20,5.22),P(.967,.43,5.22),'#857556',.83);
  stitchRoof(c,v,e,P,spec,'ew','#797965');
  // Cantilever hoist is visibly warehouse gear, within the authored dock apron.
  const mast=.78,ty=.31;
  beam(P(mast,ty,2.8),P(mast,ty,eave+1.5),'#9a7f55',1.36);
  beam(P(mast-.044,ty,eave+1.45),P(.966,ty,eave+1.48),'#95774f',1.52);
  beam(P(mast,ty,eave-2.75),P(.891,ty,eave+1.53),'#96754d',.96);
  trace(c,P(.946,ty,eave+1.4),P(.946,ty,6.9),'#433e32',.68);
  B(.906,.248,.967,.414,7.1,shutterPal,4.9);
 }else{
  const base=3.35,half=h*.52,upper=h+1;
  // Recessed lower storey and a tall projecting upper cross wing. Both stay
  // within the original footprint and leave the stair-house doorway in place.
  if(e.door?.x<x)B(.013,doorB-.095,.159,doorB+.095,1.65,foundationPal);
  else B(doorA-.095,.89,doorA+.095,.989,1.65,foundationPal);
  B(.145,.355,.854,.885,half,plasterPal,base);
  const fronts=[
   {x:.14,y:.365,axis:'n',q:(t,z)=>P(.146+t*.706,.359,z)},
   {x:.852,y:.36,axis:'e',q:(t,z)=>P(.853,.355+t*.528,z)},
   {x:.85,y:.883,axis:'s',q:(t,z)=>P(.853-t*.701,.887,z)},
   {x:.145,y:.89,axis:'w',q:(t,z)=>P(.144,.885-t*.529,z)}
  ];
  const leftDoor=e.door?.x<x?'w':'s',heading=v.mode==='battle'?v.heading:'N';
  const face={N:'s',W:'e',S:'n',E:'w'}[heading];
  for(const {q,axis} of fronts){
   if(axis!==face)continue;
   for(const t of [.07,.38,.69,.96])beam(q(t,base+.15),q(t-.013,half-.32),'#82664d',1.1);
   if(leftDoor===axis){
    const p=axis==='w'?clamp((.885-doorB)/.53,.24,.76):clamp((.853-doorA)/.70,.26,.74);
    poly(c,[q(p-.13,base),q(p+.13,base),q(p+.13,half-.91),q(p,half+.26),q(p-.13,half-.84)],'#3c3b31','#8d7157');
    trace(c,q(p-.15,base),q(p+.15,base),'#b7ad8d',.96);
   }else{
    pane(c,q,.52,base+1.64,.088,2.63,true);
   }
  }
  B(.055,.26,.682,.943,upper,plasterPal,half-.12);
  B(.624,.058,.908,.667,h-2.85,plasterPal,half-.18);
  const wall=(a,b,aa,bb,top,spacing)=>{
   const Q=(t,z)=>P(a+t*(aa-a),b+t*(bb-b),z);
   for(let i=0;i<spacing;i++){
    const t=i/spacing,u=(i+1)/spacing;
    poly(c,[Q(t+.014,half+.68),Q(u-.012,half+.59),Q(u-.021,top-.45),Q(t+.015,top-.61)],
     ['#c3ad8a','#b4a385','#c5b390','#a08d72'][(i+Math.round(a*2+b*4))%4]);
    beam(Q(t+.009,half+.27),Q(t+.013,top),'#7c5b43',1.17);
    if(i%2===0)beam(Q(t+.032,half+.73),Q(u-.019,top-.46),'#7c614b',1.02);
    if(i%2!==0||spacing===2)pane(c,Q,(t+u)*.5,half+2.09,.073,2.77,true);
   }
   for(const z of [half+.25,top-.47])beam(Q(.009,z),Q(.992,z-.16),'#856448',1.34);
  };
  if(face==='s'){wall(.055,.943,.681,.943,upper,4);wall(.682,.665,.907,.665,h-2.85,2);}
  if(face==='w'){wall(.055,.26,.055,.943,upper,3);wall(.624,.063,.624,.26,h-2.85,2);}
  if(face==='n'){wall(.055,.26,.624,.26,upper,4);wall(.624,.063,.907,.063,h-2.85,2);}
  if(face==='e'){wall(.682,.668,.682,.943,upper,2);wall(.907,.065,.907,.67,h-2.85,3);}
  const wing={rect:[.592,.036,.928,.705],ridge:.50,h:h-2.7,g:h+3.9,pal:timberRoof,hip:0};
  if(face==='s'||face==='w')stitchRoof(c,v,e,P,wing,'ns','#a28f73');
  stitchRoof(c,v,e,P,spec,'ew','#b5a082');
  B(.469,.433,.538,.584,spec.g+2,foundationPal,spec.g-2.6);
  B(.456,.417,.552,.598,spec.g+2.65,foundationPal,spec.g+1.71);
  if(face==='n'||face==='e')stitchRoof(c,v,e,P,wing,'ns','#a28f73');
 }
 if(e.burning&&!e.fire){
  const u=P(.48,.56,roofHeight(e)+1.7);
  poly(c,[[u[0]-3.4,u[1]+4],[u[0]-1.3,u[1]-6],[u[0]+.8,u[1]-2.2],[u[0]+3.8,u[1]+4]],'#dc9852');
 }
 c.restore();
}
// All decorative construction is generated within each authored footprint.
function stoneCourses(c,Q,span,bottom,h,close,seed=0){
 const dark='#414b4277',grain=['#a5a68d','#d6c8a477','#4d655849','#b6a88655'];
 const courses=Math.min(7,Math.max(2,Math.ceil((h-bottom)/5)));
 const cols=Math.min(15,Math.max(2,Math.round(span/7)));
 c.beginPath();
 for(let j=0;j<courses;j++){
  const z=bottom+(h-bottom)*j/courses,top=bottom+(h-bottom)*(j+1)/courses;
  if(j){c.moveTo(...Q(0,z));c.lineTo(...Q(1,z+(j%2?.22:-.15)));}
  if(close)for(let k=1;k<cols;k++){
   const t=(k+(j%2*.34)-((k+j+seed)%3)*.075)/cols;
   c.moveTo(...Q(t,z+.15));c.lineTo(...Q(t+.009,top-.05));
  }
 }
 c.strokeStyle=dark;c.lineWidth=.53;c.stroke();
 if(close)for(let j=0;j<courses;j+=2){
  const z=bottom+(h-bottom)*(j+.9)/courses;
  for(let k=0;k<cols;k+=2){
   const t=(k+.16+(j%3)*.27)/cols;
   trace(c,Q(t,z),Q(Math.min(1,t+.63/cols),z+.22),grain[(k+j+seed)%4],1.05);
  }
 }
}
function pane(c,Q,t,z,r,high,bar){
 poly(c,[Q(t-r,z),Q(t+r,z+.1),Q(t+r,z+high),Q(t-r,z+high)],'#363e37','#8f8068');
 trace(c,Q(t-r-.016,z-.45),Q(t+r+.016,z-.32),'#c7b89c',.9);
 if(bar)trace(c,Q(t,z+.1),Q(t,z+high-.15),'#a69d82',.66);
}
function frameDoor(c,Q,t,w,h,base,pal,tall){
 const throat=[Q(t-w,base),Q(t+w,base),Q(t+w,h-.7),Q(t+w*.55,h),Q(t-w*.57,h+.13),Q(t-w,h-.65)];
 poly(c,throat,'#313731',pal);
 trace(c,Q(t-w+.013,base+.2),Q(t-w+.01,h-.63),'#af9b7b',.91);
 trace(c,Q(t-w-.019,base),Q(t+w+.021,base),'#cbb898',1);
 if(tall)for(const d of [-.43,0,.5])trace(c,Q(t+w*d,base+.19),Q(t+w*d,h-.83),'#3f4c42',.78);
}
function roofHeight(e){
 if(e.kit)return stitchRoofSpec(e).g+(e.kit==='quay-store'?0:2.7);
 const k=e.district,rise=k==='keep'?9.6:k==='quay'?7.3:k==='workshop'?9.8:clamp(e.d*.285,8.4,13.2);
 return e.h+rise+(e.x*13+e.y*7)%17%3*.68;
}
function districtRoof(c,v,e,P,s,seed){
 const {w,d,h,x,y}=e,wide=w>d*1.18,keep=e.district==='keep',shop=e.district==='workshop';
 const R=wide?P:(a,b,z)=>P(b,a,z),len=wide?w:d;
 const slope=roofHeight(e),hip=keep?.14:shop?.045:0;
 const r0=R(hip,.48,slope),r1=R(1-hip,.48,slope);
 const edges=[-.063,1.063].map((f,i)=>({i,edge:[R(-.047,f,h),R(1.047,f,h)],f}));
 // At a side-on heading, compare eave depths. At a gable-on heading the
 // two roof faces share depth, so keep a stable order.
 edges.sort((a,b)=>groundDepth(v,wide?x:x+a.f*w,wide?y+a.f*d:y)-groundDepth(v,wide?x:x+b.f*w,wide?y+b.f*d:y));
 const ends=[[edges[0].edge[0],edges[1].edge[0],r0],[edges[0].edge[1],edges[1].edge[1],r1]];
 for(const p of ends){
  poly(c,p,s.walls[2],s.walls[3]);
  if(!keep){
   const [a,b,r]=p,mid=blend(a,b,.5);
   trace(c,a,r,s.timber,1.08);trace(c,b,r,s.timber,1.08);
   trace(c,a,b,s.timber,1.25);trace(c,mid,r,s.timber,1.02);
   for(const t of [.29,.71])trace(c,blend(a,b,t),blend(t<.5?a:b,r,.46),s.timber,.73);
  }
 }
 for(const {i,edge} of edges){
  const [base,light,dark]=s.roof[i];
  poly(c,[r0,r1,edge[1],edge[0]],base);
  const rows=v.scale>.95?6:4,cols=Math.min(15,Math.max(4,Math.round(len/4.8)));
  for(let j=1;j<=rows;j++){
   const f=j/rows,a=blend(r0,edge[0],f),b=blend(r1,edge[1],f);
   trace(c,a,b,dark,j===rows?1.25:.60);
   if(v.scale>.78&&j<rows){
    const aa=blend(r0,edge[0],f+.85/rows),bb=blend(r1,edge[1],f+.85/rows);
    c.beginPath();
    for(let k=1;k<cols;k++){
     const u=(k+(j%2)*.47-(k%3)*.07)/cols;
     c.moveTo(...blend(a,b,u));c.lineTo(...blend(aa,bb,u+.004));
    }
    c.strokeStyle=dark+'9e';c.lineWidth=.51;c.stroke();
    for(let k=0;k<cols;k+=2){
     const u=((k+seed+j)%cols)/cols;
     trace(c,blend(a,b,u),blend(a,b,Math.min(1,u+.62/cols)),light+'b4',.9);
    }
   }
  }
  trace(c,edge[0],edge[1],light+'a0',.57);
 }
 trace(c,r0,r1,s.roof[0][1],1.22);
 if(!keep&&e.district!=='quay'&&w*d>700){
  const a=w*.60,b=d*.53,chimney=slope+(shop?6.4:4.2);
  block(c,v,box(x+a,y+b,shop?4.2:3.1,shop?3.7:3.1),chimney,foundationPal,slope-3);
  block(c,v,box(x+a-.25,y+b-.25,shop?4.7:3.6,shop?4.2:3.6),chimney+.75,s.walls,chimney);
 }
 return slope;
}
function drawHouse(c,v,e){
 if(e.kit){drawStitchBuilding(c,v,e);return;}
 const {x,y,w,d,h,cut}=e,k=e.district||'residential',s=districtPal[k],keep=k==='keep',quay=k==='quay',shop=k==='workshop';
 const seed=(x*13+y*7)%17,P=(a,b,z)=>raised(v,x+w*a,y+d*b,z);
 const corners=box(x,y,w,d),base=keep?3.8:quay?3.6:2.75,detail=v.scale>.88;
 c.save();if(cut)c.globalAlpha=.27;
 block(c,v,corners,base,foundationPal);
 if(cut){c.restore();return;}
 block(c,v,corners,h,s.walls,base-.05);
 const near=sceneDepth(v,e);
 for(let i=0;i<4;i++){
  const a=corners[i],b=corners[(i+1)%4];
  if(Math.abs((groundDepth(v,...a)+groundDepth(v,...b))*.5-near)>.01)continue;
  const Q=(t,z)=>raised(v,...blend(a,b,t),z);
  const span=i%2?d:w,shaded=i===1||i===2,col=shaded?s.shade:s.light;
  const facade=(e.door?(e.door.x<x?3:e.door.x>x+w?1:e.door.y<y?0:2):(((x+y)%4<2)?2:0))===i;
  const door=facade||quay;
  if(keep){
   stoneCourses(c,Q,span,base,h,detail,seed);
   for(const z of [base+.5,h-1.7]){trace(c,Q(0,z),Q(1,z),'#52594d',1.55);trace(c,Q(0,z+.62),Q(1,z+.62),'#c0bca3',.7);}
   for(const t of [.19,.41,.64,.82])if(!facade||Math.abs(t-.52)>.21)pane(c,Q,t,h*.53,1.15/span,h*.25,true);
  }else{
   const n=Math.max(2,Math.min(5,Math.round(span/(quay?9:8.5))));
   for(let j=0;j<n;j++){
    const a=j/n,b=(j+1)/n,skew=((j+seed)%3-1)*.017;
    poly(c,[Q(a+.018,base+.45),Q(b-.018,base+.64),Q(b-.021+skew,h-.79),Q(a+.020+skew,h-.71)],col[(j+seed)%3]);
    const beam=s.timber,wide=shop?1.35:1.11;
    trace(c,Q(a+.006,base+.24),Q(a+.008+skew,h-.35),beam,wide);
    if(!quay&&(j+seed)%2===0)trace(c,Q(a+.034,h-.98),Q(b-.027,h*.43),beam,.97);
    if(detail&&!quay)trace(c,Q(a+.05,h*.52),Q(a+.075,h*.74),'#d2be9b72',1.6);
    if(quay&&j%2===0)trace(c,Q(a+.034,h*.48),Q(b-.025,h*.48),'#5c6659ad',.98);
   }
   for(const z of [base+.44,h*.51,h-.9]){
    trace(c,Q(.004,z-.16),Q(.996,z),s.timber,z>h*.8?1.42:1.13);
    trace(c,Q(.004,z+.40),Q(.996,z+.52),'#cdb79a91',.55);
   }
   for(const t of quay?[.25,.75]:shop?[.21,.72]:[.24,.70])pane(c,Q,t,h*.61,(quay?2.4:1.55)/span,h*.19,detail);
  }
  if(door)frameDoor(c,Q,.49,Math.min(.29,(quay?5.2:shop?4.3:keep?3.65:2.8)/span),h*(quay?.74:shop?.65:.56),.32,s.timber,true);
  if(shop&&facade)trace(c,Q(.63,h*.83),Q(.87,h*.82),'#4a5a54',1.95);
 }
 const rise=districtRoof(c,v,e,P,s,seed);
 if(e.burning&&!e.fire){
  const [a,b]=P(.66,.53,rise+3);
  poly(c,[[a-3.5,b+4],[a-1.3,b-6],[a+.8,b-2.2],[a+3.8,b+4]],'#dc9852');
 }
 c.restore();
}
function drawProp(c,v,e){
 const {x,y,w,d,h}=e,Q=(a,b,z)=>raised(v,x+w*a,y+d*b,z);
 if(e.prop==='stall'){
  for(const a of [0,1])for(const b of [0,1])trace(c,Q(a,b,0),Q(a,b,h),'#493f34',1.2);
  block(c,v,box(x+1,y+1,w-2,d-2),2,['#a18262','#594638','#755944','#473d33']);
  const pal=[['#a36553','#d2ab81'],['#65807a','#c8b89c'],['#b79967','#ded1ad']][e.tone];
  for(let i=0;i<6;i++){
   const a=i/6,b=(i+1)/6;
   poly(c,[Q(a,0,h+1),Q(b,0,h+1),Q(b,1,h-1),Q(a,1,h-1)],pal[i%2]);
  }
  for(let i=0;i<3;i++)poly(c,[Q(i/3,1,h-1),Q((i+1)/3,1,h-1),Q((i+.5)/3,1,h-2.5)],pal[i%2]);
 }else{
  const pal=['#a28b69','#5d5143','#887255','#504638'];
  for(const [a,b,j] of [[0,.04,.82],[.44,.28,.67],[.1,.55,.5]])block(c,v,box(x+a*w,y+b*d,w*.40,d*.44),h*j,pal,0,true);
 }
}
function shadow(c,items){
 c.save();c.fillStyle='#19251d46';c.beginPath();
 for(const e of items){
  if(e.cut||e.kind==='stair'||e.kind==='wall-rubble'||e.kind==='gate-rubble')continue;
  const castHeight=e.kind==='house'?roofHeight(e):e.h??(e.r?e.r*1.75:0),[ox,oy]=shadowOffset(castHeight);
  if(e.kind==='tree'){const ex=e.x+ox,ey=e.y+oy;c.moveTo(ex+e.r,ey);c.ellipse(ex,ey,e.r,e.r*.7,0,0,Math.PI*2);continue;}
  const p=e.p??box(e.x,e.y,e.w,e.d),spin=orientation(p);
  const q=p.map(([x,y],i)=>[x+ox*(e.zs?e.zs[i]/castHeight:1),y+oy*(e.zs?e.zs[i]/castHeight:1)]);
  for(let i=0;i<p.length;i++){
   const j=(i+1)%p.length,a=p[i],b=p[j];
   if(spin*((b[0]-a[0])*oy-(b[1]-a[1])*ox)>=0)continue;
   const w=[a,b,q[j],q[i]];if(orientation(w)!==spin)w.reverse();
   c.moveTo(...w[0]);for(const a of w.slice(1))c.lineTo(...a);c.closePath();
  }
  c.moveTo(...q[0]);for(const a of q.slice(1))c.lineTo(...a);c.closePath();
 }
 c.fill('nonzero');c.restore();
}
const timber=['#947351','#4a382b','#71563e','#3d3528'],iron=['#959a89','#464c43','#6b7062','#333a31'];
function drawGear(c,v,e){
 const {x,y,w,d,h,gear}=e,sg=e.team==='red'?-1:1;
 const P=(a,b,z=0)=>raised(v,x+a*sg,y+b,z);
 const beam=(a,b,z,aa,bb,zz,col,width)=>trace(c,P(a,b,z),P(aa,bb,zz),col,width);
 const bound=(a,b,uw,ud)=>box(x+a-uw/2,y+b-ud/2,uw,ud);
 const deck=(w,d,ht,pal,bottom=0)=>block(c,v,bound(0,0,w,d),ht,pal,bottom,true);
 const thickness=(a,b,z,aa,bb,zz,w=3)=>{
  beam(a,b,z,aa,bb,zz,'#302f25',w+.75);beam(a,b,z,aa,bb,zz,'#806047',w);
  beam(a,b,z+.32,aa,bb,zz+.32,'#ae8b60',.53);
 };
 const sides=[-d*.47,d*.47].sort((a,b)=>groundDepth(v,x,y+a)-groundDepth(v,x,y+b)),radius=gear==='tower'?5.55:4.8;
 const wheel=(a,b)=>{
  const t0=Array.from({length:18},(_,i)=>i*Math.PI/9),disc=t0.map(t=>P(a+Math.cos(t)*radius,b,radius+Math.sin(t)*radius));
  poly(c,disc,'#68513c','#36352b');
  poly(c,t0.map(t=>P(a+Math.cos(t)*(radius-1.12),b,radius+Math.sin(t)*(radius-1.12))),'#504838','#987959');
  for(let i=0;i<8;i++){
   const t=i*Math.PI/4;
   beam(a,b,radius,a+Math.cos(t)*(radius-.82),b,radius+Math.sin(t)*(radius-.82),'#af8e61',.72);
  }
  const hub=P(a,b,radius);c.beginPath();c.ellipse(...hub,1.04,.93,0,0,Math.PI*2);c.fillStyle='#c29d70';c.fill();
 };
 c.save();if(e.destroyed)c.globalAlpha=.72;
 if(gear==='ladder'){
  const a=e.bridge?[x,y]:[x-w*.53,y],b=e.bridge||[x+w*.53,y+1],len=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
  const k=[-(b[1]-a[1])*3.3/len,(b[0]-a[0])*3.3/len];
  const L=(t,s)=>raised(v,a[0]+(b[0]-a[0])*t+k[0]*s,a[1]+(b[1]-a[1])*t+k[1]*s,2.4+(e.bridge?H-2.4:1.8)*t);
  for(const side of [-1,1]){trace(c,L(0,side),L(1,side),'#4c3a2b',2.25);trace(c,L(0,side),L(1,side),'#a4855d',1.25);}
  const steps=Math.max(4,Math.floor(len/3.6));for(let i=1;i<steps;i++)trace(c,L(i/steps,-1),L(i/steps,1),'#b49163',1.15);
  c.restore();return;
 }
 if(e.destroyed){
  for(const [a,b,uw,ud,z] of [[-w*.20,d*.19,w*.42,2.6,4],[w*.20,-d*.21,w*.34,2.9,3],[0,0,4,d*.72,2.7]])
   block(c,v,bound(a,b,uw,ud),z,timber);
  for(const side of sides)wheel(-w*.27,side);
  c.restore();return;
 }
 if(e.bridge){
  const p=strip([x,y],e.bridge,14);block(c,v,p,H,timber,H-2.6);
  for(let i=1;i<8;i++)trace(c,raised(v,...blend(p[0],p[1],i/8),H+.1),raised(v,...blend(p[3],p[2],i/8),H+.1),'#443b2e',.68);
 }
 for(const a of [-w*.32,w*.32])wheel(a,sides[0]);
 deck(w-1,d-2,7.4,timber,3.2);
 if(gear==='catapult'){
  for(const side of sides){
   thickness(-w*.43,side,7.3,w*.03,side,17,2.5);
   thickness(w*.40,side,7.3,w*.03,side,17,2.5);
   thickness(-w*.43,side,7.5,w*.42,side,7.5,2.1);
  }
  beam(w*.04,sides[0],15.5,w*.04,sides[1],15.5,'#b3a17c',2.7);
  thickness(w*.40,0,7.6,-w*.37,0,h-1,2.7);
  const basket=P(-w*.38,0,h-.5);
  c.beginPath();c.ellipse(...basket,3.2,2.1,0,0,Math.PI*2);c.fillStyle='#454438';c.fill();c.strokeStyle='#aa8c5c';c.lineWidth=.75;c.stroke();
  const stone=P(-w*.39,0,h+1.2);c.beginPath();c.ellipse(...stone,2.2,1.48,0,0,Math.PI*2);c.fillStyle='#929888';c.fill();
 }else if(gear==='ram'){
  for(const side of sides){
   for(const a of [-w*.39,w*.37])thickness(a,side,5,a,side,h-5,2.5);
   thickness(-w*.42,side,7.5,w*.39,side,h-5.5,2.1);
  }
  thickness(-w*.40,0,8.2,w*.56,0,8.2,4.15);beam(w*.45,0,8.2,w*.60,0,8.2,'#a0a79a',4.05);
  for(const side of sides){
   const roof=[P(-w*.5,0,h+2.5),P(w*.5,0,h+2.5),P(w*.52,side*1.17,h-6),P(-w*.52,side*1.17,h-6)];
   poly(c,roof,side===sides[1]?'#826d50':'#6a5d47','#40392b');
   for(let j=1;j<=5;j++){
    const l=blend(roof[0],roof[3],j/5),r=blend(roof[1],roof[2],j/5);
    trace(c,l,r,'#4e4232',.67);
    for(let k=0;k<9;k++){
     const f=(k+j%2*.37)/9;trace(c,blend(l,r,f),blend(l,r,Math.min(1,f+.055)),'#b9976394',.52);
    }
   }
  }
  beam(-w*.51,0,h+2.65,w*.51,0,h+2.65,'#bd9d6f',1);
 }else{
  deck(w-4,d-4,h-7,timber,7.4);
  for(const side of sides){
   for(let i=0;i<8;i++){
    const a=(i/8-.50)*(w-4);
    beam(a,side*.86,8,a,side*.86,h-6,'#4b3b2d72',.73);
   }
   for(const z of [9,23,36])thickness(-w*.46,side,z,w*.46,side,z,1.7);
   thickness(-w*.43,side,9,w*.43,side,h-9,2.1);
   thickness(w*.43,side,9,-w*.43,side,h-9,2.1);
  }
  deck(w,d,h,timber,h-6);
  for(const side of sides)for(const a of [-w*.39,-w*.13,w*.13,w*.39])
   thickness(a,side,h-5,a,side,h+2.7,2.2);
  const door=[P(w*.51,sides[0]*.53,h-1.4),P(w*.51,sides[1]*.53,h-1.4),P(w*.51,sides[1]*.53,h-9.2),P(w*.51,sides[0]*.53,h-9.2)];
  if(!e.bridge)poly(c,door,'#4c4435','#a6875d');
 }
 for(const a of [-w*.32,w*.32])wheel(a,sides[1]);
 c.restore();
}
const ashlar=['#a8a394','#686d64','#908d7a','#424d46'];
const capstone=['#c0b8a1','#79796b','#a7a08b','#535d51'];
function nearFaces(c,v,p,h,bottom=0,seed=0,fort=false){
 const z=p.map(a=>groundDepth(v,...a)),depth=Math.max(...z),min=Math.min(...z);
 for(let i=0;i<p.length;i++){
  const j=(i+1)%p.length;
  if((z[i]+z[j])*.5<depth-(depth-min)*.23-.02)continue;
  const a=p[i],b=p[j],span=Math.hypot(a[0]-b[0],a[1]-b[1]),Q=(t,k)=>raised(v,...blend(a,b,t),k);
  stoneCourses(c,Q,span,bottom,h,v.scale>.84,seed+i);
  if(fort)for(const z of [h*.16,h*.78,h-.45]){
   trace(c,Q(.015,z),Q(.985,z),'#4e574c',1.36);
   trace(c,Q(.015,z+.72),Q(.985,z+.72),'#c1b79e94',.78);
  }
 }
}
function fortWall(c,v,e){
 const {p,h,endMask=0}=e,cap=e.kind==='curtain',longY=e.longY===true;
 const longSides=longY?[1,3]:[0,2];
 block(c,v,p,h,[...ashlar.slice(0,3)],0,false,endMask);
 block(c,v,p,h+.38,[...capstone.slice(0,3)],h-.82,false,endMask);
 // The stone courses and stringcourse are world-height bands, so they
 // continue seamlessly through depth slices at every rotation.
 const winding=orientation(p);
 for(let i=0;i<p.length;i++){
  if((endMask&(1<<i))!==0)continue;
  const a=p[i],b=p[(i+1)%p.length];
  if(groundDepth(v,winding*(b[1]-a[1]),winding*(a[0]-b[0]))<.01)continue;
  const Q=(t,k)=>raised(v,...blend(a,b,t),k),len=Math.hypot(b[0]-a[0],b[1]-a[1]);
  // Distinct foundation course meets the ground in the same authored footprint.
  const plinthH=cap?2.3:3.0;
  const lit=winding*((b[0]-a[0])*SUN.y-(b[1]-a[1])*SUN.x)>0;
  poly(c,[Q(0,0),Q(1,0),Q(1,plinthH),Q(0,plinthH)],lit?'#858875':'#575f52');
  trace(c,Q(0,.25),Q(1,.25),'#313d318c',.77);
  trace(c,Q(0,plinthH),Q(1,plinthH),lit?'#b6ad90':'#9b9b83',.70);
  const rows=5,axis=Math.abs(b[0]-a[0])>=Math.abs(b[1]-a[1])?0:1;
  const u0=a[axis],u1=b[axis];
  for(let j=0;j<rows;j++){
   const z=(j+.15)*h/rows,hi=(j+1.15)*h/rows;
   trace(c,Q(0,z),Q(1,z),'#49554b',.60);
   if(v.scale<.83||len<3||Math.abs(u1-u0)<.1)continue;
   const lo=Math.min(u0,u1),up=Math.max(u0,u1),offset=j%2?3.7:0;
   for(let k=Math.floor(lo/8);k<=Math.ceil(up/8);k++){
    const u=k*8+offset+(Math.sin(k*9+j*4)*.8),t=(u-u0)/(u1-u0);
    if(t<=0||t>=1)continue;
    trace(c,Q(t,z+.13),Q(t+.008,Math.min(h,hi)),'#4a554974',.57);
    const tone=(k+j)%3===0?'#d7cfaa60':'#525c4d55';
    trace(c,Q(t+.035,z+1.5),Q(clamp(t+3/len,0,1),z+1.55),tone,1.13);
   }
  }
  for(const z of [h*.14,h*.81]){trace(c,Q(0,z),Q(1,z),'#4f594b',.82);trace(c,Q(0,z+.45),Q(1,z+.45),'#c6bba174',.52);}
  if(!longSides.includes(i))trace(c,Q(0,0),Q(1,0),'#4a5143',.83);
 }
 if(!cap){
  // Deck blocks read as fitted slabs rather than transverse saw cuts at tile seams.
  const a=p[0],b=p[longY?3:1],d=p[2],f=p[longY?1:3];
  const axis=longY?1:0,start=a[axis],end=b[axis],len=end-start;
  if(len>0)for(let z=Math.ceil(start/9)*9;z<end;z+=9){
   const k=(z-start)/len;
   for(const [l,u] of [[.10,.42],[.51,.90]])trace(c,raised(v,...blend(blend(a,b,k),blend(f,d,k),l),h+.39),
    raised(v,...blend(blend(a,b,k),blend(f,d,k),u),h+.39),'#77705e68',.54);
  }
 }
}
// The gate frame persists when its doors are broken. Its only ground solid
// shapes live within the existing curtain, never the opening or infantry route.
function drawGatehouse(c,v,e){
 const {x,y,w,d,p,closed,beat,damage=0}=e;
 const floor=H-1,edge=2.8;
 const wx=[x,x+w].sort((a,b)=>groundDepth(v,a,y)-groundDepth(v,b,y));
 const arch=t=>floor-10.5+9.3*Math.sin(Math.PI*t)**.68;
 const Q=(xx,t,z)=>raised(v,xx,y+t*d,z);
 const step=14;
 const curves=xx=>Array.from({length:step+1},(_,i)=>Q(xx,i/step,arch(i/step)));
 const far=curves(wx[0]),near=curves(wx[1]);
 // Recessed tunnel soffit. No solid façade is drawn below its arch.
 for(let i=0;i<step;i++)poly(c,[far[i],far[i+1],near[i+1],near[i]],i<7?'#474c40':'#5b5b4d');
 const x0=x+w*.5,hit=beat?.phase==='impact'?1-clamp(beat.age/.23,0,1):0;
 if(closed){
  const W=(t,z)=>Q(x0+hit*(.65+1.3*Math.sin(Math.PI*t))*z/26,t,z);
  for(let i=0;i<step;i++){
   const a=i/step,b=(i+1)/step;
   poly(c,[W(a,0),W(b,0),W(b,arch(b)),W(a,arch(a))],['#655142','#5b493a','#705a46'][i%3]);
   trace(c,W(a,0),W(a,arch(a)),'#352e26',i===7?1.22:.62);
  }
  for(const z of [5,12])trace(c,W(0,z),W(1,z),'#333a30',1.9);
  if(damage>.13){
   const splits=damage>.68?4:damage>.37?2:1;
   for(let i=0;i<splits;i++){
    const t=.34+i*.088,z=8.7+(i%2)*2.3,gap=.014+.027*damage;
    poly(c,[W(t-gap,z+.4),W(t,z+2.1),W(t+gap,z-.8),W(t-.006,z-2.2)],'#3e3027');
    trace(c,W(t-gap,z+.5),W(t-.006,z-2.1),'#b59a70',.7);
   }
  }
 }else if(beat?.phase==='splinter'){
  const fx=root.RiverDestructionArt,fade=clamp((.44-beat.age)/.20,0,1);
  c.save();c.globalAlpha*=fade;
  for(const side of [0,1]){
   const W=(t,z)=>raised(v,...fx.doorLeafPose(e,side,t,z));
   for(let i=0;i<7;i++){
    const gap=(i===6?.051:.005)+beat.age*.055,mid=.5+(side?1:-1)*(.47-i*.066);
    const a=mid-.031,b=mid+.031-gap,top=arch(mid)*(1-(i>3?(i%3)*.09:0));
    if(b<=a)continue;
    poly(c,[W(a,0),W(b,0),W(b,top-1.1),W(mid-gap*.49,top+.3),W(a,top-.42)],
     ['#654b39','#5b4434','#7b5e47'][i%3],'#3c3428');
    trace(c,W(a+.007,1.6),W(a+.01,top-2.5),'#a88961',.72);
   }
   for(const z of [5,12])trace(c,W(side?.62:.04,z),W(side?.956:.38,z),'#353d32',1.35);
  }
  c.restore();
 }
 for(const [i,xx] of wx.entries()){
  const light=xx===x,front=i===1,R=(t,z)=>Q(xx,t,z);
  poly(c,[...curves(xx),R(1,H+1.4),R(0,H+1.4)],light?'#92907d':'#75796a','#464e41');
  for(let j=0;j<step;j++){
   const a=j/step,b=(j+1)/step;
   poly(c,[R(a,arch(a)-.46),R(b,arch(b)-.46),R(b,arch(b)+2.8),R(a,arch(a)+2.8)],['#a69e85','#92927c','#858878'][((j*7)%11)%3],'#555c4f');
  }
  if(front&&xx!==x)for(const t of [.17,.5,.83]){
   const z=H+.8;
   trace(c,R(t-.15,z),R(t+.14,z),'#604e3d',1.35);
   trace(c,R(t-.16,z-2.7),R(t+.13,z),'#75604b',.95);
  }
 }
 block(c,v,p,H+1.65,['#82715b','#4b4b3d','#696554','#444c41'],H+.9);
 if(v.scale>.7)for(let t=1;t<16;t++){
  const f=t/16;
  trace(c,Q(x+.3,f,H+1.67),Q(x+w-.3,f,H+1.67),'#4d493d82',.55);
 }
 if(hit>0){
  const hitX=groundDepth(v,x+w,y)>groundDepth(v,x,y)?x+w-.4:x+.4;
  for(let i=0;i<5;i++){
   const t=.5+(i-2)*(.025+(1-hit)*.024),puff=Q(hitX,t,5.6+Math.sin(i*2.8)*2.5+(1-hit)*3.2);
   c.save();c.translate(...puff);c.transform(...v.billboard);c.globalAlpha*=hit*(.19+i*.027);
   c.beginPath();c.ellipse(0,0,2.5+(1-hit)*3.4,1.8+(1-hit)*2.5,.14*i,0,Math.PI*2);
   c.fillStyle=i%2?'#b8a385':'#dbc6a4';c.fill();c.restore();
  }
 }
 // The guardroom and two parapets keep the top readable, from both sides.
 for(const xx of wx)parapet(c,v,[xx,y+.8],[xx,y+d-.8],edge);
}
function draw(c,v,e){
 switch(e.kind){
 case 'wall-rubble':case 'gate-rubble':case 'house-ruin':
  root.RiverDestructionArt?.ruin(c,v,api,e);break;
 case 'wall':{
  const {x,y,w,d}=e;fortWall(c,v,e);
  if(d>w||w>=38){parapet(c,v,[x+1,y],[x+1,y+d]);parapet(c,v,[x+w-1,y],[x+w-1,y+d]);}
  else{parapet(c,v,[x,y+1],[x+w,y+1]);parapet(c,v,[x,y+d-1],[x+w,y+d-1]);}
  break;
 }
 case 'curtain':{
  fortWall(c,v,e);
  for(const [a,b] of [[e.p[0],e.p[1]],[e.p[3],e.p[2]]])
   parapet(c,v,a,b,2.1,e.h+.30,.55);
  break;
 }
 case 'gatehouse':drawGatehouse(c,v,e);break;
 case 'gate':{
  if(e.gate==='outer')break;
  const pal=['#91806a','#4d5147','#716451','#343b35'];
  block(c,v,e.p,e.h,pal);
  const i=e.d>e.w?1:2,near=sceneDepth(v,e);
  for(const f of [i,(i+2)%4]){
   const a=e.p[f],b=e.p[(f+1)%4];
   if(Math.abs((groundDepth(v,...a)+groundDepth(v,...b))*.5-near)>.01)continue;
   const Q=(t,k)=>raised(v,...blend(a,b,t),k),n=Math.max(2,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/3.4));
   poly(c,[Q(0,0),Q(1,0),Q(1,e.h),Q(0,e.h)],'#665645');
   for(let j=0;j<n;j++){
    const u=j/n,z=(j+1)/n,warm=['#806953','#725f4b','#725d45','#6c5c48'][j%4];
    poly(c,[Q(u,.07),Q(z,.07),Q(z,e.h-.09),Q(u,e.h-.09)],warm);
    trace(c,Q(u,0),Q(u,e.h),'#3e362d',.69);
    if(v.scale>.88)trace(c,Q(u+.28/n,2+j%3),Q(u+.37/n,e.h-1.7),'#b29a7390',.58);
   }
   for(const z of [4.3,11,17.4]){
    trace(c,Q(.013,z),Q(.987,z),'#333b36',2.1);
    trace(c,Q(.012,z+.82),Q(.988,z+.82),'#8b9280',.63);
    for(let j=0;j<n;j+=v.scale>.91?1:2)trace(c,Q((j+.51)/n,z-.25),Q((j+.51)/n,z+.44),'#b5a983',.75);
   }
   trace(c,Q(.5,.4),Q(.5,e.h-.15),'#332d27',1.18);
   for(const d of [.42,.58])trace(c,Q(d,8.6),Q(d,10.2),'#c6b799',1.31);
   for(const t of [.02,.98])trace(c,Q(t,0),Q(t,e.h),'#4b4d43',1.2);
  }break;
 }
 case 'tower':{
  const h=e.h,p=e.p,pal=e.keep?keepStone:stone;
  if(e.gateJamb){
   const core=p.map(a=>blend([e.x,e.y],a,.86));
   block(c,v,p,5.0,foundationPal,0,true);
   block(c,v,core,h-1.6,ashlar,4.9);
   nearFaces(c,v,core,h-1.6,5,2,true);
   const rim=p;
   block(c,v,rim,h+1.4,capstone,h-2.15);
   const inner=rim.map(a=>blend([e.x,e.y],a,.73));
   block(c,v,inner,h+1.49,['#746651','#4b4437','#564e3f'],h+1.4);
   cornice(c,v,rim,h+1.4);
   const near=sceneDepth(v,e);
   for(let i=0;i<core.length;i++){
    const a=core[i],b=core[(i+1)%core.length];
    if((groundDepth(v,...a)+groundDepth(v,...b))*.5<near-7)continue;
    pane(c,(t,k)=>raised(v,...blend(a,b,t),k),.50,h*.54,.12,h*.17,false);
   }
   break;
  }
  block(c,v,p,h,pal);
  nearFaces(c,v,p,h,0,e.keep?2:0,true);
  const near=sceneDepth(v,e);
  for(let i=0;i<p.length;i++){
   const a=p[i],b=p[(i+1)%p.length];
   if((groundDepth(v,...a)+groundDepth(v,...b))*.5<near-6)continue;
   const Q=(t,k)=>raised(v,...blend(a,b,t),k);
   pane(c,Q,.50,h*.55,.135,h*.16,false);
   if(e.keep)pane(c,Q,.50,h*.26,.11,h*.12,false);
  }
  const rim=p.map(a=>blend([e.x,e.y],a,1.04));
  block(c,v,rim,h+1.7,capstone,h-.7);
  cornice(c,v,rim,h+1.7);
  break;
 }
 case 'stair-cheeks':drawCheeks(c,v,e);break;
 case 'landing':
 case 'stair':{
  const {p,h,step}=e,foot=['#aaa28b','#616759','#85826e'];
  const from=e.kind==='stair'?Math.max(0,e.low-.6):0;
  block(c,v,p,h-.56,foot,from);
  block(c,v,p,h,['#b4ab90','#6a695b','#9b957f','#646351'],h-.74);
  const near=sceneDepth(v,e);
  for(let i=0;i<4;i++){
   const a=p[i],b=p[(i+1)%4];
   if((groundDepth(v,...a)+groundDepth(v,...b))*.5<near-.19)continue;
   const Q=(t,z)=>raised(v,...blend(a,b,t),z);
   if(e.kind==='landing'&&h>6)stoneCourses(c,Q,Math.hypot(a[0]-b[0],a[1]-b[1]),0,h-.55,v.scale>1.1,step??0);
   trace(c,Q(.025,h-.14),Q(.975,h-.14),'#cbc0a0',.57);
  }
  break;
 }
 case 'house':drawHouse(c,v,e);break;
 case 'gear':drawGear(c,v,e);break;
 case 'prop':drawProp(c,v,e);break;
 case 'tree':{
  if(e.cut)c.globalAlpha=.35;
  const r=e.r,seed=(Math.floor(e.x*13+e.y*17)&127)/127;
  const P=(dx,dy,z)=>raised(v,e.x+dx*r,e.y+dy*r,z*r);
  const bark=strip([e.x-1.58,e.y],[e.x+1.58,e.y],2.7);
  block(c,v,bark,r*(.8+seed*.21),['#96806a','#4c4438','#685741','#37372d']);
  trace(c,P(0,0,.76),P(-.29,.04,1.10),'#564b39',1.5);
  trace(c,P(.02,0,.71),P(.26,-.12,1.02),'#5f533e',1.23);
  const colors=seed>.56?['#33483e','#446151','#57725a','#72826a','#929970']:
    seed>.29?['#394b37','#486040','#5b714b','#7a885f','#a0a179']:['#414d33','#556243','#68754d','#818859','#a09e6d'];
  const leaves=[[0,0,1.33,1.06,0]];
  for(let i=0;i<15;i++){
   const a=i*2.4+seed*2.7,d=.30+((i*17+3)%11)/27;
   leaves.push([Math.cos(a)*d,Math.sin(a)*d,1.23+(i%4)*.12,.35+(i%5)*.067,i%8===0?4:1+i%3]);
  }
  for(const [x,y,z,w,t] of leaves.sort((a,b)=>a[2]+groundDepth(v,a[0],a[1])*.17-b[2]-groundDepth(v,b[0],b[1])*.17)){
   const pt=P(x,y,z);
   c.save();c.translate(...pt);c.transform(...v.billboard);
   c.beginPath();c.moveTo(w*r,0);
   for(let j=1;j<=14;j++){
    const theta=j*Math.PI/7,k=w*r*(.90+Math.sin(j*79+seed+t)*.13);
    c.lineTo(Math.cos(theta)*k,Math.sin(theta)*k*.72);
   }
   c.closePath();c.fillStyle=colors[t];c.fill();
   if(t>1&&r*v.scale>10){c.globalAlpha*=.45;c.strokeStyle=colors[Math.min(4,t+1)];c.lineWidth=.5;c.beginPath();c.ellipse(-w*r*.12,-w*r*.21,w*r*.55,w*r*.29,-.24,Math.PI,Math.PI*1.86);c.stroke();}
   c.restore();
  }
  c.globalAlpha=1;break;
 }
 }
 if(e.fracture!=null)root.RiverDestructionArt?.fracturedFace(c,v,api,e,e.fracture);
 if(e.fire)root.RiverDestructionArt?.houseFire(c,v,api,{...e,roofSpec:e.kind==='house'&&e.kit?stitchRoofSpec(e):null});
 if(e.damage>.13&&e.gate!=='outer')root.RiverDestructionArt?.cracks(c,v,api,{...e,p:e.p||box(e.x,e.y,e.w,e.d),roofHeight:e.kind==='house'?roofHeight(e):null,roofSpec:e.kit?stitchRoofSpec(e):null});
}
// Back-project a crest click to the route graph only when it lands on
// the actual western wall walk, never on the open gate or a destroyed span.
function pickWalk(map,state,view,x,y){
 const w=map.wallWalk;if(view.mode!=='battle'||!w)return null;
 const [wx,wy]=raised(view,x,y,-H);
 if(wx<w.x[0]||wx>w.x[1]||wy<w.y[0]||wy>w.y[1])return null;
 if((map.openings||[]).some(o=>wy>=o.y0&&wy<=o.y1))return null;
 if(state.foundation&&state.gates.breach<=0&&map.walls.some(r=>r.gate==='breach'&&wy>=r.y0&&wy<=r.y1))return null;
 return {x:wx,y:wy};
}
function roofCovers(view,e,u){
 if(Math.hypot(u.x-e.x-e.w/2,u.y-e.y-e.d/2)>Math.max(e.w,e.d)+45||groundDepth(view,u.x,u.y)>=sceneDepth(view,e))return false;
 const p=view.toScreen(u.x,u.y),corners=box(e.x,e.y,e.w,e.d);
 const pts=[...corners.map(([x,y])=>view.toScreen(x,y)),...corners.map(([x,y])=>view.toScreen(...raised(view,x,y,roofHeight(e))))];
 return p.x>Math.min(...pts.map(q=>q.x))&&p.x<Math.max(...pts.map(q=>q.x))&&p.y>Math.min(...pts.map(q=>q.y))&&p.y<Math.max(...pts.map(q=>q.y));
}
const api={H,raised,height,scene,draw,shadow,shadowOffset,painter,groundDepth,sceneDepth,segmentDist,pickWalk,roofCovers};
root.RiverDepth=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
