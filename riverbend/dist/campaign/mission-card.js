(function(root,f){const x=f();if(typeof module==='object'&&module.exports)module.exports=x;else root.RiverMission=x;})(globalThis,()=>{
'use strict';
const roles={line:'Ward Infantry',pikes:'Pike Guard',bows:'Longbows',horse:'Light Horse'};
const alive=p=>p?.state==='ready';
function members(c,q,{away=()=>false}={}){
 const absent=new Set(q.rear??[]), lead=q.summons&&q.pace!=='full'&&c.day<q.mainArrivalDay?new Set(q.vanguardUnits?.map(u=>u.slot)??[]):null;
 const group=Object.fromEntries(Object.keys(roles).map(k=>[k,[]]));
 for(const p of c.roster??[]){
  const role=p.slot?.split(':')[0];
  if(alive(p)&&!away(c,p)&&group[role]&&!absent.has(p.slot)&&(!lead||lead.has(p.slot)))group[role].push(p.name);
 }
 return Object.entries(group).filter(([,a])=>a.length).map(([k,a])=>[roles[k],a]);
}
const eta=(day,q,delay=0)=>day+Math.max(0,q.remaining??0)+Math.max(0,delay);
function actual(r){
 if(!r)return [];
 const o=r.objectives??{},rows=[];
 const reason=r.reason??r.description??r.dossier?.copy;
 if(reason)rows.push(reason.replace(/[.!?]+$/,'')+'.');
 if(r.contract&&Number.isFinite(r.contract.pct))rows.push('Cargo reached '+r.contract.pct+'% of the route.'+(r.contract.pct===100&&r.outcome==='won'?' Delivery recorded.':' No full delivery recorded.'));
 if(r.elaraLedger?.outcome)rows.push('Hal’s ledger: '+r.elaraLedger.outcome+'.');
 if(r.map==='riverbend'&&typeof o.keepCaptured==='boolean')rows.push(o.keepCaptured?'The keep fell.':'The keep did not fall.');
 if(!r.contract&&!r.elaraLedger&&Number.isFinite(o.wagonPercent))rows.push('Wagon reached '+o.wagonPercent+'% of the route.');
 if(o.mode==='linked'&&Number.isFinite(o.linkedHoldSeconds))rows.push('Linked zones held for '+Math.floor(o.linkedHoldSeconds)+' seconds.');
 if(typeof o.dispatchExtracted==='boolean'||typeof r.dispatchExtracted==='boolean'){
  rows.push((o.dispatchExtracted??r.dispatchExtracted)?'Dispatch extracted.':o.dispatchRecovered?'Dispatch recovered on the field but left behind.':'No dispatch extracted.');
 }
 return [...new Set(rows)];
}
function show(host,c,q,{promise,away}={}){
 const el=(tag,words)=>Object.assign(document.createElement(tag),{textContent:words});
 const card=el('section','');card.className='mission-ribbon';card.setAttribute('aria-label','Mission card');
 card.append(el('h4','Mission card'));
 const grid=el('dl','');
 const groups=members(c,q,{away});
 for(const [k,v] of [['Promise',promise??'No promise recorded'],['Deadline','Day '+q.due],['With Rowan',groups.length?groups.map(([role,a])=>role+' '+a.length).join(' · '):'No fit soldiers with Rowan']]){
  const d=el('div','');d.append(el('dt',k),el('dd',v));grid.append(d);
 }
 card.append(grid);
 if(groups.length){const list=el('details','');list.append(el('summary','See who is marching'),...groups.map(([role,a])=>el('p',role+': '+a.join(', '))));card.append(list);}
 if(q.summons)card.append(el('small','Roderic’s garrison is counted separately at Riverbend.'));
 host.append(card);
}
function result(host,r,guess=r?.shot){
 const rows=actual(r);if(!rows.length&&!guess)return;
 const el=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
 const card=el('section','');card.className='mission-ribbon';card.setAttribute('aria-label','Mission outcome');
 card.append(el('h4','What actually happened'),...rows.map(x=>el('p',x)));
 if(guess){card.append(el('p','Your call: '+guess.call),el('p','Recorded result: '+guess.actual));
  if(guess.events?.length){const list=el('ul','');list.append(...guess.events.map(x=>el('li',x)));card.append(el('p','Recorded obstacles'),list);}
 }
 host.append(card);
}
return {members,eta,actual,show,result};
});
