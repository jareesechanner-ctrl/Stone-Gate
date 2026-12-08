/* A presentation layer: observes battle state, never writes to it or the camera. */
(function(global){
'use strict';
const X=(global.StoneMap||require('./map-data.js')).castleX;
const point={outer:[414,367],inner:[X(842),336],gatehouse:[X(495),367],keep:[X(931),336]};
const lifetimes={impact:.72,breach:2.3,gatehouse:1.4,line:1.55,withdrawal:1.55,laststand:.68};
const priority={muster:1,wave:2,withdrawal:3,line:3,gatehouse:4,laststand:5,breach:6,result:6};
function create(){
 let prev=null,n=0,card=null,effects=[],newEvents=[],lastStandSeen=0;
 const last=new Map(),waves={first:['FIRST WAVE','The first attacking squads are committed.'],second:['FOLLOW-UP WAVE','Fresh squads are moving up.']};
 const roles=s=>s.scenario==='defense';
 function snapshot(s){return {mode:s.mode,t:s.time,outer:s.gates?.outer,inner:s.gates?.inner,gatehouse:s.gatehouse,wave:s.attackAI?.phase,
  broken:new Set((s.squads||[]).filter(q=>q.brokenFormation||q.rout).map(q=>q.id)),
  rallied:new Set((s.withdrawals||[]).filter(w=>w.phase==='complete').map(w=>w.id))};}
 function emit(s,type,tag,label,description,pos=null,tint='amber'){
  const e={id:++n,type,tag,label,description,tint,at:s.time,x:pos?.[0],y:pos?.[1],life:lifetimes[type]||0};
  newEvents.push(e);if(e.life>0)effects.push(e);
  if(label&&(!card||s.time-card.at>=2.6||(priority[type]||0)>(priority[card.type]||0)))card=e;
 }
 function observe(s){
  if(!s||!Number.isFinite(s.time))return [];
  newEvents=[];
  const cur=snapshot(s);
  if(!prev||cur.t<prev.t){
   prev=cur;card=null;effects=[];last.clear();lastStandSeen=0;return newEvents;
  }
  if(prev.mode==='deploy'&&cur.mode==='battle')
   emit(s,'muster','muster',roles(s)?'HOLD STONEGATE':'ASSAULT STONEGATE',roles(s)?'The first wave is approaching. The walls are yours to hold.':'Open a route through the castle and take the keep.');
  for(const k of ['outer','inner']){
   if(!Number.isFinite(prev[k])||!Number.isFinite(cur[k])||cur[k]>=prev[k])continue;
   if(cur[k]<=0&&k==='outer')
    emit(s,'breach',k,'OUTER GATE BREACHED',roles(s)?'The gatehouse is the next line.':'The route to the gatehouse is open.',point[k]);
   else if(cur[k]<=0&&!(cur.gatehouse>=1&&!(prev.gatehouse>=1)))
    emit(s,'breach',k,'INNER GATE OPEN',roles(s)?'The keep is now exposed.':'The keep is within reach.',point[k]);
   else if(cur[k]>0&&s.time-(last.get(k)??-99)>.22){
    last.set(k,s.time);emit(s,'impact',k,null,null,point[k]);
   }
  }
  if(cur.gatehouse>=1&&!(prev.gatehouse>=1))
   emit(s,'gatehouse','gatehouse',roles(s)?'GATEHOUSE LOST':'GATEHOUSE CAPTURED',roles(s)?'Fall back to the keep or rally the courtyard line.':'The inner gate opens. Press toward the keep.',point.gatehouse);
  const w=waves[cur.wave];
  if(w&&prev.wave!==cur.wave)emit(s,'wave',cur.wave,...w);
  for(const p of s.withdrawals||[])if(p.phase==='complete'&&!prev.rallied.has(p.id)){
   const q=s.squads?.find(a=>a.id===p.cover);
   emit(s,'withdrawal',p.id,'WITHDRAWAL COMPLETE',(q?.name||'The covering squad')+' is back at the rally point.',[p.rally.x,p.rally.y],'blue');
  }
  const broken=(s.squads||[]).find(q=>q.team===(s.playerTeam||'blue')&&cur.broken.has(q.id)&&!prev.broken.has(q.id));
  if(broken&&s.time-(last.get('line')??-99)>=3){
   last.set('line',s.time);emit(s,'line',broken.id,'LINE BREAKING',broken.name+' is giving ground.',[broken.x,broken.y],'red');
  }
  for(const b of s.lastStandBeats||[]){
   if(b.id<=lastStandSeen)continue;
   lastStandSeen=b.id;
   if(b.kind==='start')emit(s,'laststand','start','LAST STAND',b.name+' is the last standing against '+b.foes+'.',[b.x,b.y],b.team);
   else emit(s,'laststand',b.kind,null,null,[b.x,b.y],b.team);
  }
  if(cur.mode==='ended'&&prev.mode!=='ended')
   emit(s,'result','result',null,s.won?'victory':'defeat');
  prev=cur;
  effects=effects.filter(e=>s.time-e.at<=e.life).slice(-14);
  return newEvents;
 }
 function view(time){return {card:card&&time-card.at<=2.85?card:null,effects:effects.filter(e=>time-e.at<=e.life)};}
 return {observe,view};
}
function draw(ctx,effects,time,reduced=false){
 if(reduced)return;
 for(const e of effects){
  if(!Number.isFinite(e.x)||!Number.isFinite(e.y))continue;
  const t=Math.max(0,Math.min(1,(time-e.at)/e.life)), fade=(1-t)*(1-t);
  const hard=e.type==='breach', impact=e.type==='impact', dust=hard||impact||e.type==='gatehouse';
  const rgb=e.tint==='blue'?'179,219,245':e.tint==='red'?'240,146,117':'222,183,129';
  ctx.save();ctx.translate(e.x,e.y);
  if(e.type==='laststand'&&e.tag!=='start'){
   const hue=e.tag==='parry'?'#f4dd91':e.tag==='counter'?'#ffe9ce':'#d7e9ee';
   ctx.globalAlpha=Math.min(1,fade*2.4);ctx.strokeStyle=hue;ctx.lineWidth=1.5;
   for(let i=0;i<6;i++){
    const a=i*1.11,r=5+t*12;ctx.beginPath();
    ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);ctx.lineTo(Math.cos(a)*(r+4),Math.sin(a)*(r+4));ctx.stroke();
   }
   ctx.restore();continue;
  }
  if(dust){
   for(let i=0;i<(hard?23:impact?8:13);i++){
    const seed=((e.id*92821+i*68917)%65536)/65536,dir=seed*6.283,drift=(hard?35:19)*(0.32+((i*7)%11)/11);
    const x=Math.cos(dir)*drift*t,y=Math.sin(dir)*drift*t-9*t,rad=(hard?5:3)+(i%4)*.6+t*3;
    ctx.fillStyle='rgba('+rgb+','+(fade*(i%2?.28:.18))+')';ctx.beginPath();ctx.arc(x,y,rad,0,Math.PI*2);ctx.fill();
   }
  }
  ctx.strokeStyle='rgba('+rgb+','+(fade*.78)+')';ctx.lineWidth=hard?2.3:1.25;
  ctx.beginPath();ctx.ellipse(0,1,(hard?12:5)+(hard?40:24)*t,4+12*t,0,0,Math.PI*2);ctx.stroke();
  if(hard||impact)for(let i=0;i<8;i++){
   const a=(i*2.399+e.id*.1),r=t*(hard?34:17)*(1+(i%3)*.22);
   ctx.fillStyle='rgba(255,215,151,'+(fade*.83)+')';
   ctx.fillRect(Math.cos(a)*r,Math.sin(a)*r-14*t,hard?2.4:1.7,hard?2.4:1.7);
  }
  ctx.restore();
 }
}
function sound(){
 let ctx=null,output=null,noise=null,on=false;
 async function enable(){
  try{
   if(!ctx){
    const Audio=global.AudioContext||global.webkitAudioContext;if(!Audio)return false;
    ctx=new Audio();output=ctx.createGain();output.gain.value=.11;output.connect(ctx.destination);
    noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.58),ctx.sampleRate);
    const data=noise.getChannelData(0);let seed=1123;
    for(let i=0;i<data.length;i++){seed=(1664525*seed+1013904223)>>>0;data[i]=seed/2147483648-1;}
   }
   await ctx.resume();on=ctx.state==='running';output.gain.value=on?.11:0;return on;
  }catch(_){return false;}
 }
 function mute(){on=false;if(output)output.gain.value=0;}
 function tone(at,hz,end,life,volume,kind='triangle'){
  const o=ctx.createOscillator(),g=ctx.createGain();o.type=kind;
  o.frequency.setValueAtTime(hz,at);o.frequency.exponentialRampToValueAtTime(end,at+life*.92);
  g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(volume,at+.03);g.gain.exponentialRampToValueAtTime(.0001,at+life);
  o.connect(g);g.connect(output);o.start(at);o.stop(at+life+.04);
 }
 function rumble(at,volume,freq){
  const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();n.buffer=noise;f.type='lowpass';
  f.frequency.setValueAtTime(freq,at);f.frequency.exponentialRampToValueAtTime(90,at+.46);f.Q.value=.72;
  g.gain.setValueAtTime(volume,at);g.gain.exponentialRampToValueAtTime(.0001,at+.54);n.connect(f);f.connect(g);g.connect(output);n.start(at);
 }
 function play(e){
  if(!on||ctx?.state!=='running')return;
  const at=ctx.currentTime+.014;
  if(e.type==='impact'){tone(at,96,39,.25,.34,'sine');rumble(at,.32,400);}
  else if(e.type==='breach'||e.type==='gatehouse'){tone(at,69,28,.62,.66,'sine');rumble(at,.76,680);}
  else if(e.type==='wave'||e.type==='muster'){tone(at,145,132,.61,.46);tone(at+.17,193,165,.68,.28);}
  else if(e.type==='withdrawal'){tone(at,218,197,.37,.29);tone(at+.23,285,262,.58,.28);}
  else if(e.type==='laststand'&&e.tag==='start'){tone(at,184,147,.48,.34);tone(at+.18,246,196,.52,.22);}
  else if(e.type==='laststand'&&(e.tag==='block'||e.tag==='parry'))tone(at,e.tag==='parry'?790:276,188,.15,.27,'triangle');
  else if(e.type==='line'){tone(at,133,71,.43,.33);rumble(at,.15,260);}
  else if(e.type==='result'){
   const good=e.description==='victory';tone(at,good?196:130,good?188:97,.72,.36);tone(at+.28,good?262:108,good?250:87,.85,.32);
  }
 }
 return {enable,mute,play,get enabled(){return on;}};
}
const api={create,draw,sound};
global.StoneCinema=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);