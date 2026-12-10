/* Riverbend miniatures. Reads simulation state; transforms are visual only. */
(function(root){
'use strict';
const dyes={
 blue:{ink:'#152531',cloth:'#385a77',light:'#7cabc6',trim:'#dfd3a8',lining:'#284254'},
 red:{ink:'#34232a',cloth:'#853e36',light:'#cd7f63',trim:'#efcb94',lining:'#602d32'}
};
const skin=['#ba8e66','#885d45','#634638','#d2a37f'];
const metal={base:'#aeb6ac',spec:'#e4dec9',dark:'#585f59',edge:'#303834'};
const cues=new WeakMap(),flights=new WeakMap();
function note(unit,kind,at,data){
 if(!unit||!Number.isFinite(at))return;
 if(kind==='arrowArrival'){
  const {state,...atPoint}=data;let list=flights.get(state);
  if(!list){list=[];flights.set(state,list);}
  list.push({at,...atPoint});if(list.length>80)list.splice(0,list.length-80);
  return;
 }
 if(kind==='arrowImpact'){
  if(cues.get(unit)?.shieldedFlight&&data?.unit)note(data.unit,'covered',at,{facing:data.facing});
  return;
 }
 let e=cues.get(unit);if(!e){e={};cues.set(unit,e);}e[kind]={at,...data};
}
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
function recent(e,at,span){return e&&at>=e.at&&at-e.at<span?(at-e.at)/span:null;}
function readPose(q,u,time,m={},s={time}){
 const e=cues.get(u)||{},rule=root.StoneForm,attack=u.weaponPose?.until>time?u.weaponPose:null;
 const forward=Number.isFinite(u.angle)?u.angle:q.face||0;
 const walk=(m.moving||u.onStair)&&!u.fall&&!q.rout;
 const settled=!q.brokenFormation&&(rule?.settled(s,q)??false);
 const cover=settled&&!(u.respondUntil>time)&&!(q.pullRisk>.6);
 const isFront=u.frontRank!==false;
 const bracing=Boolean(cover&&(isFront||q.formation==='square')&&rule?.brace(s,q,true));
 const shield=q.role!=='cavalry'&&q.role!=='archers'&&cover&&(u.disorder??0)<=time;
 const guard=shield?(q.formation==='testudo'?'over':q.formation==='guard'&&isFront?'up':'carry'):'carry';
 const shot=recent(e.shot,time,.135), recoil=recent(e.shot,time,.34);
 const covered=recent(e.covered,time,.20);
 const checked=recent(e.checked,time,.23);
 const hit=recent(e.hit,time,.19);
 const rally=recent(e.rally,time,.28);
 const charge=q.role==='cavalry'&&q.chargeUntil>time&&(q.chargeRun||0)>18;
 const strike=recent(e.strike,time,.19);
 const knocked=u.downUntil>time;
 const prepare=q.role==='archers'&&q.ammo>0&&q.volleyUntil>time&&!attack&&!q.rout&&!walk&&u.cd<.10&&q.contactAt>=time-.75;
 let state='ready',aim=forward,progress=0;
 if(q.rout)state='rout';
 else if(knocked)state='down';
 else if(checked!==null){state='checked';progress=checked;aim=e.checked.facing??forward;}
 else if(covered!==null&&(!e.hit||e.covered.at>=e.hit.at)&&(shot===null||e.covered.at>=e.shot.at)&&(strike===null||e.covered.at>=e.strike.at)){state='block';progress=covered;aim=e.covered.facing??forward;}
 else if(hit!==null&&(shot===null||e.hit.at>=e.shot.at)&&(strike===null||e.hit.at>=e.strike.at)||(m.hit>time&&covered===null&&shot===null&&strike===null)){state='hit';progress=hit??0;aim=e.hit?.facing??forward;}
 else if(shot!==null){state='release';progress=shot;aim=e.shot.facing??forward;}
 else if(strike!==null||attack&&q.role!=='archers'){
  state='strike';progress=strike??clamp(1-(attack.until-time)/.19);aim=e.strike?.facing??attack?.aim??forward;
 }
 else if(recoil!==null){state='recover';progress=clamp((recoil*.34-.135)/.205);aim=e.shot.facing??forward;}
 else if(prepare){state='draw';progress=clamp(1-u.cd/.10);}
 else if(rally!==null){state='rally';progress=rally;}
 else if(q.givingGround&&u.frontRank&&!q.travel){state='yield';}
 else if(bracing)state='pike';
 else if(guard!=='carry'&&!walk)state='guard';
 else if(walk)state=charge?'charge':'march';
 return {shotAt:e.shot?.at,strikeAt:e.strike?.at,coverAt:e.covered?.at,state,aim,forward,walk,progress,guard,bracing,charge,tucked:!!attack?.tucked};
}
function oval(c,x,y,rx,ry,fill){
 c.beginPath();c.ellipse(x,y,Math.max(.04,rx),Math.max(.04,ry),0,0,2*Math.PI);c.fillStyle=fill;c.fill();
}
function line(c,x,y,xx,yy,color,w){
 c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.stroke();
}
function poly(c,pts,color,edge='#282c29',w=.43){
 c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill();
 if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke();}
}
function silhouette(c,start,segments,color,edge,w=.42){
 c.beginPath();c.moveTo(...start);
 for(const [kind,...data] of segments)if(kind==='curve')c.bezierCurveTo(...data);else c.lineTo(...data);
 c.closePath();c.fillStyle=color;c.fill();
 if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke();}
}
function layeredStroke(c,a,b,outer,inside,w){
 line(c,...a,...b,outer,w);line(c,a[0]-.15,a[1]-.15,b[0]-.15,b[1]-.15,inside,w*.43);
}
function legs(c,fx,fy,stride,dy,cloth){
 const width=1.02+Math.abs(fy)*.45;
 for(const p of [-1,1]){
  const x=p*width+fx*.25,step=p*stride;
  const knee=[x+step*(.4+Math.abs(fx)*.36),-1.82+step*fy*.35-dy];
  const foot=[x+step*(.75+Math.abs(fx)*.65),.12+step*fy*.85-Math.max(0,step)*.47];
  layeredStroke(c,[x+fx*.2,-4.1],knee,'#312a27',cloth.lining,1.55);
  layeredStroke(c,knee,foot,'#262724','#735f50',1.07);
  line(c,...foot,foot[0]+fx*.84,foot[1]+fy*.43,'#211f1d',.85);
 }
}
function mount(c,q,fx,fy,stride,p,dye,leader,i){
 const x=fx*5.5,y=fy*2.55,k=Math.sin(p.progress*Math.PI)*(p.state==='checked'?1.4:0),stall=p.state==='checked';
 const coat=['#674839','#816145','#9b7654','#49443a'][(i+Number(q.team==='red'))%4];
 const light=['#a57b62','#ad8964','#c1a180','#80766b'][(i+Number(q.team==='red'))%4];
 const dark='#392c28',rear=[-x,-4.8-y],front=[x,-5+y-k];
 for(const a of [-1,1])for(const b of [-1,1]){
  const dx=-fy*.85*b,dy=fx*.50*b;
  const cx=x*a+dx,cy=-3.6+y*a+dy-k*(a>0),step=stride*(a*b)*(p.charge?2.45:1.38);
  const knee=[cx+step*.65,cy+2.1];
  const hoof=[cx+step,.6+y*a*.36-(stall&&a>0?k*.72:0)];
  layeredStroke(c,[cx,cy],knee,dark,coat,1.40);
  layeredStroke(c,knee,hoof,dark,'#84705d',1.06);
  line(c,...hoof,hoof[0]+fx*.66,hoof[1]+fy*.35,'#201e1c',1.12);
 }
 c.beginPath();c.moveTo(...rear);c.quadraticCurveTo(rear[0]-fx*3.1,rear[1]+1.1,rear[0]-fx*(3.1+stride*.8),rear[1]+3.1);
 c.lineWidth=1.09;c.strokeStyle=dark;c.stroke();
 const a=Math.atan2(y,x||.001);
 c.save();c.translate(x*.1,-4.6+y*.1-k*.24);c.rotate(a);
 silhouette(c,[-7.35,-.60],[['curve',-6.96,-3.52,-4.27,-3.12,-2.98,-2.24],
  ['curve',-1.86,-2.04,-.40,-1.96,1.07,-2.22],['curve',3.63,-3.85,6.39,-2.89,7.33,-1.42],
  ['curve',8.22,.75,6.09,2.40,4.82,2.37],['curve',2.65,3.28,-2.90,3.34,-4.60,2.09],
  ['curve',-6.40,2.08,-7.85,1.42,-7.35,-.60]],coat,dark,.63);
 silhouette(c,[-6.81,-1.05],[['curve',-4.81,-3.33,-3.65,-2.45,-2.98,-1.94],
  ['curve',-.62,-1.58,1.53,-1.64,3.30,-2.14],['curve',4.59,-2.79,6.62,-1.95,6.88,-1.19],
  ['curve',2.48,-.36,-2.56,.12,-6.81,-1.05]],light,null);
 line(c,-4.52,1.50,4.05,2.37,dark,.55);
 c.restore();
 const hx=front[0]+fx*3.2,hy=front[1]-4.4+fy*1.68;
 poly(c,[[front[0]-1.45,front[1]+1.2],[hx-.93,hy-1.3],[hx+fx*1.7+.8,hy-.8],[hx+fx*2.8+.68,hy+1.36],[hx+fx*1.2,hy+2.28],[front[0]+1.36,front[1]+1.2]],coat,dark,.53);
 line(c,hx-fx*.7,hy-.82,hx-fx*1.2,hy-2.07,dark,.91);
 line(c,hx+fx*.41,hy-.9,hx+fx*.7,hy-1.97,dark,.80);
 line(c,hx-fx*.8,hy+.28,hx+fx*1.58,hy+1.07,'#b1a389',.54);
 oval(c,hx+fx*.54,hy+.25,.33,.33,'#211b1b');
 const clothY=-6.6-k*.22;
 poly(c,[[-4.6,clothY-1],[3.6,clothY-.94],[4.18,clothY+2.72],[1.7,clothY+4.0],[-3.6,clothY+2.7]],dye.cloth,dye.ink,.54);
 silhouette(c,[-3.98,clothY+.07],[['curve',-1.78,clothY+1.05,1.04,clothY+.55,3.60,clothY+.12],
  ['line',4.02,clothY+2.56],['curve',2.30,clothY+4.36,-1.26,clothY+3.38,-3.60,clothY+2.72]],dye.lining,null);
 line(c,-3.85,clothY+2.35,2.98,clothY+2.62,dye.trim,.59);
 for(const seam of [-2.68,-1.35,1.5,2.72])line(c,seam,clothY+.37,seam*.97,clothY+2.65,dye.cloth,.31);
 if(leader)oval(c,0,clothY+1,.75,.73,dye.trim);
 return 4.10+k*.35;
}
function shield(c,x,y,fx,fy,dye,shape,enlarged){
 const w=(1.56+Math.abs(fy)*.36)*(enlarged?1.13:1),h=shape==='oval'?2.11:2.41;
 const edge=dye.trim;
 if(shape==='oval'){oval(c,x,y,w,h,'#39342f');oval(c,x-.12,y-.05,w-.16,h-.21,dye.cloth);}
 else{
  poly(c,[[x-w,y-h*.81],[x+w,y-h*.81],[x+w,y+.78],[x,y+h],[x-w,y+.91]],dye.ink,edge,.46);
  poly(c,[[x-w+.28,y-h*.71],[x+w-.27,y-h*.71],[x+w-.32,y+.64],[x,y+h-.37],[x-w+.3,y+.65]],dye.cloth,null);
 }
 if(fy<.32)line(c,x-.85,y-h*.34,x+.82,y-h*.50,dye.light,.35);
 if(dye===dyes.blue){
  line(c,x-.62,y+.44,x,y-.4,edge,.50);line(c,x,y-.4,x+.67,y+.46,edge,.5);
 }else line(c,x-.78,y-.40,x+.77,y+.42,edge,.62);
 oval(c,x,y-.1,.43,.48,metal.dark);oval(c,x-.16,y-.24,.15,.18,metal.spec);
}
function helmet(c,x,y,fx,fy,role,complex,dye,leader,skinColor,commander){
 const height=role==='archers'?1.52:1.72;
 if(role==='archers'){
  poly(c,[[x-1.67,y+.43],[x-1.25,y-1.04],[x-.32,y-1.65],[x+.93,y-1.22],[x+1.53,y-.42],[x+1.33,y+1.23],[x,y+1.05],[x-1.47,y+1.0]],dye.lining);
  if(fy>-.22)oval(c,x+fx*.56,y+.41,.70,.70,skinColor);
  line(c,x-.9,y-.94,x-.13,y-1.26,dye.light,.43);
 }else{
  const spear=role==='spears',rider=role==='cavalry',front=fy>-.34;
  const focus=fx*.39;
  // Pigmented edge and mail curtains give the two infantry helmet families different profiles.
  silhouette(c,[x-1.19,y+.12],[['curve',x-1.43,y+.54,x-1.40,y+1.18,x-.81,y+1.62],
   ['line',x+.86,y+1.61],['curve',x+1.47,y+1.19,x+1.28,y+.62,x+1.24,y+.14]],'#4e524c',metal.edge,.34);
  if(front&&!rider){oval(c,x+focus,y+.58,.92,.76,skinColor);line(c,x+focus-.45,y+.66,x+focus+.42,y+.60,'#5e4239',.24);}
  if(rider){
   poly(c,[[x-1.24,y-1.56],[x+1.04,y-1.60],[x+1.48,y-.95],[x+1.35,y+1.19],[x+.34,y+1.54],[x-1.33,y+1.21]],metal.base,metal.edge,.44);
   poly(c,[[x+.63,y-1.40],[x+1.22,y-1.13],[x+1.32,y+1.12],[x+.47,y+1.35]],metal.dark,null);
   if(front){
    line(c,x-.92+focus*.36,y-.12,x+.83+focus*.36,y-.20,'#222624',.62);
    line(c,x-.09+focus*.45,y-1.29,x-.04+focus*.45,y+1.32,metal.spec,.27);
    for(let i=0;i<3;i++)oval(c,x-.76+i*.33+focus*.53,y+.75,.09,.11,metal.edge);
   }
  }else{
   const brim=spear?2.12:1.93,crown=spear?1.88:1.51;
   silhouette(c,[x-brim,y+.31],[['curve',x-1.61,y-.04,x-1.37,y-.46,x-1.30,y-.91],
    ['curve',x-1.21,y-crown,x+.47,y-crown-.20,x+1.13,y-1.15],
    ['curve',x+1.30,y-.87,x+1.31,y-.34,x+brim,y+.26],
    ['curve',x+1.15,y+.71,x-.98,y+.63,x-brim,y+.31]],metal.base,metal.edge,.44);
   line(c,x-1.50,y+.27,x+1.47,y+.29,metal.spec,.37);
   line(c,x-.84,y-.90,x-.20,y-crown+.34,metal.spec,.48);
   if(spear)line(c,x+focus*.6,y-crown+.2,x+focus,y+.31,metal.dark,.28);
   if(front&&complex)line(c,x+focus,y+.30,x+focus+.08,y+.96,metal.base,.33);
  }
 }
 if(leader){
  const plume=fx<-.2?-1:1;
  silhouette(c,[x-.20,y-1.32],[['curve',x-.53,y-2.30,x+plume*.69,y-3.53,x+plume*1.65,y-(commander?3.75:2.87)],
   ['curve',x+plume*1.66,y-2.90,x+plume*.90,y-2.19,x+.30,y-1.46]],commander?dye.light:dye.trim,dye.ink,.36);
  line(c,x,y-1.68,x+plume*.78,y-2.77,dye.trim,.30);
  if(commander)line(c,x-1.31,y+.16,x+1.31,y+.15,dye.trim,.48);
 }
}
function bowAction(c,fx,fy,shoulderY,p,dye,skinColor){
 const live=['draw','release','recover'].includes(p.state);
 const recover=p.state==='release'?p.progress*.35:p.state==='recover'?.35+p.progress*.65:0,draw=p.state==='draw'?.46+p.progress*.54:0;
 const bx=(fx||.4)*(live?4.40-recover*2.35:2.0),by=shoulderY+(live?fy*(3.2-recover*2.8)+recover*.77:.65);
 const dx=fx*.97,dy=fy*.57;
 const top=[bx-dx*.78,by-3.53],bottom=[bx+dx*.38,by+3.02];
 const pull=[bx-dx*(.84+draw*3.85),by-dy*(.84+draw*3.85)];
 const grip=[bx+dx*.20,by];
 const wrist=[fx*(live?2.2:1.11),shoulderY+(live?fy*1.65:.22)];
 layeredStroke(c,[fx*.8,shoulderY-1.2],wrist,dye.ink,dye.light,1.16);
 layeredStroke(c,wrist,grip,'#352a28',skinColor,.92);
 if(live){
  layeredStroke(c,[-fx*.7,shoulderY-1.14],[pull[0]+fx*.14,pull[1]-recover*.9],dye.ink,dye.cloth,1.19);
  oval(c,pull[0]+fx*.14,pull[1]-recover*.9,.47,.46,skinColor);
 }
 c.beginPath();c.moveTo(...top);c.quadraticCurveTo(bx+dx*2.34,by,bottom[0],bottom[1]);
 c.strokeStyle='#412d27';c.lineWidth=.95;c.stroke();c.strokeStyle='#c49b63';c.lineWidth=.62;c.stroke();
 line(c,...top,...pull,'#dfd4ba',.28);line(c,...pull,...bottom,'#dfd4ba',.28);
 if(p.state==='draw')line(c,...pull,bx+dx*2.4,by+dy*1.6,'#b8ae91',.44);
}
function weapon(c,fx,fy,side,shoulder,p,dye,role,skinColor){
 const spear=role==='spears',horse=role==='cavalry',strike=p.state==='strike',brace=p.state==='pike',drive=p.state==='charge';
 const f=(spear||horse)?(brace||drive?9.4:strike?7.2+p.progress*3:4.1):strike?2.8+Math.sin(p.progress*Math.PI)*4.45:2.8;
 const power=p.tucked?.53:1;
 const hand=[1.45*side+fx*((strike||drive)?1.28:0),shoulder+fy*(strike?2.55:.7)+(brace?1.44:0)];
 const weaponY=(spear||horse)?(brace||drive?0:strike?.7:-6.6):(strike?Math.sin((p.progress-.3)*Math.PI)*2.55:-1.1);
 const end=[hand[0]+fx*f*power,hand[1]+fy*f*power+weaponY];
 const elbow=[side*(strike?2.24:1.62),shoulder+.61];
 layeredStroke(c,[side*1.38,shoulder-1.25],elbow,dye.ink,dye.light,1.27);
 layeredStroke(c,elbow,hand,dye.ink,skinColor,1.04);
 if(spear||horse){
  const a=[hand[0]-fx*(brace?3.5:2.0),hand[1]-fy*(brace?3.5:2.0)-(brace?0:weaponY*.38)];
  layeredStroke(c,a,end,'#4b3428','#c29762',.92);
  if(horse){
   const t=.72,flag=[a[0]+(end[0]-a[0])*t,a[1]+(end[1]-a[1])*t],drag=drive?2.9:1.7;
   poly(c,[[flag[0],flag[1]],[flag[0]-fx*drag-.72,flag[1]+1.66],[flag[0]-fx*drag*.71,flag[1]+1.03],[flag[0]-fx*drag-.93,flag[1]+.55],[flag[0]-.16,flag[1]-.17]],dye.light,dye.ink,.31);
  }
  const dx=end[0]-a[0],dy=end[1]-a[1],l=Math.hypot(dx,dy)||1,ax=dx/l,ay=dy/l;
  poly(c,[[end[0]-ay*.46,end[1]+ax*.46],[end[0]+ax*1.93,end[1]+ay*1.93],[end[0]+ay*.46,end[1]-ax*.46]],metal.spec,metal.edge,.23);
 }else{
  const dx=end[0]-hand[0],dy=end[1]-hand[1],l=Math.hypot(dx,dy)||1,ax=dx/l,ay=dy/l;
  line(c,hand[0]-ay*.65,hand[1]+ax*.65,hand[0]+ay*.65,hand[1]-ax*.65,'#c8ae75',.74);
  poly(c,[[hand[0]-ay*.43,hand[1]+ax*.43],[end[0],end[1]],[hand[0]+ay*.43,hand[1]-ax*.43]],metal.base,metal.edge,.30);
  line(c,...hand,...end,metal.spec,.34);
 }
 if(p.state==='block'&&p.progress<.40){const k=1-p.progress/.4;oval(c,-side*2.2,-6.04,1.0*k,.40*k,'#e4cda7b0');}
}
function draw(c,q,u,time,size,view,m={},s,source=u){
 const dye=q.rout?{cloth:'#77786d',light:'#a2a18f',lining:'#54594e',ink:'#282b28',trim:'#bcad8f'}:(dyes[q.team]||dyes.blue);
 const horse=q.role==='cavalry',archer=q.role==='archers',leader=u.i===0,commander=leader&&q.id==='chief',skinColor=skin[(u.i||0)%skin.length];
 const p=readPose(q,source,time,m,s||{time});
 const gate=s&&root.RiverGatehouseArt?.readCue(s,source);
 if(gate?.impact?.kind==='block'&&['block','guard','ready','pike'].includes(p.state)){p.state='block';p.progress=gate.impact.progress;}
 const step=gate?.step;
 const f=view.projectVector(Math.cos(p.aim),Math.sin(p.aim)),d=Math.hypot(f.x,f.y)||1,fx=f.x/d,fy=f.y/d;
 const march=p.walk||p.state==='rout'||p.state==='yield',phase=(m.gait||0)*Math.PI*.5;
 const pace=(step&&p.state!=='down'&&p.state!=='rout'&&p.state!=='block')?step:undefined;
 const stride=pace?Math.sin(pace.progress*Math.PI)*(pace.kind==='yield'?-.85:.95)*pace.weight
  :march?Math.sin(phase+(p.state==='rout'?(u.i||0)*.25:0)):0;
 const falling=!!u.fall;
 c.save();c.translate(u.x,u.y);c.transform(...view.billboard);c.scale(size,size);
 const dir=fx<-.16?-1:1;
 if(u.hp<=0){oval(c,.34,.18,3.75,1.36,dye.ink+'98');line(c,-1.4,.31,2,.63,dye.cloth,.94);c.restore();return;}
 const [sx,sy]=root.RiverDepth?.shadowOffset(horse?8:5)||[2.8,3.4];
 const shade=view.projectVector(sx,sy);
 if(!falling){c.save();c.translate(shade.x,shade.y);c.rotate(Math.atan2(shade.y,shade.x));
  oval(c,0,0,horse?7.5:3.95,horse?2.31:1.52,'#20282155');oval(c,-.9,-.24,horse?5.9:2.21,horse?1.64:.85,'#22282241');c.restore();}
 if(time<u.landUntil)oval(c,0,1,5.7,1.5,'#cfb78b73');
 if(leader&&p.state==='rally'){
  const k=1-p.progress;
  c.save();c.globalAlpha=.45*k;oval(c,0,.79,4.9+(1-k)*3,1.31+(1-k)*.98,dye.trim);c.restore();
 }
 const stepLift=(march?Math.abs(stride)*(horse?.72:.30):0)+(u.fallLift||u.onStair?.lift||0);
 const give=p.state==='hit'||p.state==='block'?Math.sin(Math.PI*p.progress)*(p.state==='block'?(gate?.impact?.kind==='block'?1.44:.91):1.60):0;
 c.translate(-fx*give,-stepLift-fy*give*.39);
 if(p.state==='down')c.scale(1,.56);
 if(root.RiverStitchUnits?.draw(c,q,u,p,{x:fx,y:fy},stride)){c.restore();return;}
 let ride=0;
 if(horse)ride=mount(c,q,fx,fy,stride,p,dye,leader,u.i||0);else legs(c,fx,fy,stride,give,dye);
 c.translate(0,-ride);
 const weight=p.state==='rally'?-Math.sin(p.progress*Math.PI)*.56:p.state==='yield'?.42:0;
 const lean=fx*(p.state==='charge'?1.31:p.state==='yield'?-1.17:.58),head=-10.45,top=-7.48,crouch=p.state==='block'?.27:p.state==='pike'?.45:0;
 c.translate(lean,crouch+weight);
 if(leader||archer)poly(c,[[-2.28,-7.19],[-.40,-7.04],[1.22,-4.15],[.93,-2.33],[-1.74+stride*.20,-1.77],[-3.47+stride*.24,-3.27]],dye.lining,dye.ink,.42);
 if(commander){
  silhouette(c,[-2.44,-7.06],[['curve',-1.50,-7.38,-.33,-6.34,.22,-5.13],
   ['curve',1.06,-3.51,1.03,-2.76,1.44,-1.75],['curve',-.76,-1.15,-2.91,-1.87,-3.78,-3.38],
   ['curve',-2.96,-3.79,-2.62,-5.25,-2.44,-7.06]],dye.cloth,dye.trim,.49);
 }
 if(archer){
  poly(c,[[-2.37,-6.48],[-1.11,-6.82],[-.63,-8.1],[-1.66,-8.38],[-3.20,-4.89],[-2.35,-4.40]],'#765a3d','#493e32',.44);
  for(let i=0;i<3;i++)line(c,-1.73+i*.29,-7.56,-1.35+i*.29,-8.97,'#e1c088',.35);
 }
 silhouette(c,[-2.73,top+.71],[['curve',-2.64,top-.07,-1.55,top-.33,-.82,top+.10],
  ['curve',-.28,top+.38,.38,top+.35,.97,top+.13],['curve',1.60,top-.33,2.58,top+.07,2.77,top+.71],
  ['curve',2.75,-5.99,2.13,-4.97,1.88,-4.28],['curve',2.02,-3.57,2.37,-3.24,2.09,-2.83],
  ['curve',.92,-2.45,-.97,-2.05,-2.39,-2.87],['curve',-2.39,-3.62,-1.92,-3.92,-2.06,-4.57]],dye.cloth,dye.ink,.55);
 for(const pleat of [-1.2,-.37,.72,1.53])line(c,pleat*.83,-3.98,pleat*1.09,-2.88,dye.lining,.31);
 poly(c,[[-2.4,top+.61],[-1.74,top+.22],[-1.07,-4.62],[-1.61,-3.55],[-2.03,-4.38]],dye.light,null);
 if(!archer){
  poly(c,[[-1.19,-6.78],[1.27,-6.69],[1.16,-5.01],[-.10,-4.78],[-1.12,-5.29]],metal.dark,dye.ink,.34);
  if(size>.63)for(let i=0;i<4;i++){
   const mailY=-6.55+i*.37;
   for(let j=0;j<4;j++){
    const mailX=-.88+j*.53+(i%2)*.16;
    if(fy<-.28&&j===3)continue;
    c.beginPath();c.arc(mailX,mailY,.21,.16,Math.PI*.89);c.lineWidth=.28;c.strokeStyle=i%2?metal.base:metal.spec;c.stroke();
   }
  }
  poly(c,[[-2.73,-6.62],[-2.35,-7.36],[-1.68,-7.42],[-1.32,-6.66],[-2.22,-6.32]],metal.base,metal.edge,.39);
  poly(c,[[1.48,-6.6],[1.78,-7.41],[2.39,-7.29],[2.82,-6.78],[2.36,-6.31]],metal.dark,metal.edge,.38);
 }
 line(c,-1.95,-4.23,1.87,-4.24,dye.ink,.72);
 if(leader||size>.80)oval(c,.04,-4.24,.40,.36,dye.trim);
 if(archer)bowAction(c,fx,fy,top+1.08,p,dye,skinColor);else weapon(c,fx,fy,dir,top+1.03,p,dye,q.role,skinColor);
 if(!horse&&!archer){
  const block=p.state==='block',guard=block||p.guard!=='carry',over=p.guard==='over'&&!block;
  const sx=-dir*(guard?1.40:2.05)+fx*(guard?.41:-.23),sy=over?-8.5:guard?-5.94+fy*.69:-4.61+.21*stride;
  shield(c,sx,sy,fx,fy,dye,q.role==='spears'?'oval':'kite',guard);
 }
 helmet(c,fx*.39,head,fx,fy,q.role,size>.72,dye,leader,skinColor,commander);
 c.restore();
}
const api={draw,note,readPose,arrivals:s=>(flights.get(s)||[]).filter(e=>s.time-e.at<.26)};
root.RiverAngleArt=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
