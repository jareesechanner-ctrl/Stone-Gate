/* Experimental autonomous battle moves. Personality chooses intent; the battle
   engine owns clearance, hit tests, casualties and morale. */
(function(root){
'use strict';
const kit={
 swords:[['thrust','Straight thrust'],['cut','Broad cut'],['shield','Shield catch']],
 spears:[['pike-jab','Pike jab'],['pike-brace','Pike brace'],['pike-reset','Give ground and reset'],['pike-parry','Cross-pike parry']],
 archers:[['quick','Quick shot'],['aimed','Aimed shot'],['bow-step','Shoot and step back']],
 cavalry:[['lance','Lowered lance'],['mounted-shield','Mounted shield catch'],['wheel','Pass and wheel']],
 commander:[['command-thrust','Leading thrust'],['command-cut','Sweeping cut'],['command-counter','Shield and counter'],['command-rally','Rally the line'],['command-withdraw','Order a withdrawal']]
};
const labels=Object.assign(Object.fromEntries(Object.values(kit).flat()),{'long-thrust':'Longsword thrust','long-cut':'Longsword cut','long-parry':'Longsword parry'});
function role(q,u){return q.type==='line'&&q.role==='swords'&&u.i===0?'commander':q.role;}
const state=new WeakMap();
function get(u){let r=state.get(u);if(!r){r={count:0,lastGuard:-30};state.set(u,r);}return r;}
const bold=t=>t==='Ambitious'||t==='Keen';
const cautious=t=>t==='Guardian'||t==='Measured'||t==='Pragmatist';
function roll(u,r,seed=0){let h=(seed|0)^((u.i+1)*2654435761)^((r.count+1)*2246822519);for(const c of u.id??'')h=Math.imul(h^c.charCodeAt(0),16777619);h=(h^h>>>16)>>>0;return h/4294967296;}
function attack(q,u,o={}){
 const r=get(u),person=u.trait,d=o.distance??0,t=o.time??0,p=roll(u,r,o.seed);
 if(role(q,u)==='commander'){
  if(t-r.lastGuard<1.35)return 'command-counter';
  return p<(bold(person)?.31:cautious(person)?.68:.52)?'command-thrust':'command-cut';
 }
 if(q.role==='swords')return p<(bold(person)?.26:cautious(person)?.72:.51)?'thrust':'cut';
 if(q.role==='spears'){
  if(o.enemyRole==='cavalry'&&(q.formation==='pike'||cautious(person)))return 'pike-brace';
  if(d<9.5&&(u.hp<10||cautious(person)&&p<.50))return 'pike-reset';
  return 'pike-jab';
 }
 if(q.role==='archers'){
  if(d<78&&o.enemyRole!=='archers'&&(cautious(person)||p<.42))return 'bow-step';
  if(d>=115||d>=70&&(cautious(person)?p<.75:p<.34))return 'aimed';
  return 'quick';
 }
 if(q.role==='cavalry'){
  if(o.clear&&(bold(person)?p<.80:cautious(person)?p<.27:p<.52))return 'wheel';
  return 'lance';
 }
 return null;
}
function guard(q,u,t,seed){
 const r=get(u),type=role(q,u);
 const id=u.longSword?'long-parry':type==='commander'?'command-counter':type==='swords'?'shield':type==='cavalry'?'mounted-shield':type==='spears'?'pike-parry':null;
 if(!id||t-r.lastGuard<1.0)return null;
 const p=roll(u,r,seed^Math.floor(t*7));
 return (cautious(u.trait)?p<.69:bold(u.trait)?p<.32:p<.51)?id:null;
}
function set(u,id,t,via){
 if(!id||!labels[id])return;
 const r=get(u);r.count++;r.last={id,title:labels[id],at:t,via};
 if(via==='guard')r.lastGuard=t;return r.last;
}
const last=u=>state.get(u)?.last??null;
function drawPlan(u,v,t){
 const r=get(u);
 if(r.aim&&r.aim.target===v&&t<=r.aim.until+.75){
  if(t<r.aim.until)return r.aim;
  r.aim=null;return null;
 }
 r.aim={target:v,start:t,until:t+.20,angle:Math.atan2(v.y-u.y,v.x-u.x)};
 return r.aim;
}
const aimPose=(u,t)=>{const v=state.get(u)?.aim;return v&&v.target.hp>0&&v.start<=t&&t<v.until?v:null;};

const recovery={'long-thrust':1.02,'long-cut':1.18,thrust:.92,cut:1.09,'command-thrust':.92,'command-cut':1.08,'command-counter':.85,'pike-jab':.95,'pike-brace':1.10,'pike-reset':1.08,quick:.81,aimed:1.21,'bow-step':1.05,lance:1,wheel:1.19};
function gap(s,q,u,v,spaced=false){
 const G=root.RiverGeometry;
 const d=Math.hypot(v.x-u.x,v.y-u.y)||1,fx=(v.x-u.x)/d,fy=(v.y-u.y)/d;
 const sign=(u.i%2?1:-1)*(q.team==='blue'?1:-1);
 for(const turn of spaced?[1]:[sign,-sign]){
  const near=spaced?7.5:12, far=spaced?8.5:14;
  const p=[{x:u.x-fy*turn*near+fx*5,y:u.y+fx*turn*near+fy*5},
           {x:v.x-fy*turn*far+fx*11,y:v.y+fx*turn*far+fy*11}];
  if(p.every(a=>!G?.obstructed(s,q,a.x,a.y)&&s.squads.every(g=>g.units.every(w=>w===u||w===v||w.hp<=0||Math.hypot(w.x-a.x,w.y-a.y)>10))))
   return p;
 }
 return null;
}
function aftermath(s,q,u,v,id,path,requested=false){
 const r=get(u), d=Math.hypot(v.x-u.x,v.y-u.y)||1, fx=(v.x-u.x)/d,fy=(v.y-u.y)/d;
 if(id==='wheel'&&path?.length)r.recover={kind:id,until:s.time+1.55,requested,steps:path.slice(),angle:Math.atan2(fy,fx)};
 if(id==='bow-step'||id==='pike-reset'){
  const reach=id==='bow-step'?9:4;
  r.recover={kind:id,until:s.time+.43,requested,steps:[{x:u.x-fx*reach,y:u.y-fy*reach}],angle:Math.atan2(fy,fx)};
 }
}
function footwork(s,q,u){
 const r=state.get(u),f=r?.recover;
 if(!f||f.until<=s.time||q.rout||q.playerUntil>s.time&&!f.requested||q.travel||u.hp<=0)return null;
 while(f.steps[0]&&Math.hypot(f.steps[0].x-u.x,f.steps[0].y-u.y)<1.8)f.steps.shift();
 const p=f.steps[0];if(!p||root.RiverGeometry?.obstructed(s,q,p.x,p.y)){r.recover=null;return null;}
 if(f.kind==='wheel'&&s.squads.some(g=>g.units.some(v=>v!==u&&v.hp>0&&Math.hypot(v.x-p.x,v.y-p.y)<6.0))){r.recover=null;return null;}
 return {at:p,face:f.kind==='wheel'?Math.atan2(p.y-u.y,p.x-u.x):f.angle,noAttack:true,local:true};
}
root.FightingMoves={kit,role,labels,attack,guard,set,last,recovery,gap,aftermath,footwork,drawPlan,aimPose};
})(typeof window==='undefined'?globalThis:window);
