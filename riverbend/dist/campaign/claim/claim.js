(function(){
 'use strict';
 const R=window.RiverRoad,C=window.CrownClaim, crisis=new URLSearchParams(location.search).get('crisis')==='1', saveKey=crisis?'riverbend.campaign.claim.crisis.v1':C.SAVE, $=id=>document.getElementById(id);
 let storage;
 try{storage=window.localStorage;storage.getItem(saveKey);}catch{}
 let s=storage?C.read(storage,crisis):null;
 const create=(tag,copy,css)=>{const elt=document.createElement(tag);if(copy)elt.textContent=copy;if(css)elt.className=css;return elt;};
 const notice=copy=>{$('notice').hidden=!copy;$('notice').textContent=copy||'';};
 const root=$('content');
 if(crisis){if($('locationBrowse'))$('locationBrowse').href='../camp/?chapter=claim-crisis&view=map';$('claimCamp').href='../camp/?chapter=claim-crisis';$('returnCouncil').href='../succession/?crisis=1';}
 function link(copy,url,css='quiet'){const a=create('a',copy,css);a.href=url;return a;}
 function button(copy,act,css='quiet'){const b=create('button',copy,css);b.type='button';b.addEventListener('click',act);return b;}
 function company(){const E=window.RiverCompany;return E?.read(storage?.getItem(E.SAVE));}
 function put(next){try{storage.setItem(saveKey,JSON.stringify(next));s=next;return true;}catch{notice('Campaign progress could not be written in this browser.');return false;}}
 function live(){if(storage)s=C.read(storage,crisis)||s;}
 function change(next){if(next&&put(next))render(true);}
 function start(){
  if(!storage){notice('Browser storage is required to start the chapter.');return;}
  const carried=C.previous(storage,crisis);
  change({...C.start(carried),journeyId:newId()});
 }
 function heading(copy){const e=create('h2',copy);e.id='scene-title';e.tabIndex=-1;root.append(e);}
 function portrait(name,seal){
   const card=create('span',seal,'portrait'),img=create('img');img.alt='';img.src='../succession/portraits/'+name+'.webp';
   img.onerror=()=>img.remove();card.setAttribute('aria-hidden','true');card.append(img);return card;
 }
 function diplomat(p,speaker,quote,seal){
   const face=create('div',null,'diplomat'),words=create('div');
   const line=create('p',quote,'quote');
   words.append(window.RiverScenery?.speakerPlate(line,speaker,{role:'Council record',noListener:p==='rowan'})??line);
   face.classList.add('council-ribbon');face.append(portrait(p,seal),words);root.append(face);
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
  const notes=list.cloneNode(true);
  const entries=(s.records??[]).map(r=>{
   const row=create('li');row.append(create('p',C.sites[r.map].name+' · '+(r.outcome==='won'?'Victory':'Withdrawal or defeat')+' · '+r.payout+' silver paid.'));
   window.RiverMission?.result(row,r);list.append(row);return {record:r,name:C.sites[r.map].name,row};
  });
  if(s.pending){
   const p=s.pending,row=create('li');row.append(create('p','Awaiting the battle report.'));list.append(row);
   entries.push({record:{runId:p.runId,map:p.map},name:C.sites[p.map].name,row});
  }
  $('ledger').replaceChildren(list);
  window.RiverDispatchLedger?.mount($('ledger'),{entries,chapter:'III',prefix:'../',notes,continueTo:'#content',label:'Return to the Crossing'});
 }
 function roads(){
  const pins=$('pins'),list=$('map-roads');pins.replaceChildren();list.replaceChildren();
  const trip=s?.stage===3?currentTrip():null;
  Object.values(C.sites).forEach((site,i)=>{
   const active=s?.map===site.map,can=s?.stage===3&&!s.pending&&(!trip||trip.phase==='offer'||trip.target===site.map);
   const sel=()=>{
    live();const route=s?.stage===3?currentTrip():null;
    if(!route||route.phase==='offer'||route.target===site.map)change(C.setMap(s,site.map));
   };
   const p=button(null,sel,'pin');p.append(create('span',String(i+1),'marker'));p.style.left=site.pin[0]+'%';p.style.top=site.pin[1]+'%';
   p.dataset.status=active?'open':'locked';p.setAttribute('aria-label',site.name);p.setAttribute('aria-pressed',String(active));p.disabled=!can;
   pins.append(p);
   const b=button(null,sel,'road');b.append(create('strong',site.name),create('small',site.short));b.disabled=!can;
   if(trip&&trip.phase!=='offer'&&!active)b.title='The company already departed for '+trip.label+'.';
   b.setAttribute('aria-pressed',String(active));list.append(b);
  });
  const P=window.RiverParties,c=company();
  if(P&&c){let board=$('threePartyBoard');if(!board){board=create('section');board.id='threePartyBoard';list.after(board);}
   P.paint(pins,board,P.groups(c,{trip:J.active(c)??(s?J.get(c,tripKey()):null),terminal:!!s?.road?.ending,current:s?.records.at(-1)?.map??s?.carried?.at(-1)?.map??'riverbend'}));
  }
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
     if(C.sableBacking(s))root.append(create('p','Sable remembers you let her scouts leave. She’ll speak for a compact, not for a royal claim.','muted'));
   }
   const choices=create('div',null,'decision-list');
   for(const c of book.choices){
    const b=button(null,()=>{live();change(C.decide(s,c.id));},'decision');
    b.append(create('b',c.title),create('span',c.text),create('small',choiceLabel(c)+(C.affordable(s,c)?'':' · Not enough in the company’s stores')));
    b.disabled=!C.affordable(s,c);choices.append(b);
   }
   if(R&&book.id==='terms'){
    const leave=create('details',null,'scene-reference');
    leave.append(create('summary','Walk away without a compact'),create('p','Rowan leaves the succession to the others. This closes the run without a final battle. It does not broker shared rule.'),button('Confirm withdrawal from the council',()=>{live();const next=R.walk(s);if(next!==s)change(next);}));
    choices.append(leave);
   }
   root.append(choices,notes);
 }
 function newId(){return crypto.randomUUID?.()??('claim-'+Array.from(crypto.getRandomValues(new Uint8Array(14)),x=>x.toString(16).padStart(2,'0')).join(''));}
 const J=window.RiverTravel;
 const tripKey=()=>saveKey+':crossing:'+(s.journeyId??s.sourceRun??'first');
 const currentTrip=()=>J.get(J.read(storage),tripKey());
 function go(){
  if(crisis&&window.RiverCompany?.locked(storage)){notice('Finish or withdraw the other expedition before marching.');return;}
  live();const q=J.get(J.read(storage),tripKey()), packet=J.packet(q);
  if(q?.target!==s.map||!packet)return;
  const next=C.launch(s,newId());if(next)next.pending.travel=packet;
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
    actions.append(link('Reopen battlefield',C.url(s.pending),'action-primary'),button('Close unfinished field orders',()=>{
       live();
       const r=s?.pending&&receipt(s.pending.runId);
       const finished=r&&C.accept(s,r,company());
       if(finished){if(fileFinal(finished,r.runId))render(true);return;}
       change(C.retreat(s));
    }));
  }else {
    const spec={key:tripKey(),target:s.map,label:site.name,promise:window.RiverSave?.promise(s),href:location.pathname+location.search,camp:'../camp/?chapter='+(crisis?'claim-crisis':'claim'),penalty:'The Crossing is already in session. Enemy relief moves 8 seconds sooner.'};
    J.update(storage,v=>J.offer(v,spec.key,s.map,spec.label,spec.href,{origin:s.carried?.at(-1)?.map??'riverbend'}));
    J.render(root,storage,spec,()=>render(true));
    const q=J.get(J.read(storage),spec.key);
    if(q?.target===s.map&&J.packet(q))actions.append(button('Begin '+site.name,go,'action-primary'));
  }
  root.append(actions);
 }
 function ending(){
  const f=s.final;
  heading(f.title);root.append(create('p',f.text,'brief-copy'));window.RiverMission?.result(root,s.records.at(-1));
  if(f.rivalSpeaker===true)diplomat('sable','Captain Sable',f.rival,'⚑');
  else root.append(create('p',f.rivalSpeaker===false?f.rival:'The field report is one piece of the council’s record.','muted'));
  const evidence=create('section',null,'analysis-card');evidence.append(create('h3','What the council could put on record'));
  for(const line of f.evidence??C.hearingEvidence(s))evidence.append(create('p',line));
  root.append(evidence);
  if(f.peopleFirst)root.append(block(f.peopleFirst.vouch?'Rook vouches for Rowan':'Rook declines to vouch',f.peopleFirst.line,'witness hearing-word'));
  else if(s.peopleFirst)root.append(block('No statement from Rook','The council heard no testimony from the sergeant.','witness'));
  root.append(block('A choice carried forward',f.callback,'witness'),block('Iona’s position',f.bond,'witness'),block('Field dispatch',f.audit,'analysis-card'),
   block('First-order effect',f.immediate,'analysis-card'),block('The feedback loop',f.feedback,'analysis-card'),
   block('Opportunity cost',f.lesson,'lesson-card'));
  const D=window.RiverSceneDeck;
  if(D){
   const title=$('scene-title'), rundown=root.querySelector(':scope > .brief-copy');
   const rival=root.querySelector(':scope > .diplomat'), witness=root.querySelector(':scope > .hearing-word');
   const lines=[['Council record',f.text]];
   if(f.rivalSpeaker===true&&f.rival)lines.push(['Captain Sable',f.rival]);
   if(f.peopleFirst?.line)lines.push(['Rook',f.peopleFirst.line]);
   for(const item of [title,rundown,rival,witness])item?.classList.add('scene-deck-source');
   return D.mount(root,{title:f.title,eyebrow:'The Crossing · Final hearing',chapter:'Chapter III · The Crown at the Crossing',
    art:'council-hall',lines,tag:'Council record'});
  }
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
   if(!abandonTrip())return;
   change({...C.start(latest),journeyId:newId()});
  },'quiet');
  swap.disabled=!!s.pending;d.append(swap);root.prepend(d);
 }
 window.RiverInkWax?.install($('openInkWax'),()=>s,3);
 function showStage(){
  const D=window.RiverSceneDeck,head=$('scene-title');
  if(!D||!head||s?.stage>3||s?.road?.ending)return null;
  const speech=root.querySelector(':scope > .diplomat'),copy=speech?D.lines(speech.parentElement,'.diplomat .campaign-ribbon'):[];
  const brief=root.querySelector(':scope > .brief-copy');
  if(!copy.length&&brief)copy.push(['Campaign dispatch',brief.textContent]);
  const group=root.querySelector(':scope > .decision-list,:scope > .inline-actions');
  const cards=D.actions(group);
  if(group)for(const old of [...group.children].filter(node=>node.matches('button,a[href]')))old.classList.add('scene-deck-source');
  for(const old of [head,speech,!speech?brief:null])old?.classList.add('scene-deck-source');
  return D.mount(root,{title:head.textContent,eyebrow:s?.stage===3?'The Crossing · Field orders':'The Crossing · Council audience',
   chapter:'Chapter III · The Crown at the Crossing',art:root.dataset.backdrop||'council-hall',lines:copy,choices:cards,tag:s?.stage===3?'Field orders':'Council',cta:'Confirm decision →'});
 }
 function render(focus=false){
  const committed=s?.stage===3&&!s.pending?currentTrip():null;
  if(committed&&committed.phase!=='offer'&&s.map!==committed.target)put(C.setMap(s,committed.target));
  root.replaceChildren();resources();roads();
  window.RiverLocalBrief?.render($('locationBriefing'),{state:s,active:s?.stage===3&&!s.road?.ending?s.map:null,
   records:[...(s?.carried??[]),...(s?.records??[])],nativeURL:'#content',
   controlsLabel:'Go to the Crossing orders',
   instruction:s?.stage<3?'Read this briefing now. You can choose the final expedition after the audiences.':null});
  window.RiverScenery?.backdrop(root,s?.stage===3?(window.RiverScenery.mapArt[s.map]??'crossing'):'council-hall');
  if(R){
   const company=()=>window.RiverCompany.read(storage?.getItem(window.RiverCompany.SAVE));
   window.RiverRoadUI?.panel($('roadPanel'),s,3,company(),(id,choice)=>{
    live();const next=R.choose(s,3,company(),id,choice);if(next!==s)change(next);
   });
  }
  $('subtitle').textContent=s?'You can win a road without winning a realm.':'Decide who will rule, what it costs, and what survives the fight.';
  $('beat').textContent=!s?'The succession dossier':s.stage<3?'Audience '+(s.stage+1)+' of 3':s.stage===3?'The final dispatch':'The council record';
  if(s&&R?.read(s).ending){
   heading('Rowan leaves the council to others');
   for(const line of R.read(s).epilogue??[])root.append(create('p',line,'brief-copy'));
   if(focus)$('scene-title').focus();
   return;
  }
  if(!s){
   const carry=storage&&C.previous(storage,crisis);
   let earlier=null;
   try{earlier=JSON.parse(storage?.getItem(crisis?'riverbend.campaign.succession.crisis.v1':C.PREVIOUS)||'null');}catch{}
   if(earlier?.road?.ending==='dead'||earlier?.road?.ending==='retired'||earlier?.road?.party==='subordinate'){
    heading('Rowan is not standing for the council');
    root.append(create('p','This campaign already took a different road. Read its outcome in the Chapter II ledger.'),link('Return to Chapter II','../succession/'+(crisis?'?crisis=1':'')));
    return;
   }
   heading(carry?'A hearing at the crossing':'Begin at the council');
   diplomat('rowan','Captain Rowan',carry?'What we promised on the road is waiting for us in the council chamber.':'The crown is disputed. Elara lays claim to the seal, Cael to the army, and the houses are watching the company I raised.','♜');
   root.append(create('p',carry?'Continue with your Chapter II resources, pledges, and campaign history.':'No completed Chapter II ledger was found here. A standalone muster begins with a modest purse, no prior pledges, and no imported companion.','brief-copy'));
   const actions=create('div',null,'inline-actions'); const startButton=button(carry?'Continue from Chapter II':'Begin standalone muster',start,'action-primary');startButton.disabled=!storage;
   actions.append(startButton,link('Visit Chapter II','../succession/'+(crisis?'?crisis=1':'')));root.append(actions);
  }else if(s.stage<3)scene(C.current(s));else if(s.stage===3)prepareBattle();
  const stage=s?.stage===4?ending():showStage();
  if(s)continuity();
  if(focus)(stage?.heading??$('scene-title'))?.focus();
 }
 function receipt(id){try{return JSON.parse(storage.getItem(C.key(id)));}catch{return null;}}
 function fileFinal(next,id){
  if(!next)return false;
  next.records.at(-1).filedDay=company()?.day;
  if(!put(next))return false;
  try{storage.removeItem(C.key(id));}catch{/* The saved verdict already owns this receipt. */}
  return true;
 }
 function reconcile(){
  if(!storage)return;
  const params=new URL(location.href),requested=params.searchParams.get('result');
  const id=s?.pending?.runId;
  if(id&&(!requested||requested===id)){
   const next=C.accept(s,receipt(id),company());
   if(fileFinal(next,id))notice('Final field dispatch recorded.');
   else if(requested)notice('No verified dispatch was recorded. Reopen the battlefield to finish.');
  }
  if(requested){params.searchParams.delete('result');history.replaceState(null,'',params);}
 }
 function abandonTrip(){
  if(!s)return true;
  const key=tripKey(), c=J.read(storage);
  if(J.abandon(c,key)===c||J.update(storage,v=>J.abandon(v,key)))return true;
  notice('The current march could not be cleared. Try again before restarting the chapter.');
  return false;
 }
 $('restart').addEventListener('click',()=> $('restart-dialog').showModal());
 $('cancel').addEventListener('click',()=> $('restart-dialog').close());
 $('reset').addEventListener('click',()=>{
  live();
  if(window.RiverCompany?.locked(storage)){
   $('restart-dialog').close();notice('Finish or withdraw the active expedition before restarting.');return;
  }
  if(!abandonTrip()){$('restart-dialog').close();return;}
  try{storage.removeItem(saveKey);s=null;$('restart-dialog').close();notice();render(true);}catch{notice('This chapter could not be cleared in this browser.');}
 });
 window.addEventListener('pageshow',()=>{live();reconcile();render();});
 reconcile();render();
})();
