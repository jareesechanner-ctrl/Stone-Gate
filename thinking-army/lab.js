(function(root){
'use strict';
const B=root.StoneBattle,F=root.StoneForm,C=root.StoneConfig,G=root.RiverGeometry;
const DT=1/30, W=400,H=550, mid=209;
const definitions=[
 {type:'line',role:'swords',formation:'guard',name:'Ward Infantry',x:151,y:308},
 {type:'pikes',role:'spears',formation:'pike',name:'Pikes',x:144,y:242},
 {type:'bows',role:'archers',formation:'loose',name:'Longbows',x:96,y:328},
 {type:'horse',role:'cavalry',formation:'wedge',name:'Horse',x:110,y:415},
 {type:'reserve',role:'swords',formation:'line',name:'Reserve',x:77,y:375}
];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const dot=(a,b,angle)=>(b.x-a.x)*Math.cos(angle)+(b.y-a.y)*Math.sin(angle);
const norm=(x,y)=>{const d=Math.hypot(x,y)||1;return [x/d,y/d]};
const recBy=new WeakMap();
const word=t=>t==='blue'?'Cobalt':'Crimson';
function story(m,q,u,text,key,cooldown=8){
 const now=m.s.time, id=u?.id??q.id, k=id+'|'+key;
 if(now-(m.cooldowns.get(k)??-1e6)<cooldown)return;
 m.cooldowns.set(k,now);
 const row={t:+now.toFixed(2),team:q.team,squad:q.id,soldier:u?.id??null,text,key,x:u?.x??q.x,y:u?.y??q.y};
 m.events.push(row);if(u){u.history.push(row);if(u.history.length>22)u.history.shift();}
 m.counts[key]=(m.counts[key]??0)+1;
}
function name(team,d,j){
 if(team==='blue'&&d.type==='line'&&j===8)return ['Garrick','Guardian','Veteran'];
 if(team==='blue'&&d.type==='reserve'&&j===5)return ['Edwin','Ambitious','Recruit'];
 if(team==='blue'&&d.type==='bows'&&j===7)return ['Oswin','Pragmatist','Veteran'];
 const profiles=d.type==='bows'?['Measured','Pragmatist','Keen']:['Steady','Guardian','Ambitious'];
 return [word(team)+' '+d.name+' '+String(j+1).padStart(2,'0'),profiles[(j+(team==='red'?1:0))%3],j%4===0?'Veteran':j%4===1?'Recruit':'Regular'];
}
function make(seed=345011,policy='reactive'){
 const s=B.fresh(seed,'assault');
 const m={s,seed,policy,ticks:0,next:0,counts:{},events:[],cooldowns:new Map(),prior:new Map(),done:false,outcome:null};
 recBy.set(s,m);s.craft.forEach(c=>{c.enabled=false});s.nextAI=Infinity;s.mode='battle';
 s.squads=['blue','red'].flatMap(team=>definitions.map(d=>{
  const left=team==='blue',face=left?0:Math.PI,x=left?d.x:2*mid-d.x;
  const y=left?d.y:(d.type==='horse'?195:d.type==='pikes'?372:d.y-10);
  const q={id:team+'-'+d.type,name:word(team)+' '+d.name,team,type:d.type,role:d.role,x,y,z:0,n:20,node:'field',face,wanted:face,formation:d.formation,morale:100,ammo:d.role==='archers'?C.ranged.ammo:0,orders:[],path:[],travel:null,contactAt:-9,looseAt:-9,pinnedAt:-9,touched:null,moving:false,coveredUntil:0,actionUntil:0,units:[]};
  q.units=Array.from({length:20},(_,i)=>{
   const [n,trait,rank]=name(team,d,i),f=F.local(q,i,20);
   return {id:q.id+':'+i,i,name:n,trait,rank,history:[],x:x+f.forward*Math.cos(face)-f.side*Math.sin(face),y:y+f.forward*Math.sin(face)+f.side*Math.cos(face),z:0,hp:i===0?C.health.officer:C.health.soldier,angle:face,cd:.09+i*.061,disorder:0};
  });return q;
 }));
 return m;
}
const available=q=>!q.rout&&B.count(q)>0;
const direction=q=>q.team==='blue'?1:-1;
const look=(q,v)=>Math.atan2(v.y-q.y,v.x-q.x);
function issue(m,q,type,params,reason,key){
 const old=B.activeOrder?.(q)??q.orders[0];
 const same=old&&old.status!=='done'&&type===old.type&&(params.target?params.target===old.params.target:params.x!=null?Math.hypot(params.x-old.params.x,params.y-old.params.y)<13:type==='HOLD'&&Math.abs(Math.atan2(Math.sin(params.facing-old.params.facing),Math.cos(params.facing-old.params.facing)))<.35);
 if(same)return false;
 const ok=B.issueOrder(m.s,q,{type,params});
 if(ok&&reason)story(m,q,null,reason,key);
 return ok;
}
const point=(x,y,facing)=>({key:'field',x:clamp(x,43,380),y:clamp(y,120,490),facing});
const nearest=(q,others,filter=()=>true)=>others.filter(filter).sort((a,b)=>dist(q,a)-dist(q,b)||a.id.localeCompare(b.id))[0];
function orders(m){
 const s=m.s;
 for(const q of s.squads){
  if(!available(q)||q.playerUntil>s.time)continue;
  const ally=s.squads.filter(a=>a.team===q.team&&available(a));
  const seen=s.squads.filter(e=>e.team!==q.team&&available(e)&&ally.some(a=>dist(a,e)<(a.role==='archers'?170:132)&&G.reach(s,a,e,true)));
  const v=nearest(q,seen),horse=nearest(q,seen,e=>e.role==='cavalry'),line=ally.find(a=>a.type==='line'),bow=ally.find(a=>a.type==='bows');
  const side=direction(q);
  if(m.policy==='fixed'){
   if(!q.orders.length)issue(m,q,'ATTACK_MOVE',point(side>0?318:100,q.type==='horse'?q.y:305),q.name+' advances without coordinating.', 'fixed');
   continue;
  }
  if(q.morale<62&&q.morale>=12&&q.units[0].hp>0&&B.rally(s,q))story(m,q,q.units[0],q.name+' officer rallies a wavering squad.','rally',9);
  if(q.type==='bows'){
   const immediate=nearest(q,seen,e=>e.role!=='archers'&&dist(q,e)<75&&G.reach(s,q,e,false));
   if(immediate&&line){
    const tx=line.x-side*47,ty=line.y;
    if(dist(q,{x:tx,y:ty})>15)issue(m,q,'RETREAT',point(tx,ty,look(q,immediate)),q.name+' withdraws behind the infantry as '+immediate.name+' closes.','archer-cover');
    else issue(m,q,'HOLD',{facing:look(q,immediate)});
   }else if(v&&dist(q,v)<177){
    issue(m,q,'HOLD',{facing:look(q,v)});
   }else if(line&&Math.abs(q.x-(line.x-side*67))>24){issue(m,q,'MOVE',point(line.x-side*67,line.y+22));}
   else if(!q.orders.length)issue(m,q,'HOLD',{facing:q.face});
   continue;
  }
  if(q.type==='pikes'&&horse&&dist(q,horse)<125){
   const shield=bow??line??q;
   const [dx,dy]=norm(horse.x-shield.x,horse.y-shield.y),tx=shield.x+dx*28,ty=shield.y+dy*28;
   if(dist(q,horse)<47){
    B.formation(s,q,'pike');issue(m,q,'HOLD',{facing:look(q,horse)},q.name+' braces facing '+horse.name+'.','pike-brace');B.active(s,q);
   }else if(dist(q,{x:tx,y:ty})>18){issue(m,q,'MOVE',point(tx,ty,look(q,horse)),q.name+' moves between '+horse.name+' and the archers.','pike-intercept');}
   else issue(m,q,'HOLD',{facing:look(q,horse)},q.name+' holds the cavalry approach.','pike-brace');
   continue;
  }
  if(q.type==='horse'){
   const protectedBow=seen.find(e=>e.type==='bows'&&dist(q,e)<145&&!seen.some(p=>p.type==='pikes'&&dist(p,e)<57&&dist(p,q)<82));
   if(protectedBow){const ok=issue(m,q,'ATTACK',{target:protectedBow.id},q.name+' spots an open route to '+protectedBow.name+'.','horse-flank');if(ok&&dist(q,protectedBow)<108)B.active(s,q);continue;}
   if(horse&&dist(q,horse)<70){const ok=issue(m,q,'ATTACK',{target:horse.id});if(ok)B.active(s,q);continue;}
   if(!q.wide){q.wide=true;issue(m,q,'MOVE',point(mid,(side>0?446:188)),q.name+' opens on the wide lane.','horse-wide');continue;}
   if(v&&q.orders[0]?.status==='done'){
    if(v.role!=='spears')issue(m,q,'ATTACK',{target:v.id},q.name+' turns toward '+v.name+'.','horse-flank');else issue(m,q,'MOVE',point(mid+side*65,q.y+(side>0?38:-38)));
   }
   continue;
  }
  if(q.type==='reserve'&&!q.committed){
   const pressure=line&&B.clash(s,line);
   if(line&&(line.morale<72||line.brokenFormation||pressure?.engaged&&pressure.pressure>.43)||horse&&bow&&dist(horse,bow)<88){
    const danger=nearest(line??q,seen,e=>e.role!=='archers')??v;
    if(danger&&issue(m,q,'ATTACK',{target:danger.id},q.name+' commits when the line comes under pressure.','reserve'))q.committed=true;
   }else if(!q.orders.length)issue(m,q,'HOLD',{facing:q.face},q.name+' holds back as a reserve.','hold-reserve');
   continue;
  }
  if(v){issue(m,q,'ATTACK',{target:v.id});}
  else issue(m,q,'ATTACK_MOVE',point(q.type==='pikes'?mid+side*12:mid+side*26,q.type==='pikes'?q.y:306));
 }
}
function support(s,q,u,p,friends,enemies){
 const m=recBy.get(s);
 if(!m||m.policy==='fixed'||q.role==='archers'||q.role==='cavalry'||q.moving||q.formation==='pike'||q.formation==='square'||u.hp<5||u.i===0)return;
 const target=friends.filter(e=>e.q===q&&e.u!==u&&e.u.hp>0&&e.u.hp<7&&dist(u,e.u)<16)
   .map(e=>({ally:e.u,risk:enemies.find(k=>k.u.hp>0&&dist(k.u,e.u)<13&&G.reach(s,e.u,k.u,false))})).find(e=>e.risk);
 if(u.trait==='Guardian'&&target&&!q.brokenFormation){
  const [dx,dy]=norm(target.risk.u.x-target.ally.x,target.risk.u.y-target.ally.y);
  const candidate={x:target.ally.x+dx*5,y:target.ally.y+dy*5};
  if(dist(candidate,p)<13&&dist(candidate,u)>2.7){
   story(m,q,u,u.name+' steps toward an opening beside wounded '+target.ally.name+'.','protect',10);return candidate;
  }
 }
 if(u.trait==='Ambitious'&&(q.committed||q.brokenFormation)&&q.formation!=='guard'&&q.morale>40){
  const prey=enemies.find(e=>e.q.rout&&e.u.hp>0&&dist(e.u,u)>8&&dist(e.u,u)<24&&dist(e.u,p)<26&&G.reach(s,u,e.u,false));
  if(prey){
   const [dx,dy]=norm(u.x-prey.u.x,u.y-prey.u.y);
   story(m,q,u,u.name+' leaves their slot briefly to pursue a routing opponent.','pursuit',10);
   return {x:prey.u.x+dx*7,y:prey.u.y+dy*7};
  }
 }
}
function shot(s,q,u,e,friends,d,range){
 const m=recBy.get(s);if(!m||m.policy==='fixed')return -d;
 // Local sight checks already happened in the native engine; short friendly-lane check prevents firing through the screen.
 const dx=e.u.x-u.x,dy=e.u.y-u.y, dd=dx*dx+dy*dy;
 for(const f of friends){
  const w=f.u;if(w===u||w.hp<=0||w.z!==u.z)continue;
  const ax=w.x-u.x,ay=w.y-u.y,z=(ax*dx+ay*dy)/dd;
  if(z>.06&&z<.42&&Math.hypot(ax,ay)<35&&(ax-z*dx)**2+(ay-z*dy)**2<3.2**2)return null;
 }
 const guarded=e.q.formation==='guard'&&!e.q.brokenFormation&&F.settled(s,e.q)&&dot(e.u,u,e.u.angle)>d*.53;
 if(u.trait==='Pragmatist'&&guarded&&d>115&&!(s.time<q.volleyUntil))return null;
 return (guarded?-39:18)-d+(e.q.role==='cavalry'?22:0)+(u.trait==='Pragmatist'&&e.u.hp<8?17:0);
}
function holdShot(s,q,u){const m=recBy.get(s);if(m?.policy==='reactive')story(m,q,u,u.name+' holds fire: blocked lane or poor angle.','hold-shot',9);}
function fire(s,q,u,e){const m=recBy.get(s);if(m?.policy==='reactive'&&(u.name==='Oswin'||u.i===0||!u.history.some(a=>a.key==='shot')))story(m,q,u,u.name+' releases at '+e.q.name+'.','shot',10);}
root.GateWardInitiative={support,shot,holdShot,fire};
function tally(m,t){return m.s.squads.filter(q=>q.team===t).reduce((v,q)=>{for(const u of q.units){if(u.hp>0){v.alive++;if(!q.rout)v.steady++;}}return v},{alive:0,steady:0});}
function tick(m){
 if(m.done)return false;
 const s=m.s;
 if(s.time>=m.next){orders(m);m.next=s.time+.65;}
 B.step(s,DT);m.ticks++;
 for(const q of s.squads){
  const old=m.prior.get(q.id)??{rout:false,broken:false,officer:true};
  const officer=q.units[0].hp>0,broken=!!q.brokenFormation,rout=!!q.rout;
  if(!officer&&old.officer)story(m,q,null,q.name+' loses its officer.','officer',90);
  if(broken&&!old.broken)story(m,q,null,q.name+' loses formation cohesion.','break',6);
  if(!broken&&old.broken&&!rout&&B.count(q)>0)story(m,q,null,q.name+' reforms.','reform',6);
  if(rout&&!old.rout)story(m,q,null,q.name+' routes as morale gives out.','rout',90);
  for(const u of q.units){
   if(u.hp<=0&&!u.recordedFall){u.recordedFall=true;story(m,q,u,u.name+' fell.','fall',90);}
  }
  m.prior.set(q.id,{officer,broken,rout});
 }
 const a=tally(m,'blue'),b=tally(m,'red');
 if(s.time>70||!a.steady||!b.steady||s.mode==='ended'){
  m.done=true;
  m.outcome=!a.steady&&!b.steady?'Both armies broke':!a.steady?'Crimson holds the field':!b.steady?'Cobalt holds the field':'Time limit · '+(a.steady>b.steady?'Cobalt ahead':a.steady<b.steady?'Crimson ahead':'Even');
 }
 return !m.done;
}
function command(m,q,action,x,y){
 if(!q||q.team!=='blue'||!available(q)||m.done)return false;
 const type=action==='hold'?'HOLD':action==='fall'?'RETREAT':'ATTACK_MOVE';
 const args=type==='HOLD'?{facing:q.face}:type==='RETREAT'?point(q.x-70,q.y,q.face):point(x,y);
 const ok=B.issueOrder(m.s,q,{type,params:args});
 if(ok){q.playerUntil=m.s.time+8;story(m,q,null,q.name+' takes a direct player order.','player',0);}
 return ok;
}
root.ThinkingArmy={make,tick,tally,command,DT,W,H};
})(typeof window==='undefined'?globalThis:window);
