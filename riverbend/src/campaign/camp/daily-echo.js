/* Nessa’s contacts: reports can change preparations, never the evidence record. */
(function(g,f){const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.RiverDailyEcho=api;})(globalThis,()=>{
'use strict';
const reports={
 SABLE_BOAT:['Sable’s scouts bought flatboat passage upriver before dawn. She’s trying to beat us to Oakenshield.','She paid the licensed warden double rate. She either expects a fat payout, or knows the main bridge is watched.','Oakenshield’s route overlay starts open for this approach.','knows_sable_took_river'],
 VENN_SADDLES:['Stable boy at the bend says Venn’s outriders have been sitting on that bridge with cold saddles.','No seal-clerk’s ridden down from Cael’s camp. Venn’s wearing Cael’s clasp, Captain, not carrying his ink.','A warning in the Millbrook briefing, not evidence of who ordered the toll.','venn_no_written_order'],
 SABLE_YARD:['The factor gave Sable the grain contract after we walked away. Her teamsters are already saying they’ll get the winter work too.','One of the teamsters claims she cut her rate and took the accounting clause anyway. Sounds like she wants the guild’s winter charter.','Logged as a lead. Sable’s commission is on record; delivery isn’t implied.','sable_holds_riverbend'],
 ISEL_TAVERN:['Isel and two of the Longbows were drinking on someone else’s silver at the back table last night.','Sable’s lieutenant paid the tab. Square their back pay or don’t count on those bows tomorrow.','Points to the existing Company Loyalty warning. No squad changes sides from this report alone.','isel_early_warning'],
 DRY_AXLE:['Teamsters coming south say there’s an overturned flour cart past the ditch, and nobody’s touched it since morning.','The road’s wet, and my cousin’s boy says the cart’s wheels are dry. Don’t send a squad in blind.','Unlocks a no-delay way to bypass the dry-axle cart. No battle or injury is invented.','trap_01_spotted'],
 ELARA_AUDIT:['Two of Elara’s seal-clerks rode into town before breakfast and went straight to the guild hall.','They’re auditing Iona’s winter tallies. If she vouches for a manifest she hasn’t checked, it’s her post on the line.','Clarifies Iona’s position. Her official support still depends on the record.','knows_elara_audit'],
 CAEL_YARD:['Cael’s forward camp doubled the gate watch tonight. No cookfires lit behind the stable.','My river contact saw shuttered crossbows carried up to the mill loft. If you walk in there alone, you may not walk back out.','Adds context to the existing lethal-risk warning. It never removes the escort requirement or changes the outcome.','knows_cael_yard']
};
const scope=(s,c,mode)=>[c,mode==='crisis'?'crisis':'story',s?.previous?.[0]?.runId??s?.interview?.answers?.join('+')??'new'].join(':');
const active=(co,name)=>co.roster?.some(p=>p.name===name&&['ready','wounded'].includes(p.state));
const record=co=>co?.dailyEcho??{};
const knows=(co,flag,s,c,mode)=>record(co).known?.some(r=>r.flag===flag&&r.scope===scope(s,c,mode))===true;
const current=(co,s,c,mode)=>{
 const r=record(co).today;
 if(!r||r.day!==co.day||r.scope!==scope(s,c,mode))return null;
 return r;
};
function candidate(co,x,loyalty,{place}){
 const s=x.campaign,r=x.road,ch=x.ch;
 if(!s||x.terminal||s.pending||ch>2||x.access[place]!=='open')return null;
 if(!active(co,'Nessa')||!x.permitted('Nessa')||x.empty||r.ferry==='burned')return 'quiet';
 if(ch===2){
  if(s.stage>2)return null;
  const card=(id)=>!Object.hasOwn(r.choices??{},id);
  if(s.stage>=1&&card('parley')&&(r.heat>=6||['suspected','known'].includes(r.exposure)||r.parleyInvited))return 'CAEL_YARD';
  if(active(co,'Isel')&&!s.loyalty?.decision&&!s.loyalty?.resolved&&loyalty?.roles?.bows?.status==='disaffected'){
   if(s.loyalty?.warning?.rival==='Sable'||!s.loyalty?.warning&&(s.silver<=4||r.sable==='offended'))return 'ISEL_TAVERN';
  }
  if(r.contract==='declined'&&['camp','riverbend'].includes(place))return 'SABLE_YARD';
  if(place==='riverbend'&&card('letter2'))return 'ELARA_AUDIT';
  if(card('trap-cart'))return 'DRY_AXLE';
 }
 if(ch===1){
  if(r.contract==='declined'&&['camp','gate','riverbend'].includes(place))return 'SABLE_YARD';
  const through=x.one?.records?.some(p=>p.map==='millbrook'||p.map==='oakenshield');
  if(s.stage!==1||through)return null;
  if(['millbrook','millbrook_town'].includes(place)&&s.millbrook&&s.millbrook.step!=='declined')return 'VENN_SADDLES';
  if(['camp','oakenshield','oakenshield_town','gate'].includes(place)&&
     (!s.millbrook||s.millbrook.step==='declined')&&x.access.oakenshield==='open')return 'SABLE_BOAT';
 }
 return null;
}
function update(co,x,loyalty,place,action='show'){
 const s=x.campaign,ch=x.ch, old=record(co), today=current(co,s,ch,x.mode);
 if(x.terminal||ch>2||!s||s.pending||x.access[place]!=='open')return {company:co,view:null};
 const id=candidate(co,x,loyalty,{place});
 if(action==='show'&&!old.today?.day&&id===null)return {company:co,view:null};
 if(action==='show'&&old.today?.day!==co.day&&id){
  const entry={day:co.day,scope:scope(s,ch,x.mode),place,id,status:'offered'};
  return {company:{...co,dailyEcho:{...old,today:entry}},view:entry};
 }
 if(!today||today.place!==place||today.status==='dismissed')return {company:co,view:null};
 const lost=!active(co,'Nessa')||!x.permitted('Nessa')||x.empty||x.road.ferry==='burned';
 if(action==='dismiss')return {company:{...co,dailyEcho:{...old,today:{...today,status:'dismissed'}}},view:null};
 if(lost)return {company:co,view:{...today,id:'quiet',status:'offered'}};
 if(id!==today.id)return {company:co,view:null};
 const data=reports[id];
 if(action!=='pay'||!data||today.status!=='offered'||co.coin<1||knows(co,data[3],s,ch,x.mode))return {company:co,view:today};
 const entry={...today,status:'read'};
 const warning={flag:data[3],scope:entry.scope,day:co.day,report:data[1]};
 return {company:{...co,coin:co.coin-1,dailyEcho:{...old,today:entry,known:[...(old.known??[]),warning].slice(-16)},log:['Nessa’s road word (1 coin): '+data[1],...co.log].slice(0,24)},view:entry};
}
return {reports,scope,candidate,update,knows,record};
});
