/* Player-facing concealment. This layer does not participate in damage, AI or simulation. */
(function(g){
'use strict';
const dist2=(x,y,u)=>((u.x-x)**2+(u.y-y)**2);
function sealed(s,squad,p=squad){
 if(s.playerTeam!=='blue'||squad.team===s.playerTeam||!g.StoneMap?.roomAt)return false;
 const room=g.StoneMap.roomAt(p.x,p.y,p.z||0);
 if(room==='keep')return s.gates.inner>0;
 return room==='court'&&g.RiverGeometry?!g.RiverGeometry.visible(s,squad,p):false;
}
function coverIndex(trees){
 const cells=new Map(),size=32;
 for(const t of trees||[]){
  const [x,y,r]=t;
  for(let i=Math.floor((x-r)/size);i<=Math.floor((x+r)/size);i++)
   for(let j=Math.floor((y-r)/size);j<=Math.floor((y+r)/size);j++){
    const key=i+':'+j;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(t);
   }
 }
 return (point)=>{
  if(point.z>0)return false;
  const {x,y}=point;
  return !!cells.get(Math.floor(x/size)+':'+Math.floor(y/size))?.some(([a,b,r])=>(x-a)**2+(y-b)**2<(r*.88)**2);
 };
}
function canopyHidden(s,squad,point,underCanopy){
 if(squad.team===s.playerTeam||!underCanopy?.(point))return false;
 // Positive spotting is based on a nearby living friendly, not the camera, zoom or map labels.
 return !s.squads.some(q=>q.team===s.playerTeam&&!q.rout&&!q.inBuilding&&dist2(point.x,point.y,q)<(q.scout?102:78)**2&&q.units.some(u=>u.hp>0&&dist2(point.x,point.y,u)<(q.scout?58:34)**2&&
  (!s.foundation||!g.RiverGround?.blocksSight?.(s,u,point))&&(!g.RiverGeometry||g.RiverGeometry.reach(s,u,point,true))));
}
function spotted(s,q,p,underCanopy,observe,townVisible){
 if(q.team===s.playerTeam)return true;
 if(sealed(s,q,p)||q.inBuilding&&!townVisible?.(s,q))return false;
 if(q.inBuilding)return true;
 if(canopyHidden(s,q,p,underCanopy))return false;
 return !s.foundation||!observe||observe(s,s.playerTeam,p.x,p.y,p);
}
const api={sealed,coverIndex,canopyHidden,spotted};
g.RiverRemakeVisibility=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
