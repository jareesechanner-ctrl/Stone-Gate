/* A view over filed receipts. Selection changes only this panel; it never saves or files results. */
(function(root,make){
 const api=make();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.RiverDispatchLedger=api;
})(globalThis,()=>{
 'use strict';
 const placeArt={millbrook:'millbrook',oakenshield:'oakenshield',riverbend:'riverbend-castle',ashenford:'ashenford-town',frostcrag:'frostcrag-town',briar:'rain-road','briar-remnant':'rain-road'};
 const selected=new WeakMap(),formatTime=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
 function objectiveEvidence(raw={}){
  const result={};
  if(['linked','dispatch','escort'].includes(raw?.mode))result.mode=raw.mode;
  for(const key of ['stages','total','linkedHoldSeconds','peakLinkedZones','wagonPercent']){
   if(Number.isFinite(raw?.[key])&&raw[key]>=0&&(key!=='wagonPercent'||raw[key]<=100))result[key]=raw[key];
  }
  for(const key of ['dispatchRecovered','dispatchExtracted'])if(typeof raw?.[key]==='boolean')result[key]=raw[key];
  return Object.keys(result).length?result:undefined;
 }
 const signed=n=>n>0?'+'+n:n<0?'−'+Math.abs(n):String(n);
 const fmt=(label,n)=>Number.isFinite(n)?[label,signed(n)]:null;
 function read(record,name){
  const r=record??{},o=r.objectives??{},win=r.outcome==='won',loss=r.outcome==='lost';
  const raw=r.contract?.pct??r.elaraLedger?.pct??o.wagonPercent;
  const percent=Number.isFinite(raw)&&raw>=0&&raw<=100?raw:null;
  const day=Number.isSafeInteger(r.filedDay)&&r.filedDay>=1?r.filedDay:null;
  const ledger=Boolean(r.elaraLedger||o.ledgerEscort);
  const kind=typeof r.dossier?.kind==='string'?r.dossier.kind:'';
  const mode=ledger?'Ledger Escort':r.contract||o.mode==='escort'||kind.startsWith('wagon')?'Grain Escort':r.map==='riverbend'?'Siege Defense':o.mode==='linked'||kind.startsWith('crossroads')?'Linked Zone Control':o.mode==='dispatch'||typeof r.dispatchExtracted==='boolean'||['dispatch','not-extracted','dispatch-missing'].includes(kind)?'Dispatch Extraction':'Field Report';
  const status=win?'Victory':loss?'Loss':'Awaiting Report';
  const delivery=ledger?({intact:'Intact',damaged:'Delivered, uncertified',lost:'Not delivered'}[r.elaraLedger?.outcome]??(percent===100&&win?'Delivered':win||loss?'Incomplete':null)):percent===null?null:percent===100&&win?'Delivered':win||loss?'Incomplete':null;
  const duration=Number.isFinite(r.elapsedSeconds)&&r.elapsedSeconds>=0?formatTime(r.elapsedSeconds):null;
  const pay=r.silver??r.pay??r.payout??r.elaraLedger?.pay;
  const summary=percent!==null?(ledger?'Ledger':'Wagon')+' reached '+percent+'% of the route.':typeof r.reason==='string'&&r.reason.trim()?r.reason:r.description??r.dossier?.copy;
  const facts=[fmt(loss&&pay>0&&r.contract?'Salvage payout':'Silver',pay),fmt('Supply',r.supply),fmt('Renown',r.renown),duration?['Battle duration',duration]:null,delivery?['Delivery status',delivery]:null].filter(Boolean);
  return {name,status,day,mode,duration,summary,pay,ledger,delivery,percent,facts,art:placeArt[r.map]??null};
 }
 const element=(document,tag,copy,css)=>{const node=document.createElement(tag);if(copy!=null)node.textContent=copy;if(css)node.className=css;return node;};
 function mount(list,{entries=[],chapter='I',contract=null,notes=null,prefix='',continueTo,label,continueAction}={}){
  const host=list?.parentElement;if(!host)return;
  const doc=list.ownerDocument,el=(...args)=>element(doc,...args);
  host.classList.add('dispatch-ledger');
  for(const child of host.querySelectorAll(':scope > .dispatch-ledger-new'))child.remove();
  const frame=el('div',null,'dispatch-ledger-new dispatch-ledger-frame');
  const summary=el('div',null,'dispatch-ledger-summary');
  const count=entries.filter(e=>e.record?.outcome==='won'||e.record?.outcome==='lost').length;
  summary.append(el('p','Chapter '+chapter+' · '+count+' recorded '+(count===1?'battle':'battles'),'dispatch-ledger-count'));
  const road=doc.querySelector('[data-road-link]:not([hidden])');
  if(road){
   const link=el('a','Road & Company →','dispatch-ledger-road');link.href=road.getAttribute('href');summary.append(link);
  }
  frame.append(summary);
  if(contract){
   const party=el('section',null,'dispatch-ledger-charter'),bar=el('div',null,'dispatch-ledger-band');
   bar.append(el('h3','Reedmark Contract'),el('span','Signed Charter','dispatch-ledger-tag'));
   const body=el('div',null,'dispatch-ledger-charter-content');
   body.append(el('p','SIGNED BY','dispatch-ledger-kicker'),el('strong','Captain Rowan'),...Array.from(contract.children).filter(n=>n.tagName!=='STRONG').map(n=>n.cloneNode(true)));
   const terms=el('dl',null,'dispatch-ledger-facts dispatch-ledger-terms');
   for(const [key,label] of [['silver','Silver'],['supply','Supply'],['renown','Renown']]){
    if(contract.dataset[key]===undefined)continue;
    const n=Number(contract.dataset[key]);if(!Number.isFinite(n))continue;
    const cell=el('div');cell.append(el('dt',label+' on signing'),el('dd',signed(n)));terms.append(cell);
   }
   if(terms.childElementCount)body.append(terms);
   party.append(bar,body);frame.append(party);
  }
  if(notes?.childElementCount){
   const d=el('details',null,'dispatch-ledger-notes');
   d.append(el('summary','Company notes & commitments'),notes);frame.append(d);
  }
  const cols=el('div',null,'dispatch-ledger-columns');
  const nav=el('section',null,'dispatch-ledger-list'),band=el('div',null,'dispatch-ledger-band');
  band.append(el('h3','Recorded Dispatches'),el('span',String(count),'dispatch-ledger-count'));
  nav.append(band);
  const options=el('div',null,'dispatch-ledger-options'), insp=el('section',null,'dispatch-ledger-inspector');
  nav.append(options);insp.setAttribute('aria-label','Selected dispatch');insp.setAttribute('aria-live','polite');cols.append(nav,insp);frame.append(cols);host.append(frame);
  list.hidden=true;
  if(!entries.length){
   options.append(el('p',list.querySelector('.muted')?.textContent||'No dispatches have been filed.','dispatch-ledger-empty'));
   insp.append(el('h3','No field report yet'),el('p','Your orders and outcomes will be recorded here after a battle is filed.'));
   return;
  }
  const known=selected.get(list), keys=entries.map((e,i)=>e.record.runId??e.key??String(i));
  let current=keys.includes(known)?keys.indexOf(known):entries.length-1;
  const buttons=[];
  function inspector(i){
   current=i;selected.set(list,keys[i]);
   const e=entries[i],r=read(e.record,e.name);
   for(let j=0;j<buttons.length;j++)buttons[j].setAttribute('aria-pressed',String(i===j));
   insp.replaceChildren();
   const art=el('header',null,'dispatch-ledger-hero');
   if(r.art)art.style.setProperty('--dispatch-place','url("'+prefix+'assets/locations/'+r.art+'.webp")');
   const heading=el('div'),mark=el('div',null,'dispatch-ledger-mark');
   heading.append(el('p',[r.day!==null?'Day '+r.day:null,r.mode].filter(Boolean).join(' · '),'dispatch-ledger-kicker'),el('h3',r.name));
   const badge=el('span',r.status,'dispatch-ledger-tag');badge.dataset.result=e.record.outcome??'pending';
   mark.append(badge);
   const detail=[Number.isFinite(r.pay)?signed(r.pay)+' silver':null,r.duration].filter(Boolean).join(' · ');
   if(detail)mark.append(el('small',detail));
   art.append(heading,mark);insp.append(art);
   const body=el('div',null,'dispatch-ledger-inspect-body');
   if(r.percent!==null){
    const route=el('section',null,'dispatch-ledger-route'),caption=el('div',null,'dispatch-ledger-spread');
    const prompt=r.ledger?'Ledger route progress':'Cargo route progress';
    caption.append(el('h4',prompt),el('strong',r.percent+'%'));
    const bar=el('progress');bar.max=100;bar.value=r.percent;bar.setAttribute('aria-label',prompt);
    const ends=el('div',null,'dispatch-ledger-spread');ends.append(el('span','Departure · 0%'),el('span','Destination · 100%'));
    route.append(caption,bar,ends);body.append(route);
   }
   if(e.row){
    const details=el('div',null,'dispatch-ledger-report');
    for(const node of [...e.row.children])if(node.tagName!=='STRONG')details.append(node);
    if(details.childElementCount){body.append(details);e.details=[...details.children];}
    else if(e.details?.length){details.append(...e.details);body.append(details);}
   }else if(r.summary){
    const report=el('section',null,'dispatch-ledger-report');
    report.append(el('h4','What actually happened'),el('p',r.summary));body.append(report);
   }
   if(r.facts.length){
    const facts=el('dl',null,'dispatch-ledger-facts');
    for(const [title,value] of r.facts){const cell=el('div');cell.append(el('dt',title),el('dd',value));facts.append(cell);}
    body.append(facts);
   }
   if(continueTo&&label){
    const foot=el('div',null,'dispatch-ledger-footer');
    const a=el('a',label+' →');a.href=continueTo;
    if(typeof continueAction==='function')a.addEventListener('click',event=>{event.preventDefault();continueAction();});
    foot.append(el('small','Chapter '+chapter+' · Company record'),a);body.append(foot);
   }
   insp.append(body);
  }
  entries.forEach((e,i)=>{
   const r=read(e.record,e.name),b=el('button',null,'dispatch-ledger-option');
   b.type='button';
   const line=el('span',null,'dispatch-ledger-spread'),badge=el('span',r.status,'dispatch-ledger-tag');
   badge.dataset.result=e.record.outcome??'pending';line.append(el('strong',r.name),badge);b.append(line);
   const sub=[r.day!==null?'Day '+r.day:null,r.mode].filter(Boolean).join(' · '),detail=[Number.isFinite(r.pay)?signed(r.pay)+' silver':null,r.duration].filter(Boolean).join(' · ');
   if(sub)b.append(el('small',sub));
   if(r.percent!==null&&r.summary)b.append(el('small',r.summary));
   if(detail)b.append(el('span',detail,'dispatch-ledger-option-meta'));
   b.addEventListener('click',()=>inspector(i));buttons.push(b);options.append(b);
  });
  inspector(current);
 }
 return {mount,read,formatTime,objectiveEvidence};
});
