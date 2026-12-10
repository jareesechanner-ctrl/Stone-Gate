/* Local one-shot town assignments. Time passes when a battle result is filed. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RiverTownJobs=api;})(globalThis,()=>{
 'use strict';
 const people=Object.freeze([
  {id:'tessa',name:'Tessa',role:'Merchant',cost:2},
  {id:'neri',name:'Neri',role:'Runner',cost:1}
 ]);
 const jobs=Object.freeze([
  {id:'orders',name:'Stock the roadside market',who:'tessa',details:'Pay 1 supply now. Tessa returns after the next battle with 5 silver if the route holds, or 3 if it is lost.'},
  {id:'accounts',name:'Find the ferrymen’s records',who:'neri',details:'Neri returns after the next battle with 2 silver and 1 Reedmark trust. That trust can help win better contract terms.'}
 ]);
 const data=s=>s.town??{hired:[],assigned:[],reports:[]};
 const available=s=>s&&s.stage<3&&!s.pending;
 const positive=n=>Number.isFinite(n)?Math.max(0,n):0;
 function hire(s,id){
  const p=people.find(p=>p.id===id),t=data(s);
  if(!available(s)||!p||t.hired.includes(id)||s.silver<p.cost)return s;
  return {...s,silver:s.silver-p.cost,town:{...t,hired:[...t.hired,id]}};
 }
 function canAssign(s,j){
  const t=data(s);
  return !!(available(s)&&j&&t.hired.includes(j.who)&&!t.assigned.some(a=>a.who===j.who||a.id===j.id)&&
   !t.reports.some(r=>r.id===j.id)&&(j.id!=='orders'||s.supply>=1));
 }
 function assign(s,id){
  const j=jobs.find(j=>j.id===id),t=data(s);
  if(!canAssign(s,j))return s;
  return {...s,supply:s.supply-(j.id==='orders'?1:0),town:{...t,assigned:[...t.assigned,{id,who:j.who,due:s.stage+1}]}};
 }
 function resolve(s){
  const t=data(s);
  if(!t.assigned.some(a=>a.due<=s.stage))return s;
  const completed=t.assigned.filter(a=>a.due<=s.stage), waiting=t.assigned.filter(a=>a.due>s.stage);
  let silver=0,reedmark=0;
  const reports=completed.filter(a=>!t.reports.some(r=>r.id===a.id)).map(a=>{
   const report=s.records?.[a.due-1];
   if(a.id==='orders'){
    const paid=report?.outcome==='won'?5:3;silver+=paid;
    return {id:a.id,line:'Tessa brought back '+paid+' silver. '+(report?.outcome==='won'?'The open road brought buyers back.':'With the road closed, she sold locally for less.')};
   }
   silver+=2;reedmark+=1;
   return {id:a.id,line:'Neri returned with 2 silver and the ferry accounts. Reedmark trust +1.'};
  });
  return {...s,silver:s.silver+silver,trust:{...s.trust,reedmark:positive(s.trust?.reedmark)+reedmark},
   town:{...t,assigned:waiting,reports:[...t.reports,...reports]}};
 }
 function view(s){
  const t=data(s);
  return {people:people.map(p=>({...p,hired:t.hired.includes(p.id),busy:t.assigned.some(a=>a.who===p.id),ready:available(s)&&!t.hired.includes(p.id)&&s.silver>=p.cost})),
   jobs:jobs.map(j=>({...j,ready:canAssign(s,j),pending:t.assigned.some(a=>a.id===j.id),complete:t.reports.some(r=>r.id===j.id)})),reports:t.reports};
 }
 return {hire,assign,resolve,view};
});
