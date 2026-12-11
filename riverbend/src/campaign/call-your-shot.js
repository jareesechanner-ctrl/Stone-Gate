(function(r,f){const x=f();if(typeof module==='object'&&module.exports)module.exports=x;else r.RiverShot=x;})(globalThis,()=>{
'use strict';
const calls={money:'Money',time:'Time',crossing:'Crossing'};
const valid=x=>Object.hasOwn(calls,x);
function compare(trip,r){
 if(!trip||!r)return null;
 const events=[], roads=trip.roadObstacles??(trip.roadObstacle?[trip.roadObstacle]:[]);
 if(roads.includes('toll-unaffordable'))events.push('Money · Voices at the Toll: the company could not afford the toll and took the longer road.');
 if(roads.includes('ferry-unaffordable'))events.push('Money · The Flooded Ford: the company could not afford the ferry.');
 if(roads.includes('flooded-ford')||roads.includes('crossing'))events.push('Crossing · The Flooded Ford: high water forced the company onto the high road.');
 if(Number.isSafeInteger(r.objectives?.wagonStops)&&r.objectives.wagonStops>0)
  events.push('Crossing · Escort report: the wagon halted at a contested approach '+r.objectives.wagonStops+' time(s).');
 if(trip.arrival==='late')events.push('Time · Road clock: arrival missed the deadline.');
 if(r.outcome==='lost'&&r.reason==='The objective was not secured before relief')
  events.push('Time · Battle clock: rival relief arrived before the objective was secured.');
 const partial=Number.isFinite(r.objectives?.wagonPercent)&&r.objectives.wagonPercent<100||r.objectives?.dispatchExtracted===false;
 const completed=r.outcome==='won'&&!partial;
 const actual=completed?'Nothing stopped you':
  r.reason==='You ordered the company to withdraw'?'Withdrawal · you ordered the company to withdraw.':
  r.reason==='The objective was not secured before relief'?'Time · the field clock expired before the objective was secured.':
  'No clear cause recorded'+(r.reason?' · '+r.reason.replace(/[.!?]+$/,'')+'.':'.');
 return {call:valid(trip.shot)?calls[trip.shot]:'Skipped',actual,events};
}
function draw(host,q,act){
 const el=(t,v)=>Object.assign(document.createElement(t),{textContent:v});
 const group=el('fieldset','');group.className='call-your-shot';
 group.append(el('legend','What will stop you?'));
 for(const [k,words] of [...Object.entries(calls),['skip','Skip']]){
  const b=el('button',words);b.type='button';b.setAttribute('aria-pressed',String(q.shot===k));b.onclick=()=>act(k);group.append(b);
 }
 host.append(group);
}
return {compare,draw,valid};
});
