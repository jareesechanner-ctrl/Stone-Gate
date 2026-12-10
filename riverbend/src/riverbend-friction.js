/* Pure local-contact readings for the fictional Riverbend simulation. */
(function(g){
'use strict';
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const norm=(x,y)=>Math.hypot(x,y);
const living=a=>a.hp>0;
const blank=()=>({front:0,flank:0,rear:0,engaged:false,pin:0,enemy:null,dx:0,dy:0,force:0,retreatThrough:false,responders:[]});
// A contact requires close living ranks in the same physical lane, not simply nearby flags.
function measure(s,q,api={}){
 const out=blank();
 if(!q||q.inBuilding||q.rout||q.routed)return out;
 const own=(q.units||[]).filter(living);
 if(!own.length)return out;
 const face=Number.isFinite(q.face)?q.face:0, fx=Math.cos(face),fy=Math.sin(face);
 const getCount=api.count||(z=>(z.units||[]).reduce((n,u)=>n+Number(living(u)),0));
 const reach=api.canReach||(()=>true), reach2=22*22;
 const byEnemy=new Map(), touched=new Map();
 let closestX=0,closestY=0,weight=0, frontal=0,lateral=0,behind=0;
 const box=own.reduce((b,u)=>[Math.min(b[0],u.x),Math.min(b[1],u.y),Math.max(b[2],u.x),Math.max(b[3],u.y)],
  [Infinity,Infinity,-Infinity,-Infinity]);
 for(const e of s.squads||[]){
  if(e===q||e.team===q.team||e.rout||e.routed||e.inBuilding||!getCount(e))continue;
  const neighbors=(e.units||[]).filter(u=>living(u)&&u.x>box[0]-22&&u.x<box[2]+22&&u.y>box[1]-22&&u.y<box[3]+22);
  if(!neighbors.length)continue;
  let score=0;
  const enemyFace=e.face??0, ex=Math.cos(enemyFace),ey=Math.sin(enemyFace);
  for(const v of neighbors){
   let near=null, best=reach2;
   for(const u of own){
    if((u.z??q.z)!==(v.z??e.z))continue;
    const x=v.x-u.x,y=v.y-u.y,d=x*x+y*y;
    if(d>=best||!reach(s,u,v,false))continue;
    near=u;best=d;
   }
   if(!near)continue;
   const d=Math.sqrt(best), x=v.x-near.x,y=v.y-near.y;
   const zx=v.x-q.x,zy=v.y-q.y, center=norm(zx,zy);
   // For an overlapped opponent, classify its whole contact from the local pair.
   const dot=center>8?(zx*fx+zy*fy)/center:d>1?(x*fx+y*fy)/d:(-ex*fx-ey*fy);
   const approach=center>5?-(zx*ex+zy*ey)/center:0;
   const pressure=(.28+.72*(1-d/22))*(e.moving&&approach>.32?1.25:1)*
    (e.role==='cavalry'&&e.moving&&approach>.4?1.23:1);
   if(dot>=.48)frontal+=pressure;
   else if(dot<=-.53)behind+=pressure;
   else lateral+=pressure;
   score+=pressure;
   closestX+=zx*pressure;closestY+=zy*pressure;weight+=pressure;
   const prev=touched.get(near)||0;touched.set(near,Math.max(prev,pressure));
  }
  if(score>0)byEnemy.set(e,score);
 }
 if(!weight)return out;
 const denom=Math.max(2.5,Math.min(9,own.length*.38));
 out.front=clamp(frontal/denom);out.flank=clamp(lateral/denom);out.rear=clamp(behind/denom);
 let power=0;
 for(const [e,p] of byEnemy)if(p>power){out.enemy=e;power=p;}
 const axis=norm(closestX,closestY),enemyAxis=out.enemy?norm(out.enemy.x-q.x,out.enemy.y-q.y):0;
 if(axis>1){out.dx=closestX/axis;out.dy=closestY/axis;}
 else if(enemyAxis>1){out.dx=(out.enemy.x-q.x)/enemyAxis;out.dy=(out.enemy.y-q.y)/enemyAxis;}
 else {out.dx=fx;out.dy=fy;}
 out.responders=[...touched.keys()].map(u=>u.i).filter(Number.isFinite).sort((a,b)=>a-b);
 out.engaged=touched.size>0;
 // Bracing needs local depth: distant soldiers on the other wing do not back these ranks.
 const leading=[...touched.keys()];
 const backed=leading.filter(u=>own.some(v=>{
  if(v===u||(u.z??q.z)!==(v.z??q.z))return false;
  const x=v.x-u.x,y=v.y-u.y,depth=-(x*out.dx+y*out.dy),span=Math.abs(x*out.dy-y*out.dx);
  return depth>=3&&depth<=17&&span<=6.5;
 })).length;
 const orderly=(api.settled?.(s,q)??!q.moving)&&!q.brokenFormation;
 const brace=orderly&&backed>=2&&(api.brace?.(s,q,out.front>.16)??(q.role==='spears'&&['pike','square'].includes(q.formation)));
 const opposed=Math.max(0,weight-[...touched.values()].reduce((n,v)=>n+v,0));
 out.force=clamp(weight/(denom*1.65));
 out.pin=clamp((frontal*.64+lateral*.94+behind*1.28+opposed*.27)/denom)*(brace?.73:1);
 out.retreatThrough=behind>Math.max(.3,frontal*.45)&&out.rear>.11;
 return out;
}
function retreat(s,q,contact,dest){
 const v=Array.isArray(dest)?{x:dest[0],y:dest[1]}:dest;
 if(!v||!q||!contact?.engaged)return {through:false,away:false,alignment:0,scale:1};
 const x=v.x-q.x,y=v.y-q.y,d=norm(x,y);
 if(!Number.isFinite(d)||d<.5)return {through:false,away:false,alignment:0,scale:1};
 const alignment=(x*contact.dx+y*contact.dy)/d;
 const pin=contact.pin||0, away=alignment<-.27&&!contact.retreatThrough;
 const through=alignment>.22&&pin>.12||alignment<-.1&&contact.retreatThrough&&contact.rear>.2;
 return {through,away,alignment,scale:through?clamp(.72-.40*pin,.34,1):away?clamp(.91-.18*pin,.72,1):clamp(.86-.26*pin,.55,1)};
}
function impact(s,q,u,opp,v,{braced=false}={}){
 if(!q||!opp||!u||!v||q.role!=='cavalry'||!q.moving||q.brokenFormation||q.travel||
    (u.z??q.z)!==(v.z??opp.z)||(q.chargeRun??0)<19)return {push:0,stagger:0};
 const x=v.x-u.x,y=v.y-u.y,d=norm(x,y);
 const angle=Number.isFinite(q.face)?q.face:0,lining=d>.5?(x*Math.cos(angle)+y*Math.sin(angle))/d:1;
 if(lining<.52)return {push:0,stagger:0};
 const buildup=clamp(((q.chargeRun??0)-17)/49), shock=buildup*(q.formation==='wedge'?1.18:1);
 return braced?{push:0,stagger:.13*shock}:{push:clamp(shock*6.4,0,7.5),stagger:clamp(shock*.58,0,.69)};
}
const exported={measure,retreat,impact};
g.RiverFriction=exported;
if(typeof module!=='undefined')module.exports=exported;
})(typeof window==='undefined'?globalThis:window);
