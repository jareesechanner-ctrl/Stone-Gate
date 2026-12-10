(function(global){
'use strict';
const MAP=global.StoneMap||(typeof require==='function'?require('./map-data.js'):null);
const CFG=global.StoneConfig||(typeof require==='function'?require('./config.js'):null);
const deadEngine=new Set(['destroyed','repelled','spent']);
const idOf=c=>c.id??c.kind;
const ready=c=>c?.enabled&&c.hp>0&&c.status==='ready';
const usable=c=>c?.enabled&&c.hp>0&&!deadEngine.has(c.status);
const infantry=q=>q.role==='swords'||q.role==='spears';

function update(s,api){
 if(s.scenario!=='defense'||s.mode!=='battle'||s.paused)return;
 const now=s.time;
 const state=s.attackAI??={label:'Approaching',phase:'approach',thinkAt:0,firstAt:null,
  approachUntil:15,waveDelay:12,lastIssue:Object.create(null),labels:Object.create(null)};
 if(now+.0001<state.thinkAt)return;
 state.thinkAt=now+.6;
 // Deliberately never read red units, orders, or private intentions.
 const blue=s.squads.filter(q=>q.team==='blue'&&!q.rout&&q.morale>=(CFG?.morale.breaks??12)&&api.count(q)>0);
 const get=id=>blue.find(q=>q.id===id);
 const ward=get('ward'),vane=get('vane'),pike=get('pike'),bow=get('bow'),reserve=get('reserve');
 const ram=s.craft.find(c=>idOf(c)==='ram');
 const wallCraft=['tower','ladder'].map(id=>s.craft.find(c=>idOf(c)===id)).filter(Boolean);
 // Select only from the actual loadout; never conjure or swap siege equipment.
 const flank=wallCraft.find(ready)||wallCraft.find(usable);
 const flankId=flank&&idOf(flank);
 const outer=s.gates.outer<=0,gatehouse=s.gatehouse>=1;
 const routeOpen=outer||ready(flank);
 const by=(q,tag,fn)=>{
  if(!q||q.travel||global.RiverManeuvers?.busy(s,q)||q.regroup||q.pursuit||state.labels[q.id]===tag||now<(state.lastIssue[q.id]??-1))return false;
  state.lastIssue[q.id]=now+2;
  const result=fn(q);
  if(result!==false)state.labels[q.id]=tag;
  return result!==false;
 };
 const move=(q,tag,x,y,key='field')=>by(q,tag,a=>api.send(s,a,{type:'MOVE',params:{key,x,y}}));
 const objective=(q,id)=>by(q,id,a=>api.command(s,a,id));
 const advance=(q,key)=>by(q,'take-'+key,a=>api.send(s,a,{type:'ATTACK_MOVE',params:{key,x:MAP.nodes[key][0],y:MAP.nodes[key][1]}}));
 const announce=(phase,label,msg)=>{
  if(state.phase===phase)return;
  state.phase=phase;state.label=label;api.say(s,msg);
 };
 const keepCrew=new Set();
 const crewFit=q=>q&&infantry(q)&&!q.travel&&q.morale>(CFG?.craft.crewBreaks??24)&&api.count(q)>=(CFG?.craft.minCrew??3);
 for(const c of [outer?null:ram,gatehouse?null:flank]){
  const posted=get(c?.crew);
  if(usable(c)&&!ready(c)&&crewFit(posted))keepCrew.add(posted.id);
 }
 const crew=(c,...preferences)=>{
  if(!usable(c)||ready(c))return;
  const established=get(c.crew);
  if(crewFit(established))return;
  const pick=preferences.find(q=>crewFit(q)&&!keepCrew.has(q.id));
  if(!pick)return;
  keepCrew.add(pick.id);
  const tag='crew-'+idOf(c);
  if(state.labels[pick.id]===tag&&c.crew!==pick.id)delete state.labels[pick.id];
  by(pick,tag,a=>api.command(s,a,idOf(c)));
 };
 const firstWall=flankId==='ladder'?pike??vane??ward:vane??pike??ward;
 const stageY=flankId==='ladder'?250:468;
 if(now<state.approachUntil&&!routeOpen){
  move(ward,'stage-ram',304,MAP.nodes.lg[1]);
  move(vane,'stage-south',310,511);
  move(pike,'stage-second',272,flankId==='ladder'?200:410);
  move(bow,'stage-support',300,stageY);
  move(reserve,'stage-reserve',226,396);
  return;
 }
 if(!outer)crew(ram,ward,pike,vane);
 if(!gatehouse)crew(flank,firstWall,pike,vane,ward);
 if(bow&&flank?.crew&&['moving','deploying'].includes(flank.status)&&bow.ammo>=(CFG?.ability.volley.minAmmo??8)&&now>=(bow.actionUntil??0)&&Math.hypot(bow.x-flank.x,bow.y-flank.y)<235)api.active?.(s,bow);
 if(!routeOpen){
  announce('setup','Siege engines approaching','Blue crews advance. Watch the outer gate and the wall approaches.');
  return;
 }
 if(state.firstAt==null){
  state.firstAt=now;
  announce('first','First wave committed',outer?'Blue’s first wave pushes through the outer gate.':'Blue’s first wave is crossing onto the wall.');
 }
 // The follow-up assembly delay is a floor, not permission to pile in.
 const deployed=now>=state.firstAt+(s.foundation?5:state.waveDelay);
 const reporters=blue.filter(q=>q.z===0&&!q.travel&&q.x<MAP.courtyard.x[0]+118);
 const observedEnemies=s.foundation?(s.squads||[]).filter(q=>q.team==='red'&&api.count(q)>0&&
   reporters.some(b=>api.visible?.(s,b,q))):[];
 const gate=MAP.nodes.gw??MAP.nodes.hold;
 const gateThreat=observedEnemies.some(q=>!q.z&&Math.hypot(q.x-gate[0],q.y-gate[1])<48&&q.morale>=12);
 const gateLead=blue.find(q=>q.z===0&&infantry(q)&&q.x>=gate[0]+24&&q.x<MAP.courtyard.x[0]+120);
 const gateRoom=outer&&(!gateThreat||gateLead&&!gateLead.contactRead?.engaged);
 const wallCapacity=s.foundation&&global.RiverCrossings?.wallStatus(s,'blue');
 const frontAtWall=blue.filter(q=>q.travel&&['tower','ladder'].includes(q.travel.kind));
 const waitingWall=frontAtWall.some(q=>q.travel.crossing?.queued>0&&q.travel.crossing.fighting);
 const crossedWall=blue.some(q=>q.z===1&&!q.travel&&!q.contactRead?.engaged);
 const wallRoom=Boolean(ready(flank)&&!waitingWall&&(wallCapacity?.available??10)>=2&&
   (crossedWall||!frontAtWall.length));
 const followRoute=gatehouse?'keep':!deployed?null:!s.foundation?'legacy':gateRoom?'gate':wallRoom?'wall':null;
 const waveTwo=!!followRoute;
 if(waveTwo&&(!state.announcedSecond||state.waitingFor)){
  state.announcedSecond=true;
  announce('second','Follow-up committed',
   followRoute==='legacy'?'A second Blue infantry wave leaves reserve.':
   followRoute==='wall'?'Blue feeds its second wave into an open wall approach.':'Blue brings up its second wave through the clear opening.');
 }
 if(s.foundation&&deployed&&!waveTwo){
  const fallback=outer?'gate':waitingWall||wallCapacity?.available===0?'wall':'approach';
  if(state.waitingFor!==fallback){
   state.waitingFor=fallback;
   announce('waiting-'+fallback,'Reserve holding',fallback==='wall'?
     'Blue holds its reserve below the wall while the front makes room.':
     fallback==='gate'?'Blue holds its reserve short of the contested gate.':'Blue keeps its second wave back until a route opens.');
  }
  if(bow&&bow.ammo>=(CFG?.ability.volley.minAmmo??8)&&now>=(bow.actionUntil??0)&&
    (waitingWall||gateThreat)&&observedEnemies.some(q=>api.visible?.(s,bow,q)))api.active?.(s,bow);
 }else if(waveTwo)state.waitingFor=null;
 const attack=(q,preferFlank=false)=>{
  if(!q||keepCrew.has(q.id)||q.travel)return;
  if(gatehouse){advance(q,'keep');return;}
  const onWall=q.z===1;
  if(onWall&&q.orders?.[0]?.type==='CROSS'){
   const land=state.landedAt??={};
   land[q.id]??=now;
   if(now<land[q.id]+5.5)return;
  }
  if(preferFlank&&!onWall&&q.x<MAP.courtyard.x[0]&&ready(flank)){
   by(q,'cross-'+flankId,a=>api.command(s,a,flankId));
   return;
  }
  if(outer||onWall||q.x>=MAP.courtyard.x[0])advance(q,'hold');
 };
 const fronters=new Set([ward,firstWall].filter(Boolean));
 for(const q of fronters) attack(q,q===firstWall&&q!==ward);
 if(waveTwo||gatehouse){
  for(const q of [ward,vane,pike].filter(Boolean))if(!fronters.has(q))attack(q,followRoute==='wall'||!outer);
  if(outer&&reserve&&(followRoute==='gate'||followRoute==='legacy'||gatehouse))advance(reserve,gatehouse?'keep':'hold');
  if(bow&&outer&&(followRoute==='gate'||followRoute==='legacy'||gatehouse))move(bow,gatehouse?'support-inner':'support-yard',...(MAP.name?[...MAP.nodes[gatehouse?'ramp':'yard'].slice(0,2),gatehouse?'ramp':'yard']:gatehouse?[772,352,'ig']:[526,327,'yard']));
 }
 if(gatehouse)announce('keep','Keep under assault','The gatehouse is lost. Blue pushes for the keep.');
}
const api={update};
global.StoneAttackAI=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
