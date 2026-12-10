/* Riverbend's terrain illustrations, authored in ground coordinates, not camera space. */
(function(g){
'use strict';
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
function hash(x,y,seed=0){
 let a=Math.imul(x+71,1597334677)^Math.imul(y+19,789221)^Math.imul(seed+1,133334999);
 a=Math.imul(a^(a>>>15),2246822519);return ((a^(a>>>13))>>>0)/4294967295;
}
function noise(x,y,n,seed){
 const a=Math.floor(x/n),b=Math.floor(y/n),u=ease(x/n-a),v=ease(y/n-b);
 return mix(mix(hash(a,b,seed),hash(a+1,b,seed),u),mix(hash(a,b+1,seed),hash(a+1,b+1,seed),u),v);
}
function inside(x,y,p){
 let hit=false;
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const a=p[i],b=p[j];
  if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;
 }
 return hit;
}
function paths(map){
 const q=keys=>keys.map(k=>map.nodes[k]);
 return [
  {p:[[0,425],[130,429],...q(['field','lg','gw','hold','yard','courtS','quay','bend','ramp','ig','inner'])],width:38,kind:'cart'},
  {p:[[218,423],[267,376],[305,278],map.nodes.ln],width:18,kind:'track'},
  {p:[[173,423],[229,484],[286,512],map.nodes.ls],width:20,kind:'track'},
  {p:q(map.footRoad),width:15,kind:'lane'},
  {p:q(['nd','hold','sd']),width:17,kind:'lane'},
  {p:q(['alley','courtN','courtS']),width:16,kind:'lane'},
  {p:q(['courtS','mill','bridge','dock','quay']),width:17,kind:'wharf'},
  {p:q(['ig','inner','keep','sideWard','stairTop']),width:21,kind:'paving'},
  ...(map.district?.roads||[]).map(r=>({p:q(r.keys),width:r.width,kind:r.foot?'lane':'cart'}))
 ];
}
function index(paths){
 const cells=new Map(),size=48;
 for(const {p,width,kind} of paths)for(let i=1;i<p.length;i++){
  const [x,y]=p[i-1],dx=p[i][0]-x,dy=p[i][1]-y,l=Math.hypot(dx,dy);
  if(!l)continue;
  const w=width*.5,r=w+13,s={x,y,dx,dy,l,w,kind};
  for(let a=Math.floor((Math.min(x,x+dx)-r)/size);a<=Math.floor((Math.max(x,x+dx)+r)/size);a++)
   for(let b=Math.floor((Math.min(y,y+dy)-r)/size);b<=Math.floor((Math.max(y,y+dy)+r)/size);b++){
    const k=a+':'+b;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(s);
   }
 }
 return (x,y)=>cells.get(Math.floor(x/size)+':'+Math.floor(y/size))||[];
}
function roadAt(x,y,near){
 let best=null;
 for(const s of near){
  const rx=x-s.x,ry=y-s.y,t=clamp((rx*s.dx+ry*s.dy)/(s.l*s.l));
  const d=Math.hypot(rx-t*s.dx,ry-t*s.dy),score=d/(s.w+3);
  if(score>2.1||best&&best.score<=score)continue;
  best={d,score,width:s.w,kind:s.kind,side:(rx*-s.dy+ry*s.dx)/s.l,along:t*s.l};
 }
 return best;
}
const gateRadius=(x,y,m)=>{
 const door=m.openings[0],center=(door.y0+door.y1)*.5;
 return (1-ease((Math.abs(y-center)-15)/11))*ease((x-(door.x0-15))/31)*(1-ease((x-535)/73));
};
function context(map){
 const P=paths(map),close=index(P),ward=[[584,93],[793,91],[792,241],[747,250],[602,250],[586,226]];
 return {map,close,ward};
}
function sample(x,y,ctx){
 const {map,close,ward}=ctx,road=roadAt(x,y,close(x,y)),insideWall=x>453&&inside(x,y,map.curtain);
 const greens=map.district?.green,trade=map.district?.square;
 const green=greens?.length&&inside(x,y,greens);
 const wharf=insideWall&&x>759&&y>292&&!green;
 const patch=noise(x,y,43,16),small=noise(x,y,10,26),fleck=noise(x,y,2,52);
 let grass=(insideWall&&!green?.30:.82)+patch*.29+small*.15;
 if(wharf)grass-=.11;
 const footprint=x>438&&x<625&&y>350&&y<506?map.marketPaving:null;
 const edge=footprint?.length?Math.sqrt(Math.min(...footprint.map(([ax,ay],i)=>{
  const [bx,by]=footprint[(i+1)%footprint.length],dx=bx-ax,dy=by-ay;
  const t=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy));return (x-ax-t*dx)**2+(y-ay-t*dy)**2;
 }))):Infinity;
 const plaza=footprint?.length?(inside(x,y,footprint)?.66+.30*ease(edge/19):.66*(1-ease(edge/13))):
  map.marketPaving?0:1-ease((Math.hypot((x-528)*.96,(y-423)*1.13)-36)/26);
 const gate=gateRadius(x,y,map);
 const plazaStone=Math.max(plaza,gate,inside(x,y,ward)?(.84+small*.16):0,trade?.length&&inside(x,y,trade)?.58+small*.20:0);
 let wear=0,pavers=plazaStone;
 if(road){
  const irregular=(small-.48)*7+(fleck-.5)*2;
  const core=1-ease((road.d-road.width*.56-irregular)/(road.width*.47+5));
  wear=core;
  if(road.kind==='paving')pavers=Math.max(pavers,core*.72);
  else if(road.kind==='lane'||road.kind==='wharf')pavers=Math.max(pavers,core*(small*.3+.10));
  grass*=1-core*.89;
 }
 return {grass:clamp(grass),wear:clamp(wear),stone:clamp(pavers),road,small,patch,fleck,wharf,insideWall};
}
let cached;
function paint(c,ctx){
 const map=ctx.map,W=map.size.width,H=map.size.height;
 if(cached){c.drawImage(cached,0,0);return;}
 const surface=document.createElement('canvas');surface.width=W;surface.height=H;
 const c1=surface.getContext('2d'),buf=c1.createImageData(W,H);
 const green=[109,115,76],shade=[57,76,62],soil=[132,115,88],packed=[151,129,96],stone=[115,110,90];
 const forest=(x,y)=>Math.max(0,1-Math.hypot((x-120)/230,(y-110)/173),1-Math.hypot((x-45)/145,(y-550)/160));
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const a=sample(x,y,ctx),i=(x+y*W)*4,land=forest(x,y)*.46+(.55-a.patch)*.29;
  const rut=a.road&&a.road.kind==='cart'&&a.stone<.4?
   Math.max(0,1-Math.abs(Math.abs(a.road.side+Math.sin(x*.04+y*.057)*1.35)-a.road.width*.43)/1.72)*a.wear:0;
  const rough=(a.patch-.5)*18+(a.small-.5)*14+(a.fleck-.5)*9+(hash(x,y,17)-.5)*3;
  for(let j=0;j<3;j++){
   let n=mix(soil[j],mix(green[j],shade[j],clamp(land)),a.grass);
   n=mix(n,packed[j],a.wear*.66);n=mix(n,stone[j],a.stone*.76);
   buf.data[i+j]=n+rough-rut*(10+5*a.small)-(a.wharf?3:0);
  }
  buf.data[i+3]=255;
 }
 c1.putImageData(buf,0,0);cached=surface;c.drawImage(surface,0,0);
}
const palette=['#a29b84','#8f8973','#b0a58a','#aca28d','#938c76','#b7ad92','#99917e','#a1957d'];
function details(c,ctx){
 const {map}=ctx,W=map.size.width,H=map.size.height;
 // Hand-cut setts. Low contrast keeps formations readable on the square.
 for(let y=88,row=0;y<784;y+=4.6,row++)for(let col=0;col<173;col++){
  const x=col*6.5+(row%2)*3.25+hash(col,row,22)*1.6;if(x<405||x>925)continue;
  const yy=y+hash(col,row,23)*1.2,amt=sample(x,yy,ctx).stone;
  const r=hash(col,row,24);if(amt<.19||r>amt*.92)continue;
  const w=4.0+hash(col,row,29)*2.35,h=2.8+hash(col,row,30)*1.22;
  c.globalAlpha=.45+amt*.47;c.fillStyle=palette[Math.floor(hash(row,col,72)*palette.length)];
  c.beginPath();c.moveTo(x+.5,yy);c.lineTo(x+w-.5,yy-.15);c.lineTo(x+w+.2,yy+.73);
  c.lineTo(x+w-.25,yy+h);c.lineTo(x+.62,yy+h+.13);c.lineTo(x-.3,yy+h*.65);c.closePath();c.fill();
  c.strokeStyle='#2e302535';c.lineWidth=.42;c.stroke();
  if(r<.5){c.beginPath();c.moveTo(x+.75,yy+.38);c.lineTo(x+w-.7,yy+.29);c.strokeStyle='#ddd5af3b';c.stroke();}
 }
 c.globalAlpha=1;
 // Small ground marks in clusters rather than uniform confetti. Never new blockers.
 for(let i=0;i<10000;i++){
  const x=hash(i,12,5)*W,y=hash(i,35,6)*H,a=sample(x,y,ctx),r=hash(i,22,7);
  if(a.stone>.72||a.wear>.73&&r>.13||a.patch<.43||r>a.small*.83)continue;
  const width=.36+hash(i,37,18)*2.1,len=1.0+hash(i,91,3)*2.7;
  c.strokeStyle=a.wear>.34?(i%2?'#a8987640':'#685b473b'):(i%3?'#87875e63':'#46563e87');
  c.lineWidth=width*.45;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+width*.76,y-len*.4,x+width,y-len);c.stroke();
  if(a.grass>.75&&i%13===0){c.fillStyle='#b4ac7863';c.fillRect(x+.6,y-len,1,.8);}
 }
}
const api={paths,context,sample,paint,details};
g.RiverTerrainRedesign=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
