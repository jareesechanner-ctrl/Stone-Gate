/* Game rules for Chapter II. Squad pressure is derived from recorded events,
   not from chance or elapsed wall time. Context-only on existing saves. */
(function(g,f){
 const x=f();if(typeof module==='object'&&module.exports)module.exports=x;else g.RiverLoyalty=x;
})(globalThis,()=>{
'use strict';
const roles={line:'Ward Infantry',pikes:'Pike Guard',bows:'Longbows',horse:'Light Horse'};
const active=p=>p&&['ready','wounded'].includes(p.state);
const inRole=(p,key)=>p.slot?.split(':')[0]===key;
const available=(c,name)=>c?.roster?.some(p=>p.name===name&&active(p));
const members=(c,key)=>c?.roster?.filter(p=>inRole(p,key)&&active(p))??[];
const raw=s=>s?.loyalty??{decision:null,warning:null,roles:{},departure:null};
function observe(s,c){
 const r=s?.road??{}, state=raw(s), res={};
 const arrears=Boolean(r.arrears||r.warned&&r.choices?.notice==='delay'||r.payrollDue&&s.silver<=1);
 const unpaid=Number(arrears)+Number(Boolean(r.warned&&r.choices?.notice==='delay'))+Number(r.choices?.departure==='release');
 const priorLoss=s.previous?.some(a=>a.outcome==='lost')||s.records?.some(a=>a.outcome==='lost');
 const promise=s.road?.promise;
 // A lost field alone does not mean Rowan abandoned anyone. Count choices
 // that actually put extra pay or a client ahead of an earlier company word.
 const disregard=Number(Boolean(r.warned&&r.choices?.notice==='delay'))+Number(r.broker==='taken')+Number(r.laterDelivery==='diverted');
 for(const [key,label] of Object.entries(roles)){
  const group=members(c,key), wounded=group.filter(p=>p.state==='wounded'||p.injuryStreak>0).length;
  const fallen=c?.roster?.filter(p=>inRole(p,key)&&p.state==='dead').length??0;
  const strain=Number(r.bond<=3)+Number(s.silver<=3);
  let score=2*Math.min(2,unpaid)+Number(wounded>=2||fallen>=2)*2+Number(!!priorLoss&&wounded>0)+strain;
  if(promise==='safe-passage'||promise==='people_first')score+=Math.min(2,disregard);
  score-=c?.trust>=4?1:0;
  let reasons=[];
  if(unpaid)reasons.push('Wages were put off.');
  if(wounded>=2||fallen>=2)reasons.push('Several in this squad have suffered severe injuries or fallen.');
  if((promise==='safe-passage'||promise==='people_first')&&disregard)reasons.push('The company questions whether Rowan is keeping the word he gave them.');
  if(strain)reasons.push('The chest or camp bond is under strain.');
  if(!group.length)res[key]={label,status:'left',reasons:[]};
  else if(key==='bows'&&state.decision==='pay')res[key]={label,status:'steady',reasons:['The back wages were settled for this crossing.']};
  else res[key]={label,status:score>=5?'disaffected':score>=2?'strained':'steady',reasons};
 }
 return {roles:res,unpaid,disregard,promise};
}
function review(s,c){
 if(!s||s.pending||s.stage>2||s.road?.ending||['alone','subordinate'].includes(s.road?.party))return s;
 if(!c?.roster)return s;
 const current=raw(s), metrics=observe(s,c), {roles,unpaid,disregard,promise}=metrics;
 let warning=current.warning;
 if(!warning&&!current.decision&&roles.bows.status==='disaffected'&&members(c,'bows').some(p=>p.state==='ready')){
  const sable=s.silver<=4||s.road?.sable==='offended';
  warning={scene:'CH2_ARCHER_WARNING',rival:sable?'Sable':'Cael’s quartermaster', reasons:roles.bows.reasons,stage:s.stage,
   by:available(c,'Rook')?'Rook':available(c,'Nessa')?'Nessa':'A company veteran'};
 }
 let named=current.named;
 if(!named&&unpaid>=1&&disregard>=2&&(s.road?.bond??5)<=2){
  const names=['Rook','Nessa'].filter(n=>available(c,n));
  if(names.length)named={names,reason:'Repeated missed pay and broken trust',settled:false};
 }
 const value={...current,roles,warning,named};
 return JSON.stringify(current)===JSON.stringify(value)?s:{...s,loyalty:value};
}
const price={pay:4,release:2,ignore:0,threaten:0};
function decide(s,c,id){
 const reviewing=review(s,c), l=raw(reviewing);
 if(!l.warning||l.decision||!Object.hasOwn(price,id)||s.silver<price[id]||s.pending||s.road?.ending)return s;
 const decision={pay:'pay',release:'release',ignore:'desert',threaten:'turn'}[id];
 const road={...s.road};
 if(id==='release')road.bond=Math.min(10,(road.bond??5)+1);
 if(id==='threaten')road.bond=Math.max(0,(road.bond??5)-2);
 if(id==='ignore')road.heat=Math.min(10,(road.heat??2)+1);
 const departure=id==='release'?{names:members(c,'bows').map(p=>p.id),roles:['bows'],reason:'The Longbows were released with pay.'}:null;
 const roles={...l.roles,bows:{...l.roles.bows,status:id==='pay'?'steady':id==='release'?'left':'disaffected'}};
 return {...reviewing,silver:s.silver-price[id],road,loyalty:{...l,roles,decision,departure}};
}
function named(s,c,id){
 const l=raw(s), w=l.named;
 if(!w||w.settled||s.pending||!['settle','release'].includes(id)||id==='settle'&&s.silver<5)return s;
 const names=w.names.filter(n=>available(c,n));
 if(id==='settle')return {...s,silver:s.silver-5,road:{...s.road,bond:Math.min(10,(s.road?.bond??5)+3),arrears:false,warned:false},loyalty:{...l,named:{...w,settled:true},departure:l.departure}};
 const roles=names.includes('Rook')?['line']:[];
 const gone=c.roster.filter(p=>active(p)&&(roles.some(k=>inRole(p,k))||names.includes(p.name)));
 const prior=l.departure;
 return {...s,road:{...s.road,...(names.includes('Nessa')?{ferry:'burned'}:{})},loyalty:{...l,named:{...w,settled:true},
  departure:{names:[...new Set([...(prior?.names??[]),...gone.map(p=>p.id)])],roles:[...new Set([...(prior?.roles??[]),...roles])],reason:'The company leaders took a clean release. No one turned against Rowan in battle.'}}};
}
function expedition(s,c){
 const l=raw(s);if(!l.warning||!['desert','turn'].includes(l.decision)||l.resolved||s?.road?.ending)return null;
 const group=members(c,'bows');if(!group.some(p=>p.state==='ready'))return null;
 return {mode:l.decision,rival:l.warning.rival,members:group.map(p=>({id:p.id,slot:p.slot,name:p.name}))};
}
function resolve(s,p,d){
 const expected=p?.betrayal, actual=d?.betrayal;
 if(raw(s).resolved||!expected||!actual||actual.mode!==expected.mode||actual.rival!==expected.rival||!actual.resolved)return s;
 const l=raw(s),cost=expected.mode==='turn'?1:0;
 const road={...s.road,bond:Math.max(0,(s.road?.bond??5)-1)};
 return {...s,supply:Math.max(0,s.supply-cost),road,loyalty:{...l,resolved:expected.mode,roles:{...l.roles,bows:{label:'Longbows',status:'left',reasons:[]}},departure:{
 names:[...new Set([...(l.departure?.names??[]),...expected.members.map(p=>p.id)])],
 roles:[...new Set([...(l.departure?.roles??[]),'bows'])],
 reason:expected.mode==='turn'?'The Longbows turned at the crossing.':'The Longbows walked out at the crossing.'}}};
}
return {roles,price,observe,review,decide,named,raw,expedition,resolve};
});
