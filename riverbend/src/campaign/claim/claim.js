(function(){
 'use strict';
 const C=window.CrownClaim, crisis=new URLSearchParams(location.search).get('crisis')==='1', saveKey=crisis?'riverbend.campaign.claim.crisis.v1':C.SAVE, $=id=>document.getElementById(id);
 let storage;
 try{storage=window.localStorage;storage.getItem(saveKey);}catch{}
 let s=storage?C.read(storage,crisis):null;
 const create=(tag,copy,css)=>{const elt=document.createElement(tag);if(copy)elt.textContent=copy;if(css)elt.className=css;return elt;};
 const notice=copy=>{$('notice').hidden=!copy;$('notice').textContent=copy||'';};
 const root=$('content');
 if(crisis){$('claimCamp').href='../camp/?chapter=claim-crisis';$('returnCouncil').href='../succession/?crisis=1';}
 function link(copy,url,css='quiet'){const a=create('a',copy,css);a.href=url;return a;}
 function button(copy,act,css='quiet'){const b=create('button',copy,css);b.type='button';b.addEventListener('click',act);return b;}
 function put(next){try{storage.setItem(saveKey,JSON.stringify(next));s=next;return true;}catch{notice('Campaign progress could not be written in this browser.');return false;}}
 function live(){if(storage)s=C.read(storage,crisis)||s;}
 function change(next){if(next&&put(next))render(true);}
 function start(){
  if(!storage){notice('Browser storage is required to start the chapter.');return;}
  const carried=C.previous(storage,crisis);
  change(C.start(carried));
 }
 function heading(copy){const e=create('h2',copy);e.id='scene-title';e.tabIndex=-1;root.append(e);}
 function portrait(name,seal){
   const card=create('span',seal,'portrait'),img=create('img');img.alt='';img.src='../succession/portraits/'+name+'.webp';
   img.onerror=()=>img.remove();card.setAttribute('aria-hidden','true');card.append(img);return card;
 }
 function diplomat(p,speaker,quote,seal){
   const face=create('div',null,'diplomat'),words=create('div');
   words.append(create('strong',speaker,'quote-label'),create('p',quote,'quote'));
   face.append(portrait(p,seal),words);root.append(face);
 }
 function block(head,copy,css='lesson-card'){
   const el=create('div',null,css);el.append(create('strong',head),create('p',copy));return el;
 }
 function resources(){
  $('stats').hidden=!s; $('memory').hidden=!s;$('restart').hidden=!s;
  if(!s)return;
  for(const id of ['silver','supply','renown'])$(id).textContent=s[id];
  const list=create('ul');
  const first=s.opening==='rescue'?'Chapter II: aid given to the traveling families.':s.opening==='patronage'?'Chapter II: patronage accepted.':'No early pledge or witness was imported.';
  list.append(create('li',s.source),create('li',first),create('li','Pledge carried in: '+({free:'independent',elara:'Elara',cael:'Cael'}[s.pledge])));
  if(s.priorReport?.copy)list.append(create('li','Chapter II dispatch: '+s.priorReport.copy));
  if(s.region){
    const faction={rowan:'Rowan',grey:'Grey Company',greenwatch:'Greenwatch',emberheart:'Emberheart',reedmark:'Reedmark',open:'unclaimed'};
    list.append(create('li','In the council record: '+Object.entries(s.region).map(([name,owner])=>name[0].toUpperCase()+name.slice(1)+' · '+(faction[owner]||'unconfirmed')).join('; ')));
  }
  if(s.hero)list.append(create('li','Retainer: '+({mara:'Mara of Greenwatch',edwin:'Edwin of Emberheart'}[s.hero])));
  if(s.married||s.bond>=2)list.append(create('li',s.married?'The Reedmark marriage is on record. Iona retains her commission.':'Iona’s trust carried in. No betrothal was assumed.'));
  for(const card of C.books){
   const d=s.decisions[card.id]; if(!d)continue;
   list.append(create('li',d.label+' · '+(d.cost||d.supply?[d.cost?d.cost+' silver':'',d.supply?d.supply+' supply':''].filter(Boolean).join(', ')+' committed':'No immediate spend')));
  }
  if(s.records.length){const r=s.records[0];list.append(create('li',C.sites[r.map].name+' · '+(r.outcome==='won'?'Victory':'Withdrawal or defeat')+' · '+r.payout+' silver paid.'));}
  $('ledger').replaceChildren(list);
 }
 function roads(){
  const pins=$('pins'),list=$('map-roads');pins.replaceChildren();list.replaceChildren();
  Object.values(C.sites).forEach((site,i)=>{
   const active=s?.map===site.map,can=s?.stage===3&&!s.pending;
   const sel=()=>{live();change(C.setMap(s,site.map));};
   const p=button(null,sel,'pin');p.append(create('span',String(i+1),'marker'));p.style.left=site.pin[0]+'%';p.style.top=site.pin[1]+'%';
   p.dataset.status=active?'open':'locked';p.setAttribute('aria-label',site.name);p.setAttribute('aria-pressed',String(active));p.disabled=!can;
   pins.append(p);
   const b=button(null,sel,'road');b.append(create('strong',site.name),create('small',site.short));b.disabled=!can;
   b.setAttribute('aria-pressed',String(active));list.append(b);
  });
 }
 function choiceLabel(c){
  return c.cost||c.supply?[c.cost?c.cost+' silver':'',c.supply?c.supply+' supply':''].filter(Boolean).join(' · '):'No immediate cost';
 }
 function scene(book){
   heading(book.title);diplomat(book.portrait,book.speaker,book.quote,book.seal);
   const notes=create('details',null,'scene-reference');notes.append(create('summary','Strategy note · '+book.model),create('p',book.explain));
   if(book.id==='terms'){
     const choice=s.pledge==='free'?'You arrive without a prior family oath.':('Your Chapter II oath was to '+(s.pledge==='cael'?'Cael':'Elara')+'. Changing sides can cost council trust.');
     root.append(create('p',choice,'muted'));
   }
   const choices=create('div',null,'decision-list');
   for(const c of book.choices){
    const b=button(null,()=>{live();change(C.decide(s,c.id));},'decision');
    b.append(create('b',c.title),create('span',c.text),create('small',choiceLabel(c)+(C.affordable(s,c)?'':' · Not enough in the company’s stores')));
    b.disabled=!C.affordable(s,c);choices.append(b);
   }
   root.append(choices,notes);
 }
 function newId(){return crypto.randomUUID?.()??('claim-'+Array.from(crypto.getRandomValues(new Uint8Array(14)),x=>x.toString(16).padStart(2,'0')).join(''));}
 function go(){
  if(crisis&&window.RiverCompany?.locked(storage)){notice('Finish or withdraw the other expedition before marching.');return;}
  live();const next=C.launch(s,newId());
  if(next&&put(next))location.assign(C.url(next.pending));
 }
 function prepareBattle(){
  const site=C.sites[s.map];
  heading(site.name);
  root.append(create('p',site.detail,'brief-copy'));
  const p=C.prep(s), hero=({edwin:'Edwin',mara:'Mara'}[p.hero]||'no named retainer');
  root.append(block('Company orders',(p.prep==='guides'?'Field guides · cautious march':'War charter · aggressive march')+' · '+hero+' · '+(p.investment==='train'?'trained infantry':p.investment==='hire'?'hired file':'no extra investment')+'. Decide what evidence would change your commitment before you begin.'));
  const actions=create('div',null,'inline-actions');
  if(s.pending){
    actions.append(link('Reopen battlefield',C.url(s.pending),'action-primary'),button('Return to road selection',()=>{
       live();
       const r=s?.pending&&receipt(s.pending.runId);
       const finished=r&&C.accept(s,r);
       if(finished){if(put(finished))render(true);return;}
       change(C.retreat(s));
    }));
  }else actions.append(button('March to '+site.name,go,'action-primary'));
  root.append(actions);
 }
 function ending(){
  const f=s.final;
  heading(f.title);root.append(create('p',f.text,'brief-copy'));
  if(f.rivalSpeaker===true)diplomat('sable','Captain Sable',f.rival,'⚑');
  else root.append(create('p',f.rivalSpeaker===false?f.rival:'The field report is one piece of the council’s record.','muted'));
  root.append(block('A choice carried forward',f.callback,'witness'),block('Iona’s position',f.bond,'witness'),block('Field dispatch',f.audit,'analysis-card'),
   block('First-order effect',f.immediate,'analysis-card'),block('The feedback loop',f.feedback,'analysis-card'),
   block('Opportunity cost',f.lesson,'lesson-card'));
 }
 function continuity(){
  const prev=crisis&&storage?C.previous(storage,true):null;
  if(!C.newerLedger(s,prev))return;
  const d=create('details',null,'lesson-card');
  d.append(create('summary','This Chapter III save uses an older Chapter II run'),
   create('p','Keep playing this run, or archive it and start Chapter III with the latest choices and field report.'));
  const swap=button('Archive this save and use the latest ledger',()=>{
   live();const latest=C.previous(storage,true);
   if(!C.newerLedger(s,latest))return;
   if(window.RiverCompany?.locked(storage)){notice('Finish or withdraw the active expedition before switching ledgers.');return;}
   try{storage.setItem(saveKey+'.previous',JSON.stringify(s));}
   catch{notice('The older save could not be archived. Nothing was replaced.');return;}
   change(C.start(latest));
  },'quiet');
  swap.disabled=!!s.pending;d.append(swap);root.prepend(d);
 }
 function render(focus=false){
  root.replaceChildren();resources();roads();
  $('subtitle').textContent=s?'You can win a road without winning a realm.':'Decide who will rule, what it costs, and what survives the fight.';
  $('beat').textContent=!s?'The succession dossier':s.stage<3?'Audience '+(s.stage+1)+' of 3':s.stage===3?'The final dispatch':'The council record';
  if(!s){
   const carry=storage&&C.previous(storage,crisis);
   heading(carry?'A hearing at the crossing':'Begin at the council');
   diplomat('rowan','Captain Rowan',carry?'What we promised on the road is waiting for us in the council chamber.':'The crown is disputed. Elara lays claim to the seal, Cael to the army, and the houses are watching the company I raised.','♜');
   root.append(create('p',carry?'Continue with your Chapter II resources, pledges, and campaign history.':'No completed Chapter II ledger was found here. A standalone muster begins with a modest purse, no prior pledges, and no imported companion.','brief-copy'));
   const actions=create('div',null,'inline-actions'); const startButton=button(carry?'Continue from Chapter II':'Begin standalone muster',start,'action-primary');startButton.disabled=!storage;
   actions.append(startButton,link('Visit Chapter II','../succession/'+(crisis?'?crisis=1':'')));root.append(actions);
  }else if(s.stage<3)scene(C.current(s));else if(s.stage===3)prepareBattle();else ending();
  if(s)continuity();
  if(focus)$('scene-title').focus();
 }
 function receipt(id){try{return JSON.parse(storage.getItem(C.key(id)));}catch{return null;}}
 function reconcile(){
  if(!storage)return;
  const params=new URL(location.href),requested=params.searchParams.get('result');
  const id=s?.pending?.runId;
  if(id&&(!requested||requested===id)){
   const next=C.accept(s,receipt(id));
   if(next&&put(next))notice('Final field dispatch recorded.');
   else if(requested)notice('No verified dispatch was recorded. Reopen the battlefield to finish.');
  }
  if(requested){params.searchParams.delete('result');history.replaceState(null,'',params);}
 }
 $('restart').addEventListener('click',()=> $('restart-dialog').showModal());
 $('cancel').addEventListener('click',()=> $('restart-dialog').close());
 $('reset').addEventListener('click',()=>{
  try{storage.removeItem(saveKey);s=null;$('restart-dialog').close();notice();render(true);}catch{notice('This chapter could not be cleared in this browser.');}
 });
 window.addEventListener('pageshow',()=>{live();reconcile();render();});
 reconcile();render();
})();
