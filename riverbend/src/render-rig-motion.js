/* Authored Short Kings rigs, rendered from eight angles. Visual state only. */
(()=>{
 const Patrol=window.RoadPatrolAtlas,A=window.ShortKingsAtlas,L=window.ShortKingsLongswordAtlas,S=window.ShortKingsSignatures,P=window.RiverPresentation;
 const createPages=(a,optional=false)=>(a.urls||[a.url]).map(src=>{const image=new Image();image.decoding='async';if(optional)image.fetchPriority='low';image.src=src;return image;});
 const pages=createPages(A), longPages=L?createPages(L,true):[], signaturePages=S?createPages(S,true):[];
 let patrolPages=null;
 const allPages=pages.concat(longPages); // Optional signature art never stalls the base roster.
 const img={get complete(){return allPages.every(p=>p.complete);},addEventListener(...args){for(const p of allPages)p.addEventListener(...args);}};
 const roles={archers:'archers',spears:'spears',cavalry:'cavalry'};
 const clip=new WeakMap(), K=.232, TAU=2*Math.PI;
 const pagesReady=p=>p.every(i=>i.complete&&i.naturalWidth);
 const loaded=()=>pagesReady(pages);
 const wrap=t=>(t%1+1)%1;
 function frameFor(q,u,t,stride,gait,view,s,motion,allowLong=true){
  const patrol=!!(q.lightPatrol&&Patrol),long=!patrol&&allowLong&&u.longSword===true&&!!L, set=patrol?Patrol.frames[q.role==='spears'?'spears':'infantry']:long?L.frames:A.frames[roles[q.role]||(u.i===0?'officer':'infantry')];
  const p=window.RiverAngleArt.readPose(q,u,t,{moving:stride>4.2},s);
  const wallReady=shieldWallReady(s,q,u);
  const wallFront=wallReady&&shieldFront(q).includes(u);
  const paletteMove=window.FightingMoves?.last(u),age=paletteMove?t-paletteMove.at:Infinity;
  const drawing=q.role==='archers'&&(window.FieldArchers?.aimPose(u,t)||window.FightingMoves?.aimPose(u,t));
  if(drawing&&!['release','recover','block','hit','checked','down'].includes(p.state)){p.state='draw';p.progress=(t-drawing.start)/(drawing.until-drawing.start);p.aim=drawing.angle;}
  const authored=p.state!=='ready'&&!['march','charge','rout','yield','guard','pike'].includes(p.state);
  const pAng=authored?p.aim:motion?.angle??p.aim;
  let k=clip.get(u);
  if(!k||k.seen>t){k={};clip.set(u,k);}
  if(wallFront)k.wallSince??=t===0?-.14:t;
  else delete k.wallSince;
  k.seen=t;
  // The battle publishes an actual strike, release or cover event. Continue
  // the matching visible recovery after the short engine cue has expired.
  if(p.state==='strike'){
   const at=(p.strikeAt<=t&&t-p.strikeAt<.19)?p.strikeAt:t-.19*p.progress;
   if(k.attackAt===undefined||at>k.attackAt+.08){k.attackAt=at;k.attackAim=pAng;}
  }
  if(p.state==='block'){
   const at=p.coverAt??t-.20*p.progress;
   if(k.blockAt===undefined||at>k.blockAt+.08){k.blockAt=at;k.blockAim=pAng;}
  }
  const attackAge=t-(k.attackAt??-Infinity), blockAge=t-(k.blockAt??-Infinity);
  let key='idle',phase=0,angle=pAng,contact=p.state,locked=false,special=false;
  const hurt=p.state==='hit',resumeFacing=(motion?.angle??p.forward??u.angle??q.face??0);
  const canSpecial=!!S&&pagesReady(signaturePages);
  const down=u.hp<=0||u.fall||p.state==='down';
  const bashAge=t-(u.bashAt??-Infinity);
  if(down)k.downSince??=t;else delete k.downSince;
  if(long&&!down){
   const parry=blockAge>=0&&blockAge<.27&&blockAge<=attackAge;
   const attack=attackAge>=0&&attackAge<.37&&attackAge<blockAge;
   const thrust=paletteMove?.id==='long-thrust'||paletteMove?.id==='command-thrust'||paletteMove?.id==='thrust';
   const nearing=q.clashSpacing&&u.localFacing?.hp>0&&u.cd<=.19&&Math.hypot(u.x-u.localFacing.x,u.y-u.localFacing.y)<13;
   const lastStand=canSpecial&&u.heroEvent?.key==='hero:last-stand'&&Math.abs((u.heroEvent.t??-9)-(k.attackAt??-99))<=.006;
   if(hurt){key='guard';angle=resumeFacing;}
   else if(parry){
    special=canSpecial;key=special?'crescent':'parry';
    phase=special?Math.min(8,6+Math.floor(blockAge/.092)):Math.min(set.parry.length-1,1+Math.floor(blockAge/.053));
    angle=k.blockAim;contact='block';
   }else if(attack){
    special=lastStand;key=special?'comet':thrust?'thrust':'cut';
    phase=special?Math.min(8,3+Math.floor(attackAge/.071)):Math.min(set[key].length-1,3+Math.floor(attackAge/.091));
    angle=k.attackAim;contact='strike';
   }else if(nearing){
    key=thrust?'thrust':'cut';phase=Math.min(2,Math.max(0,Math.floor((.19-u.cd)/.062)));
    angle=Math.atan2(u.localFacing.y-u.y,u.localFacing.x-u.x);contact='prepare';
   }else if(stride>4.2){
    key='walk';phase=Math.floor(wrap(gait/TAU)*set.walk.length);
   }else if(paletteMove?.id==='long-parry'&&age<.25){
    key='parry';phase=Math.min(set.parry.length-1,Math.max(0,1+Math.floor(age/.05)));
   }else if(p.guard==='up'||wallReady||p.state==='guard'){
    key='guard';
   }
  }else if(!down){
   if(q.role==='swords'&&set.wall&&bashAge>=0&&bashAge<.38){key='wall';phase=2;angle=u.bashFacing;contact='bash';locked=true;}
   else if(hurt){key=q.role==='archers'?'idle':'guard';angle=resumeFacing;}
   else if(q.role==='archers'&&['draw','release','recover'].includes(p.state)){
    key='attack';
    // Frames 0-2 still have the arrow nocked. A native shot removes it in frame 3.
    const shotAge=t-(p.shotAt??-Infinity);
    phase=p.state==='draw'?Math.min(2,Math.floor(Math.max(0,p.progress)*3)):
     shotAge>=0&&Number.isFinite(shotAge)?shotAge<.075?3:shotAge<.185?4:5:p.state==='release'?3:5;
   }else if(q.role!=='archers'&&attackAge>=0&&attackAge<.36&&attackAge<blockAge){
    key='attack';angle=k.attackAim;contact='strike';
    phase=q.clashSpacing?Math.min(set.attack.length-1,3+Math.floor(attackAge/.11)):Math.min(set.attack.length-1,Math.floor((attackAge/.36)*set.attack.length));
   }else if(q.role!=='archers'&&blockAge>=0&&blockAge<.25){
    key=wallFront?'wall':q.role==='cavalry'&&set.brace?'brace':'guard';angle=wallFront?q.face:k.blockAim;contact='block';
    locked=wallFront;
    phase=wallFront?2:key==='brace'?Math.min(set.brace.length-1,Math.floor(blockAge/.25*set.brace.length)):0;
   }else if(paletteMove?.id==='command-rally'&&age<.38){
    key='attack';phase=age<.17?1:0;contact='rally';
   }else if(paletteMove?.id==='wheel'&&age<1.55&&stride>4.2&&set.wheel){
    key='wheel';phase=Math.min(set.wheel.length-1,Math.max(0,Math.floor(age/1.55*set.wheel.length)));
   }else if(q.role==='cavalry'&&set.lean&&stride>4.2&&(p.charge||q.clashSpacing&&u.localFacing?.hp>0)){
    key='lean';phase=Math.floor(wrap(gait/TAU)*set.lean.length);
   }else if(wallReady&&stride<4.2&&['ready','guard'].includes(p.state)){
    // Lock to the shared frontage, not the last local target. Back rank keeps the
    // sword down but doesn't add a fake second wall. Confirmed strikes still render.
    key='wall';angle=q.face;
    phase=wallFront?Math.min(2,Math.floor((t-k.wallSince+1e-6)/.066)):0;
    locked=phase===2;
   }else if(q.clashSpacing&&u.localFacing?.hp>0&&u.cd<=.19&&Math.hypot(u.x-u.localFacing.x,u.y-u.localFacing.y)<13.0){
    key='attack';phase=Math.min(2,Math.max(0,Math.floor((.19-u.cd)/.062)));
    contact='prepare';angle=Math.atan2(u.localFacing.y-u.y,u.localFacing.x-u.x);
   }else if(['guard','block','pike'].includes(p.state)||p.guard==='up'&&stride<4.2){
    key='guard';
   }else if(stride>4.2){
    key='walk';phase=Math.floor(wrap(gait/TAU)*set.walk.length);
   }
  }
  if(!long&&set.pikeReady){
   if(down){key='pikeReady';phase=0;}
   else if(hurt){key='pikeReady';phase=0;}
   else if(blockAge>=0&&blockAge<.25&&blockAge<=attackAge){
    key='pikeParry';angle=k.blockAim;contact='block';
    phase=Math.min(3,Math.floor(blockAge/.063));
   }else if(attackAge>=0&&attackAge<.39&&attackAge<blockAge){
    key='pikeJab';angle=k.attackAim;contact='strike';
    phase=attackAge<.10?3:attackAge<.23?4:5;
   }else if(p.bracing&&stride<4.2||paletteMove?.id==='pike-brace'&&age<.6&&stride<4.2){
    key='pikeBrace';phase=0;
   }else if(contact==='prepare'){
    key='pikeJab';phase=Math.min(2,Math.max(0,Math.floor((.19-u.cd)/.062)));
   }else if(stride>4.2){
    key='pikeWalk';phase=Math.floor(wrap(gait/TAU)*set.pikeWalk.length);
   }else if(p.state==='guard'||p.guard==='up'||paletteMove?.id==='pike-reset'&&age<.5){
    key='pikeParry';phase=2;
   }else{
    key='pikeReady';phase=0;
   }
  }
  if(['walk','pikeWalk','wheel','lean'].includes(key)&&Number.isFinite(motion?.heading)&&!q.contactRead?.engaged&&!u.localFacing?.hp&&!q.givingGround&&q.moving&&!q.travel&&!q.rout&&!(q.coveredUntil>s.time)){
   angle=motion.heading;
  }
  const stable=k.heading===view.heading&&k.key===key&&!['prepare','strike','release','block'].includes(contact);
  const dir=P.direction(angle,view,stable?k.dir:undefined);
  k.dir=dir;k.heading=view.heading;k.key=key;
  return {index:(special?S.frames:set)[key][phase][dir][patrol?(u.i+(q.role==='spears'?1:0))%2:q.team==='blue'?1:0], key, phase, angle, dir, contact, down, downSince:k.downSince, locked, bashAge, blockAge, attackAt:k.attackAt, move:paletteMove?.id,moveAge:age,long,special,hitProgress:hurt?p.progress:null,hitFacing:hurt?p.aim:null,patrol};
 }
 function draw(ctx,q,u,x,y,t,stride,gait,view,s,motion){
  if(!pagesReady(pages))return false;
  if(q.lightPatrol){
   if(!Patrol)return false;
   patrolPages??=createPages(Patrol);
   if(!pagesReady(patrolPages))return false;
  }
  const f=frameFor(q,u,t,stride,gait,view,s,motion,pagesReady(longPages)),horse=q.role==='cavalry',v=view.projectVector(Math.cos(f.angle),Math.sin(f.angle));
  ctx.save();ctx.translate(x,y);ctx.transform(...view.billboard);
  if(!f.down){
   ctx.fillStyle='#151f1a71';ctx.beginPath();
   ctx.ellipse(.9,1.4,horse?6.5:4.6,1.65,0,0,TAU);ctx.fill();
   ctx.strokeStyle=q.team==='blue'?'#79ace1':'#db786b';ctx.lineWidth=u.i===0?1.06:.56;
   ctx.beginPath();ctx.ellipse(0,1.0,horse?6:4.6,1.65,0,0,TAU);ctx.stroke();
  }else{
   const fall=u.history?.findLast(e=>e.key==='fall'), start=fall?.t??f.downSince??t,progress=Math.min(1,Math.max(0,(t-start)/.39));
   const lean=progress*progress*(3-2*progress);
   // Keep the fall readable; let older bodies recede instead of masking the living ranks.
   const age=t-start; if(age>5.5)return ctx.restore(),true;
   ctx.rotate((u.i%2?1:-1)*1.26*lean);ctx.scale(1-.33*lean,1-.38*lean);ctx.globalAlpha=(1-.25*lean)*Math.min(1,Math.max(0,(5.5-age)/3.4));
  }
  if(!f.down&&f.hitProgress!==null){
   const p=Math.sin(Math.PI*Math.min(1,(f.hitProgress+.12)/1.12));
   const a=Number.isFinite(f.hitFacing)?f.hitFacing:f.angle;
   const d=view.projectVector(Math.cos(a),Math.sin(a));
   // Recoil the painted body, never the soldier's simulation position.
   ctx.translate(-d.x*1.8*p,-d.y*1.15*p);
   ctx.rotate(-d.x*.10*p);
  }
  if(f.contact==='bash'){const beat=Math.sin(Math.PI*f.bashAge/.38);ctx.translate(v.x*2.1*beat,v.y*1.3*beat);ctx.rotate(v.x*.09*beat);}
  if(f.contact==='block'&&Number.isFinite(f.blockAge)&&f.blockAge<.17){
   ctx.rotate(-Math.max(-1,Math.min(1,v.x))*.11*Math.sin(Math.PI*f.blockAge/.17));
  }
  if(f.contact==='strike'&&f.moveAge<.40){
   const beat=Math.sin(Math.min(1,f.moveAge/.36)*Math.PI);
   if(['thrust','command-thrust','pike-jab','lance'].includes(f.move))ctx.translate(v.x*beat*1.5,v.y*beat*1.25);
   else if(['cut','command-cut'].includes(f.move))ctx.rotate((u.i%2?1:-1)*beat*.10);
  }
  const a=f.patrol?Patrol:f.special?S:f.long?L:A,sprites=f.patrol?patrolPages:f.special?signaturePages:f.long?longPages:pages;
  const scale=horse?K*1.28:K,dw=a.width*scale,dh=a.height*scale;
  const row=Math.floor(f.index/a.columns),pageRows=a.pageRows??Math.max(1,row+1),tw=a.tileW??a.width,th=a.tileH??a.height;
  ctx.drawImage(sprites[Math.floor(row/pageRows)],f.index%a.columns*tw,(row%pageRows)*th,tw,th,-dw*.5,-a.foot*scale,dw,dh);
  ctx.restore();return true;
 }
 function shieldWallReady(s,q,u){
  return q.role==='swords'&&q.formation==='guard'&&!q.brokenFormation&&!q.moving&&
   window.StoneForm.settled(s,q)&&u.hp>0&&!u.fall&&!u.onStair&&
   !(s.time<u.disorder)&&!(s.time<u.downUntil)&&!(s.time<u.respondUntil)&&!(q.pullRisk>.6);
 }
 const frontCache=new WeakMap();
 function shieldFront(q){
  const t=frontCache.get(q);if(t)return t;
  const fx=Math.cos(q.face),fy=Math.sin(q.face),living=q.units.filter(u=>u.hp>0&&!u.fall);
  if(!living.length)return living;
  const edge=Math.max(...living.map(u=>u.x*fx+u.y*fy));
  const front=living.filter(u=>!u.longSword&&edge-(u.x*fx+u.y*fy)<5.2);
  frontCache.set(q,front);return front;
 }
 function clearRoster(s){for(const q of s.squads)frontCache.delete(q);}
 window.RigMotion={draw,ready:img,loaded,frameFor,shieldFront,clearRoster};
})();
