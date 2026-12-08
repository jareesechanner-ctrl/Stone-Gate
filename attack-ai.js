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
  if(!q||q.travel||state.labels[q.id]===tag||now<(state.lastIssue[q.id]??-1))return false;
  state.lastIssue[q.id]=now+2;
  const result=fn(q);
  if(result!==false)state.labels[q.id]=tag;
  return result!==false;
 };
 const move=(q,tag,x,y,key='field')=>by(q,tag,a=>api.send(s,a,{type:'MOVE',params:{key,x,y}}));
 const inland=q=>q.z===1||q.x>=MAP.courtyard.x[0];
 const inContact=q=>now-(q.pinnedAt??-Infinity)<1.35&&
  (q.orders?.[0]?.type==='ATTACK'||q.orders?.[0]?.type==='ATTACK_MOVE'&&q.engaging);
 const advance=(q,key)=>!inContact(q)&&by(q,'take-'+key,a=>api.send(s,a,{type:'ATTACK_MOVE',params:{key,x:MAP.nodes[key][0],y:MAP.nodes[key][1]}}));
 const announce=(phase,label,msg)=>{
  if(state.phase===phase)return;
  state.phase=phase;state.label=label;api.say(s,msg);
 };
 const keepCrew=new Set();
 const crewFit=q=>q&&infantry(q)&&!q.travel&&!inland(q)&&!inContact(q)&&q.morale>(CFG?.craft.crewBreaks??24)&&api.count(q)>=(CFG?.craft.minCrew??3);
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
  move(ward,'stage-ram',304,365);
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
  if(state.firstAt==null)announce('setup','Siege engines approaching','Blue crews advance. Watch the outer gate and the wall approaches.');
  else announce('cutoff','Crossing cut off','The wall crossing is lost. Blue troops already inside press on; the rest wait for a way in.');
  for(const q of blue){
   if(q.travel||keepCrew.has(q.id)||!infantry(q))continue;
   if(inland(q))advance(q,gatehouse?'keep':'hold');
   else if(q.orders?.[0]?.type==='CROSS')by(q,'wait-for-crossing',a=>api.send(s,a,{type:'HOLD',params:{facing:a.face}}));
  }
  return;
 }
 if(state.firstAt==null){
  state.firstAt=now;
  announce('first','First wave committed',outer?'Blue’s first wave pushes through the outer gate.':'Blue’s first wave is crossing onto the wall.');
 }
 const waveTwo=now>=state.firstAt+state.waveDelay;
 if(state.phase==='cutoff'&&!gatehouse)
  announce(state.announcedSecond?'second':'first',state.announcedSecond?'Follow-up committed':'First wave committed','Blue has an open route again.');
 if(waveTwo&&!state.announcedSecond){
  state.announcedSecond=true;
  announce('second','Follow-up committed','A second Blue infantry wave leaves reserve.');
 }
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
  for(const q of [ward,vane,pike].filter(Boolean))if(!fronters.has(q))attack(q,!outer);
  if(outer&&reserve)advance(reserve,gatehouse?'yard':'hold');
  if(bow&&outer)move(bow,gatehouse?'support-inner':'support-yard',...(gatehouse?[MAP.castleX(772),352,'ig']:[MAP.castleX(526),327,'yard']));
 }
 if(gatehouse)announce('keep','Keep under assault','The gatehouse is lost. Blue pushes for the keep.');
}
const api={update};
global.StoneAttackAI=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
