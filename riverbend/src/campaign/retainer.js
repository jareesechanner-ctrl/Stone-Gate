/* A named detachment shares the real company roster and calendar. No extra battle engine. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RiverRetainer=api;
})(globalThis,()=>{
'use strict';
const officers={
 Rook:{role:'line',label:'Ward Infantry',report:'“Rook sent me before sunrise. He’s shut the granary, but the Guild wants the doors open again by tomorrow.”',risk:'Rook called early and is keeping his people behind the doors.'},
 Tarin:{role:'horse',label:'Light Horse',report:'“Tarin drove off the first riders. There were more behind them. He’s back at the granary with his riders. He wants to know if you’re coming.”',risk:'Tarin can keep the post, but expects injuries if ordered to do it alone.'},
 Isel:{role:'bows',label:'Longbows',report:'“Sable brought a sealed tally and says the flour is hers. Isel wants to know whose word he’s being paid to keep.”',risk:'Isel’s answer depends on the company’s wages and the Longbows’ loyalty.'}
};
const away=(s,p)=>!!s?.guildWatch&&s.guildWatch.phase!=='closed'&&s.guildWatch.members.includes(p.id);
const fit=(s,p)=>p.state==='ready'&&!away(s,p);
const info=(name)=>Object.hasOwn(officers,name)?officers[name]:null;
const write=(s,r,copy)=>{
 const next={...s,guildWatch:r,log:copy?[copy,...s.log].slice(0,24):s.log};
 const diary=globalThis.RiverChronicleState||(typeof module==='object'&&module.exports?require('./chronicle-state'):null);
 return copy?(diary?.put(next,{title:r.phase==='summons'?'A runner from '+r.name:'Granary Watch',copy,tag:'Retainer',art:'granary-office',effects:r.phase==='returning'?['Expected rejoin Day '+r.arrives]:r.phase==='summons'?['Relief due Day '+r.deadline]:[]})??next):next;
};
const pending=s=>['summons','reinforcing'].includes(s.guildWatch?.phase);
function eligible(s,name){
 const o=info(name);if(!o||s.guildWatch)return false;
 const rs=s.roster.filter(p=>fit(s,p)), roles=['line','pikes','bows','horse'];
 return rs.some(p=>p.name===name&&p.slot.startsWith(o.role+':'))&&rs.filter(p=>p.slot.startsWith(o.role+':')).length>=2&&
  roles.some(role=>role!==o.role&&rs.filter(p=>p.slot.startsWith(role+':')).length>=2);
}
function sign(s,key,name,strained=false){
 const q=s.journeys?.[key];if(q?.phase!=='offer'||!eligible(s,name)||Object.values(s.journeys).some(q=>q.phase==='road'||q.phase==='arrival'))return s;
 const o=officers[name],members=s.roster.filter(p=>fit(s,p)&&p.slot.startsWith(o.role+':')).map(p=>p.id);
 return write(s,{key,name,members,phase:'posted',signed:s.day,expires:s.day+5,witnessDue:q.due,witness:'open',standing:0,strained:!!strained},name+' takes the Granary Watch with '+members.length+' soldiers.');
}
function stipend(s,day){
 const r=s.guildWatch;return r&&!['closed','returning'].includes(r.phase)&&day>r.signed&&day<=r.expires?2:0;
}
const estimate=q=>Math.min(3,Math.max(1,q?.marched??1));
function release(s,r,broken,days,copy){
 return write(s,{...r,phase:'returning',arrives:s.day+days,broken,standing:r.standing-Number(broken)},copy+' The squad is due to rejoin Day '+(s.day+days)+'.');
}
function reply(s,choice){
 const r=s.guildWatch;if(r?.phase!=='summons')return s;
 const eta=r.eta;
 if(choice==='pull')return release(s,r,true,eta,'Your squad leaves intact. Pay stops, and the Guild turns to Sable.');
 if(choice==='hold')return write(s,{...r,phase:'holding'},'The rider carries your answer: the squad will hold without you.');
 if(choice==='ride')return write(s,{...r,phase:'reinforcing',reliefDay:s.day+eta,resumeDay:s.day+2*eta},'You turn the column back toward the granary. Relief ETA: Day '+(s.day+eta)+'.');
 return s;
}
function injury(s,r,count){
 const hit=s.roster.filter(p=>r.members.includes(p.id)&&p.state==='ready').sort((a,b)=>Number(b.name===r.name)-Number(a.name===r.name)).slice(0,count);
 return {...s,roster:s.roster.map(p=>{
  if(!hit.includes(p))return p;
  const n=(p.injuryStreak??0)+1;
  return {...p,injuryStreak:n,state:n>=3?'dead':'wounded',injury:n>=3?null:'severe',restLeft:n>=3?0:3,history:[...p.history,'Severe injury on the Granary Watch.']};
 })};
}
function tick(s,{march=false}={}){
 let r=s.guildWatch;if(!r||r.phase==='closed'&&r.witness!=='open')return s;
 const d=s.day, q=s.journeys?.[r.key];
 if(r.witness==='open'&&d>r.witnessDue){r={...r,witness:'missed'};s=write(s,r,'The granary witness left before Rowan reached the meeting.');}
 if(r.phase==='returning'&&d>=r.arrives)return write(s,{...r,phase:'closed'},'The Granary Watch rejoins the company. Wounded soldiers still need rest.');
 if(r.phase==='reinforcing'&&d===r.reliefDay&&d<=r.deadline){
  r={...r,phase:'posted',solved:true,standing:r.standing+1};s=write(s,r,'Rowan reaches the granary in time. The watch holds while his column returns to the original road.');
 }
 if(['holding','reinforcing'].includes(r.phase)&&d>=r.deadline){
  const hold=r.phase==='holding';
  if(hold&&(r.name==='Rook'||r.name==='Isel'&&!r.strained&&(s.arrears??0)===0)){
   r={...r,phase:'posted',solved:true,standing:r.standing+1};s=write(s,r,r.name==='Rook'?'Rook keeps the granary closed until the Guild settles the dispute.':'Isel holds the flour while the Guild checks the seal.');
  }else if(hold&&r.name==='Isel'){
   return release(s,r,true,2,'Isel lets Sable’s wagons pass. The Guild cancels the contract. No one was wounded.');
  }else{
   s=injury(s,r,r.name==='Tarin'?2:1);
   if(hold&&r.name==='Tarin'&&s.roster.filter(p=>r.members.includes(p.id)&&p.state==='ready').length>=3){
    r={...r,phase:'posted',solved:true};s=write(s,r,'Tarin keeps the doors, but soldiers on his watch take severe injuries.');
   }else return release(s,r,true,2,'The watch gives ground before relief. The Guild ends the contract; the company ledger records the injuries.');
  }
 }
 if(r.phase==='posted'&&!r.solved&&march&&q?.phase==='road'&&
   (q.marched>=(r.name==='Rook'?1:2)||q.remaining<=0))return write(s,{...r,phase:'summons',deadline:d+2,eta:estimate(q)},'A runner from '+r.name+' catches the column.');
 if(r.phase==='posted'&&d>=r.expires)return release(s,r,false,estimate(q),'The Guild’s term is up. The watch hands back the keys.');
 return s;
}
function hear(s){
 const r=s.guildWatch,q=s.journeys?.[r?.key];if(r?.witness!=='open'||s.day>r.witnessDue||pending(s)||s.day<(r.resumeDay??0)||!['arrival','ready'].includes(q?.phase))return s;
 return write(s,{...r,witness:'heard'},'A granary tally clerk reports seeing Guild carts marked for the east road. He did not see who ordered the shipment.');
}
function report(s,key){
 const r=s.guildWatch;
 return r?.key===key?{witness:r.witness==='open'?'unheard':r.witness,standing:r.standing}:null;
}
return {officers,away,fit,eligible,sign,stipend,tick,reply,pending,hear,report};
});
