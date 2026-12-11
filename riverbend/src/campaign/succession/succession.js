(()=>{
'use strict';
const G=window.RiverRetainer;
const Briar=window.RiverBriar,L=window.RiverLoyalty,R=window.RiverRoad,C=window.Succession,J=window.RiverTownJobs,W=window.RiverCrisis,query=new URL(location.href).searchParams;
const trial=query.get('crisis')==='1', liveSave=trial?W.SAVE:C.SAVE, here=location.pathname+(trial?'?crisis=1':'');
const $=id=>document.getElementById(id);
const el=(tag,copy,style)=>{const n=document.createElement(tag);if(copy!=null)n.textContent=copy;if(style)n.className=style;return n;};
const openPanels=new Set();
function disclosure(key){const d=el('details');d.open=openPanels.has(key);d.addEventListener('toggle',()=>{
 if(!d.isConnected)return;if(d.open)openPanels.add(key);else openPanels.delete(key);
});return d;}
const link=(copy,path,style)=>{const a=el('a',copy,style);a.href=path;return a;};
function note(copy){$('notice').hidden=!copy;$('notice').textContent=copy;}
let store, state, chapterOne, compare=null;
try{
 store=window.localStorage;
 state=C.load(store.getItem(liveSave));
 chapterOne=JSON.parse(store.getItem(C.PREVIOUS)||'null');
 if(trial)compare=C.load(store.getItem(W.SAVE+'.last-completed'));
}catch{store=null;}
function save(next){if(!store||!next)return false;try{store.setItem(liveSave,JSON.stringify(next));state=next;return true;}catch{note('The company ledger could not be saved. Free some browser storage and try again.');return false;}}
function receive(){
 if(!store)return;
 if(state?.sidePending){
  const run=state.sidePending.runId,id=query.get('result')||run;
  if(id===run){
   let report;try{report=JSON.parse(store.getItem(C.receipt(run))||'null');}catch{}
   const next=Briar.sideAccept(state,report);
   if(next&&save(next)){store.removeItem(C.receipt(run));history.replaceState(null,'',here);note(next.briarCallback==='drove-off'?'The north road is clear.':'The company withdrew. You can still move the main column.');}
  }
  return;
 }
 if(!state?.pending)return;
 const id=query.get('result')||state.pending.runId;
 if(id!==state.pending.runId)return;
 try{
  const record=JSON.parse(store.getItem(C.receipt(id))||'null'), accepted=C.accept(state,record),next=accepted&&(J?.resolve(accepted)??accepted);
  if(next){
   // A finalized field receipt applies the consequence once; no departure on a preview.
   const final=L?.resolve(next,state.pending,record)??next;
   final.records.at(-1).filedDay=party()?.day;
   if(save(final)){reconcileDeparture();store.removeItem(C.receipt(id));history.replaceState(null,'',here);note('Dispatch recorded. The company moves forward.');}
  }
  else if(query.has('result'))note('There is no matching finished report. Reopen your expedition if needed.');
 }catch{note('The battle report could not be read.');}
}
if(trial){$('companyCamp').href='../camp/?chapter=crisis';if($('locationBrowse'))$('locationBrowse').href='../camp/?chapter=crisis&view=map';}
receive();
function change(fn){if(save(fn(state)))render();}
function button(label,fn,disabled=false,primary=false){
 const b=el('button',label,primary?'primary':'');b.type='button';b.disabled=disabled;b.onclick=fn;return b;
}
function portrait(id){
 const [name,title,mark]=C.cast[id], line=el('div',null,'portrait'), face=el('span',mark,'face'), text=el('div');
 face.setAttribute('aria-hidden','true');const im=new Image();im.src='portraits/'+id+'.webp';im.alt='';im.onerror=()=>im.remove();face.append(im);
 text.append(el('h3',name),el('p',title));line.append(face,text);return line;
}
const objectiveName=Object.fromEntries(Object.entries(W.objectives).map(([map,objective])=>[map,objective.label]));
function fresh(prior,crisis=trial){return {...C.fresh(prior,crisis),journeyId:uuid()};}
function journeyKey(){
 return liveSave+':'+state.stage+':'+(state.records.at(-1)?.runId??state.journeyId??state.previous?.at(-1)?.runId??'first');
}
function journey(){
 const travel=window.RiverTravel;
 return travel.get(travel.read(store),journeyKey());
}
function battleMap(){
 const trip=journey();
 return state.pending?.map??(trip&&trip.phase!=='offer'?trip.target:C.route(state));
}
function drawMap(){
 const P=window.RiverParties,c=party();
 if(P&&c)P.paint($('twoPartyPins'),$('twoPartyBoard'),P.groups(c,{trip:window.RiverTravel.active(c)??(state?window.RiverTravel.get(c,journeyKey()):null),terminal:!!state?.road?.ending,current:state?.records.at(-1)?.map??'riverbend'}));
 const route=state?.crisis?[0,1,2].map(i=>state.records[i]?.map??(state.stage===i?battleMap():null)):C.maps;
 $('route').replaceChildren(...route.map((id,i)=>{
  const li=el('li'),rec=state?.records[i];if(state?.stage===i)li.setAttribute('aria-current','step');
  li.append(el('strong',String(i+1)+' · '+(id?C.names[id]:'Route not yet set')),el('span',rec?rec.outcome==='won'?'Secured':'Objective unresolved':state?.stage===i?(id?objectiveName[id]:'Choose your commission'):'Ahead'));return li;
 }));
}
function regional(){
 const pane=$('regional'),w=state?.crisis;pane.replaceChildren();if(!w)return;
 const head=el('h3','The region moves'),counter=el('p','Political turns resolved: '+w.day+' / 3','muted');
 const details=disclosure('regional');details.append(el('summary','Territory and provisions'));
 const list=el('ul'),stocks=el('ul');
 for(const [site,name] of Object.entries(W.places))list.append(el('li',name+' · '+W.titles[w.posts[site]]));
 for(const [id,n] of Object.entries(w.stocks))stocks.append(el('li',W.titles[id]+' · '+n+' supply'));
 details.append(list,stocks);
 const feed=el('ul');
 for(const line of w.log.filter(l=>l.day===w.day).slice(-5))feed.append(el('li',line.text));
 pane.append(head,counter);if(feed.children.length)pane.append(feed);
 pane.append(details);
}
function drawPurse(){
 $('purse').replaceChildren(...[['Silver','silver',12],['Supply','supply',3],['Renown','renown',0]].map(([label,id,fallback])=>{
  const p=el('div');p.append(el('dt',label),el('dd',String(state?.[id]??fallback)));return p;
 }));
}
function company(){
 const p=$('company');p.replaceChildren();if(!state)return;
 const d=disclosure('company'),current=state.hero?C.cast[state.hero][0]:'No appointed retainer';
 d.append(el('summary','Company, recruits & house loyalties'),portrait('rowan'),
  el('p',current+' · Training '+(state.trained?'complete':'not purchased')),
  el('p','Greenwatch '+state.trust.greenwatch+' · Emberheart '+state.trust.emberheart+' · Reedmark '+state.trust.reedmark,'muted'));
 if(!state.pending&&!C.done(state)){
  for(const [id,clan] of [['mara','greenwatch'],['edwin','emberheart']]){
   const folio=el('section');folio.append(portrait(id),el('p',id==='mara'?'With Mara standing, Ward Infantry’s settled Shield Wall takes 20% less frontal melee damage.':'With Edwin standing, Ward Infantry recovers 18% faster through the first 12 seconds of melee contact.','muted'),button(state.hero===id?'Selected for battle':state.trust[clan]>=2?'Appoint '+C.cast[id][0]:'Needs 2 '+clan+' trust',()=>change(s=>C.hero(s,id)),state.hero===id||state.trust[clan]<2)); d.append(folio);
  }
  if(state.hero)d.append(button('Keep retainer in camp',()=>change(s=>C.hero(s,null))));
  const g=el('div',null,'group');
  g.append(button('Train the company · 3 silver',()=>change(s=>C.invest(s,'train')),state.trained||state.silver<3||state.investment==='hire'),
   button('Hire a relief file · 2 silver',()=>change(s=>C.invest(s,'hire')),state.silver<2||state.investment==='hire'));
  d.append(g,el('p','Training reduces casualty morale loss for Ward Infantry and Pike Guard by 25%, and carries forward. Hiring adds one Longbow for the next battle, up to 7. An appointed retainer leads Ward Infantry.','muted'));
 }
 p.append(d);
 if(J){
  const v=J.view(state),board=disclosure('town');board.append(el('summary','Town jobs & non-combat hires'));
  const placePlate=window.RiverScenery?.plate('granary-office');if(placePlate)board.append(placePlate);
  for(const person of v.people||[]){
   const row=el('div',null,'group');row.append(el('p',person.name+' · '+person.role));
   if(!person.hired)row.append(button('Hire '+person.name+' · '+person.cost+' silver',()=>change(s=>J.hire(s,person.id)??s),!!state.pending||C.done(state)||state.silver<person.cost));
   else row.append(el('p',person.busy?'Assigned':'Available for town work','muted'));
   board.append(row);
  }
  for(const job of v.jobs||[]){
   board.append(el('p',job.name+' · '+job.details),button((job.complete?'Completed · ':job.pending?'Assigned · ':'Assign ')+job.name,()=>change(s=>J.assign(s,job.id)??s),!job.ready||!!state.pending||C.done(state)));
  }
  for(const report of v.reports||[])board.append(el('p',typeof report==='string'?report:(report.line||report.text||report.message||report.title||'')));
  p.append(board);
 }
}
function log(){
 const list=$('records'),entries=[];list.replaceChildren();
 if(!state?.records.length&&!state?.pending)list.append(el('li','No dispatches yet.','muted'));
 for(const r of state?.records??[]){
  const li=el('li'),d=disclosure('report-'+r.runId);
  li.append(el('strong',C.names[r.map]+' · '+(r.outcome==='won'?'Victory':'Defeat')),el('p',r.choice+' · '+r.pay+' silver earned','muted'));
  window.RiverMission?.result(li,r);
  for(const event of (r.events??[]))li.append(el('p',event));
  d.append(el('summary',r.lesson.model+' · Reflect on the outcome'));
  if(r.lesson.prediction)d.append(el('p','Your forecast: '+r.lesson.prediction));
  d.append(el('p','Observed: '+r.lesson.evidence),el('p',r.lesson.question));
  li.append(d);list.append(li);entries.push({record:r,name:C.names[r.map],row:li});
 }
 if(state?.pending){
  const p=state.pending,row=el('li');row.append(el('p','Awaiting the battle report.'));list.append(row);
  entries.push({record:{runId:p.runId,map:p.map},name:C.names[p.map],row});
 }
 window.RiverDispatchLedger?.mount(list,{entries,chapter:'II',prefix:'../',continueTo:'#audience',label:'Return to council'});
}
// Only the authored conversation is staged. The original controls retain
// their live eligibility and reducers; utility text stays beside the stage.
function stageTalk(host,{title,art,lines,controls=[],hide=[],tag='Reply',cta='Give your answer →',note}){
 const D=window.RiverSceneDeck;if(!D||!lines.length)return;
 const choices=controls.map(D.action).map(o=>{
  if(o.effect||o.quote||!o.label.includes(' · '))return o;
  const [label,...effects]=o.label.split(' · ');
  return {...o,labelShort:label,effect:effects.join(' · ')};
 });
 for(const node of [...hide,...controls])node?.classList.add('scene-deck-source');
 const mount=el('div');host.append(mount);
 D.mount(mount,{title,eyebrow:'Chapter II · '+tag,chapter:'The Price of a Crown',art,lines,choices,tag,cta,note});
}
function diplomacy(p){
 if(state.stage===1){
  const d=disclosure('iona'), face=portrait('iona'), opening=el('p','“I’d rather know where you’re going than be named in a contract I haven’t read.”');
  d.append(el('summary','Speak with Iona'),face,opening);
  const controls=[], spoken=[['Lady Iona',opening.textContent]], hide=[face,opening];
  if(state.relationship){
   const response=el('p',({assign:'“I’ll lead the talks. Put the commission in my name and don’t mistake my answer for a promise of marriage.”',court:'“Yes, I’d like to see you when you’re not asking me to sign something. Let’s not call it an engagement.”',business:'“Then let’s speak about the crossing. I won’t ask you for more than that.”'})[state.relationship]);
   d.append(response);hide.push(response);spoken.push(['Lady Iona',response.textContent]);
  }
  else{
   const g=el('div',null,'group');
   g.append(button('Ask her to negotiate separately · +2 Reedmark trust',()=>change(s=>C.speak(s,'assign'))),
    button('Ask if she wants to court · +2 bond',()=>change(s=>C.speak(s,'court'))),
    button('Keep this about the contract',()=>change(s=>C.speak(s,'business'))));
   d.append(g);controls.push(...g.querySelectorAll('button'));
  }
  stageTalk(d,{title:'Speak with Iona',art:'council-hall',lines:spoken,controls,hide});p.append(d);
 }
 if(state.stage===2){
  const d=disclosure('pledges'), face=portrait('cael');d.append(el('summary','Promises at the council'),face);
  const g=el('div',null,'group');
  if(state.pledge==='free'&&(!state.married||state.crisis)){
   g.append(button('Pledge to Elara · +1 renown',()=>change(s=>C.pledge(s,'elara'))));
   if(!state.married)g.append(button('Pledge to Cael · +3 silver',()=>change(s=>C.pledge(s,'cael'))));
   else g.append(el('p','Your household agreement keeps Reedmark out of Cael’s oath.'));
  }
  else if(state.pledge!=='free')g.append(el('p','You have pledged to '+(state.pledge==='elara'?'Elara.':'Cael.')));
  d.append(g);
  stageTalk(d,{title:'An oath before the council',art:'council-hall',lines:[['Council clerk',state.pledge==='free'?'“The ledger is open. Speak an oath if you intend to keep it.”':'“Your oath to '+(state.pledge==='elara'?'Elara':'Cael')+' is on the record.”']],
   controls:[...g.querySelectorAll('button')],hide:[face,...(state.pledge==='free'?[]:[...g.querySelectorAll('p')])],tag:'Council oath'});
  const privateTalk=el('section',null,'council-exchange');
  if(state.crisis&&state.relationship==='court'&&!state.privateReply&&!state.proposal){
   privateTalk.append(portrait('iona'),el('p',state.records.at(-1)?.outcome==='won'?'“They told me what you won. I asked them how you were.”':'“You don’t have to turn the retreat into a victory for me. How are you?”'));
   privateTalk.append(button('“Sit with me. I’ll tell you what it was like.”',()=>change(s=>C.followCourt(s,'honest'))),
    button('“Not tonight. I’d rather just sit here.”',()=>change(s=>C.followCourt(s,'quiet'))));
  }else if(state.bond>=2){
   privateTalk.append(portrait('iona'),el('p',state.proposal==='declined'?(state.proposalReason==='time'?'“I meant it when I said I wanted to know you better. I didn’t mean I was ready to marry.”':'“I won’t marry into an oath that puts Reedmark under Cael. I’ll still speak for our work together.”'):
    state.married?'“I’ll stand with you, not behind your claims. Let’s announce it together.”':state.proposal==='not now'?'You leave the possibility open. Neither of you owes the court an answer.':'Iona makes it clear that if you ask, she will give you her honest answer.'));
   if(!state.proposal)privateTalk.append(button('Ask about marriage',()=>change(s=>C.marriage(s,'propose'))),button('Leave it open',()=>change(s=>C.marriage(s,'leave'))));
  }
  if(privateTalk.childElementCount){
   const words=[...privateTalk.querySelectorAll(':scope > p')], face=privateTalk.firstElementChild;
   stageTalk(privateTalk,{title:'A word with Iona',art:'council-hall',lines:words.map(n=>[n.textContent.startsWith('“')?'Lady Iona':'Company record',n.textContent]),
    controls:[...privateTalk.querySelectorAll(':scope > button')],hide:[face,...words],tag:'Private audience'});
   d.append(privateTalk);
  }
  p.append(d);
 }
}
function uuid(){return crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');}
function reconcileDeparture(){
 const d=state?.loyalty?.departure;
 if(d&&!window.RiverCompany?.applyDeparture(store,d)){note('The departure is on record. Reload the ledger before marching.');return false;}
 return true;
}
function party(){return window.RiverCompany?.read(store?.getItem(window.RiverCompany.SAVE));}
function review(){
 if(!state||!L)return;
 reconcileDeparture();
 const c=party();
 const next=L.review(state,c?{...c,roster:c.roster.filter(p=>!G?.away(c,p))}:c);
 if(next!==state)save(next);
}
function granary(parent,tripKey){
 const J=window.RiverTravel, c=party(), q=c&&J.get(c,tripKey), r=c?.guildWatch;
 if(!G||!c||state.stage!==2||state.pending||!q||r&&r.key!==tripKey)return;
 const e=el('section',null,'travel-card'), day=c.day;
 e.id='granaryWatch';e.append(el('span','OPTIONAL GUILD RETAINER','label'),el('h3',r?.phase==='summons'?'A rider from '+r.name:'The Granary Watch'));
 const act=(label,fn,disabled=false)=>button(label,()=>{if(J.update(store,v=>window.RiverCompany.locked(store)?v:fn(v)))render();},disabled);
 if(!r){
  if(q.phase!=='offer'||J.active(c))return;
  const ledger=disclosure('granary-offer');ledger.append(el('summary','Read the Guild’s offer'),el('p','“Watch the flour for five nights. We’ll pay whoever holds the keys.”'),el('p','2 camp coin a day, paid before wages. The officer and their squad stay at the granary and cannot muster with Rowan. Keep at least one fit squad with the column.'));
  const status=L?.raw(state)?.roles?.bows?.status;
  for(const [name,o] of Object.entries(G.officers))ledger.append(act('Post '+name+' · '+o.label,v=>G.sign(v,tripKey,name,status==='disaffected'),!G.eligible(c,name)));
  ledger.append(el('p','No obligation to accept. Iona’s expedition remains available.','muted'));e.append(ledger);
  const D=window.RiverSceneDeck;
  if(D){
   const choices=D.actions(ledger).map(o=>({...o,label:o.label.split(' · ')[0],effect:o.label.split(' · ').slice(1).join(' · ')}));
   const details=[...ledger.querySelectorAll('p')];
   ledger.replaceChildren(ledger.firstElementChild);
   D.mount(ledger,{title:'The Granary Watch',eyebrow:'Riverbend · Guild retainer',chapter:'Chapter II · The Price of a Crown',art:'granary-office',
    lines:[['Guild offer',details[0].textContent]],note:details[1].textContent,choices,tag:'Retainer',cta:'Post the watch →',extras:[details[2]]});
  }
 }else{
  const present=c.roster.filter(p=>r.members.includes(p.id)&&!['dead','departed'].includes(p.state));
  e.append(el('p',(r.phase==='closed'?'The watch has rejoined the company.':present.length+' soldiers away with '+r.name+'.')+
   (r.phase==='returning'?' Expected back Day '+r.arrives+'.':['posted','holding','reinforcing','summons'].includes(r.phase)?' Final stipend Day '+r.expires+'.':'')+
   (r.broken?' The Guild ended the deal.':'')));
  if(r.phase==='summons'){
   e.append(el('blockquote',G.officers[r.name].report),el('p','Relief deadline Day '+r.deadline+' · Granary ETA Day '+(day+r.eta)+' · Ashenford arrival Day '+(day+2*r.eta+q.remaining)+' / due Day '+q.due+' · Witness leaves after Day '+r.witnessDue+'.'),el('p',G.officers[r.name].risk,'muted'));
   e.append(act('Ride back to reinforce'+(day+r.eta>r.deadline?' · too late to relieve the post':''),v=>G.reply(v,'ride')),
    act('Order them to hold alone',v=>G.reply(v,'hold')),act('Pull them out · forfeit the remaining pay',v=>G.reply(v,'pull')));
   const report=e.querySelector('blockquote');
   stageTalk(e,{title:'A rider from '+r.name,art:'granary-office',lines:[[r.name,report.textContent]],controls:[...e.querySelectorAll(':scope > button')],hide:[report],tag:'Urgent dispatch'});
  }else{
   const detour=day<(r.resumeDay??0);
   if(detour)e.append(el('p','You are off the Ashenford road until Day '+r.resumeDay+'. The original deadline still runs.'));
   if(r.phase==='holding')e.append(el('p','Expect an answer from the watch on Day '+r.deadline+'.'));
   if(r.witness==='heard')e.append(el('p','Statement filed: the tally clerk saw Guild carts marked for the east road. He did not see who ordered the shipment.'));
   if(r.witness==='missed')e.append(el('p','The witness left. No statement was filed.'));
   if(r.witness==='open'){
    e.append(el('p','An optional granary witness waits at your destination through Day '+r.witnessDue+'.'));
    if(!detour&&['arrival','ready'].includes(q.phase))e.append(act('Hear the granary witness',v=>G.hear(v)));
   }
   if(q.phase==='ready'&&(detour||!['closed'].includes(r.phase)))e.append(act('End the Day · Wages and watch',v=>J.end(v,tripKey)));
  }
  const last=c.log.find(line=>/Granary Watch|(?:watch|Guild) .{0,90}|granary/.test(line));
  if(last)e.append(el('p',last,'muted'));
 }
 parent.append(e);
}
function peopleFirst(parent){
 const F=window.RiverPeopleFirst,c=party();if(!F||state.pending)return;
 const done=state.peopleFirst;
 if(!F.canOffer(state,c)&&!(done&&state.stage===1))return;
 const e=el('section',null,'mission-ribbon');e.setAttribute('aria-label','People First callback');
 e.append(el('h4','Sable’s offer · The tired watch'));
 if(done){
  if(F.available(c))e.append(el('p',F.reaction[done.outcome]));
  e.append(el('p',done.choice==='break'?'4 silver paid. Company bond fell.':done.choice==='relief'?'2 silver paid for relief. Your word stands.':'Job refused. No pay. Your word stands.'));
 }else{
  e.append(el('blockquote','“Four silver if Rook takes the night watch across now. Don’t wait for relief. By daylight the job won’t be worth two.”'),
   el('p','Rook puts his glove on the manifest. “They’ve done two watches already. You said you wouldn’t spend us to save a cargo.”'));
  for(const [id,label] of [
   ['relief','Pay for relief · −2 silver · keep People First'],
   ['refuse','Refuse the job · forfeit all pay · keep People First'],
   ['break','Take Sable’s terms · +4 silver · break People First, −1 company bond']
  ])e.append(button(label,()=>change(s=>F.choose(s,party(),id)),id==='relief'&&state.silver<2));
 }
 const D=window.RiverSceneDeck;
 if(D){
  const children=[...e.children],text=children.filter(n=>n.matches('p,blockquote'));
  const choices=D.actions(e).map(o=>({...o,label:o.label.split(' · ')[0],effect:o.label.split(' · ').slice(1).join(' · ')}));
  e.replaceChildren();
  D.mount(e,{title:'Sable’s offer · The tired watch',eyebrow:'Riverbend · A second contract',chapter:'Chapter II · The Price of a Crown',art:'camp',
   lines:text.map((n,i)=>[done?'Company record':i?'Rook':'Sable',n.textContent]),choices,tag:'People First',cta:'Give your answer →'});
 }
 parent.append(e);
}
function audience(){
 const p=$('audience');p.replaceChildren();
 const backdrop=state?.road?.ending==='dead'?'shuttered-yard':state?.road?.ending||['alone','subordinate'].includes(state?.road?.party)?'ashes':
  !state?'gate-castle':state.stage===0?'gate-castle':state.stage===1?'riverbend':'council-hall';
 window.RiverScenery?.backdrop(p,backdrop);
 if(state&&R&&(R.read(state).ending||R.ctx(state,2,party()).alone)){
  p.append(el('span','COMPANY RECORD','label'),el('h2',R.read(state).ending?'The road ends here':'No company to muster'),
   el('p',R.read(state).ending?'Your current run is closed. The outcome is in Road & Company.':'Choose paid subordinate work, a local introduction, or retirement in Road & Company. No army will be assigned.'));
  if(R.read(state).ending)p.append(button('Archive this run and start Chapter II again',()=>{
   if(!window.confirm('Archive this ending and begin a new Chapter II run? The shared company’s wounds and memorial stay.'))return;
   try{store.setItem(liveSave+'.last-ending',JSON.stringify(state));if(save(fresh(state.previous||state.road?.contract==='declined'?chapterOne:null)))render();}
   catch{note('The ending could not be archived. Nothing was replaced.');}
  },!store));
  return;
 }
 if(!state){
  p.append(el('span','The succession','label'),el('h2','A client becomes a claimant'),portrait('rowan'),
   el('p','Your father’s seat is empty, but Rowan’s name means more at a pay table than in a throne room. The campaign begins with a company, a contract, and two siblings who each say the realm has already chosen.'));
  if(chapterOne?.road?.contract==='declined')p.append(button('Take Sable’s overflow job',()=>{
    const n=fresh(chapterOne);
    if(save({...n,silver:Math.min(n.silver,8)}))render();
  },!store,true));
  if(C.importable(chapterOne))p.append(button('Continue from your Chapter I campaign',()=>{if(save(fresh(chapterOne)))render();},!store,true));
  p.append(button(C.importable(chapterOne)?'Start Chapter II without importing':'Start Chapter II with a fresh company',()=>{if(save(fresh(null)))render();},!store));
  if(trial)p.append(el('p','This crisis keeps a separate chapter save. Your company roster is shared; finish any active expedition before marching.','muted'));
  else p.append(link('Try the living succession crisis','?crisis=1','quiet'));
  if(!C.importable(chapterOne))p.append(el('p','No finished Chapter I was found in this browser. Starting fresh won’t change that chapter.','muted'));
  return;
 }
 if(C.done(state)){
  const e=C.settlement(state);
  p.append(el('span','CHAPTER II COMPLETE','label'),el('h2','The council calls'),portrait('rowan'),el('p',e.summary),
   el('p','Council leverage: '+e.leverage+' · '+(e.heir?'Reedmark household enters the next chapter.':'The company bears your name into the next chapter.')),
   link('Continue to Chapter III · The Crown’s Claim','../claim/'+(state.crisis?'?crisis=1':''),'primary'));
  if(state.crisis){
   const again=disclosure('replay');
   again.append(el('summary','Replay with a different allegiance'),
    el('p','Archive this Chapter II run and start another. Your company’s injuries and memorial stay on record. Chapter III saves are not reset.'));
   again.append(button('Archive this run and replay',()=>{
    if(window.RiverCompany?.locked(store)){note('Finish your active expedition before starting a replay.');return;}
    try{store.setItem(W.SAVE+'.last-completed',JSON.stringify(state));compare=state;
     if(save(fresh(state.previous?chapterOne:null,true)))render();}
    catch{note('Could not archive this run. Your current chapter was not replaced.');}
   }));
   p.append(again);
   if(compare?.crisis)p.append(el('p','Previous run: '+compare.records.map(r=>C.names[r.map]).join(' → '),'muted'));
  }
  return;
 }
 const scene=C.scenes[state.stage],map=battleMap(),crisis=state.crisis;
 const sceneTitle=crisis&&state.stage===2?'The Road to the Witnesses':scene.title;
 p.append(el('span','ACT '+(state.stage+1)+' / 3','label'),el('h2',sceneTitle));
 const exchange=el('div',null,'council-exchange council-ribbon');
 exchange.append(portrait(scene.speaker));p.append(exchange);
 if(state.stage===0&&state.previous){
  const [approach,hold,frontier]=state.previous;
  const rules=window.RiverbendCampaign;
  const siege=rules.siegeAftermath({...hold,objectives:{keepCaptured:hold.keep,marketCaptured:hold.market}});
  const memory=approach.outcome==='won'&&approach.contract?.pct===100?' Iona remembers who brought in the grain.':approach.contract?.partial?' Iona paid the crossing installment and has no grain receipt.':'';
  const road=frontier?rules.frontierAftermath(frontier.map,frontier.outcome==='won',{stages:frontier.stages}):'';
  const checkpoint=el('div',undefined,'chapter-one-dispatch');
  checkpoint.append(el('p',siege+memory,'muted'));
  if(road)checkpoint.append(el('p',road,'muted'));
  p.append(checkpoint);
 }
 if(state.stage===0){
  const ledger=Briar?.memory(state);
  if(ledger)p.append(el('p',ledger,'dialogue-facts'));
  if(state.rodericIntel?.observation==='guild-iron'){
   const lead=disclosure('roderic-watch');lead.append(el('summary','Open Roderic’s outer-watch report'),el('p','The watch saw iron carried past the east ford in unmarked guild wagons. No crest or signed order identified the sender.'),el('p','This is a lead for the guild tallies, not evidence that Cael ordered the siege.','muted'));p.append(lead);
  }
  const venn=C.vennMemory(state);if(venn)p.append(el('p',venn,'muted'));
 }
 if(state.stage>0&&state.records.at(-1)?.sableSpared)p.append(el('p','The field report records that Sable’s people were allowed to leave with their wounded.','muted'));
 if(state.stage>0)window.RiverMission?.result(p,state.records.at(-1));
 const spoken=crisis&&state.stage===0?'“When you left, I kept your seat at supper for a month,” Elara says. “Now Cael wants Father’s, and the people at Oakenshield would just like a road home.”':
  crisis&&state.stage===2?'“The council needs somebody who was there,” Iona says. “We can bring the evidence ourselves, or keep the crossroads open long enough for the witnesses to come to us.”':scene.text;
 const words=el('p',spoken,'scene-quote');
 exchange.append(window.RiverScenery?.speakerPlate(words,C.cast[scene.speaker]?.[0]||scene.speaker,{role:'Succession audience',noListener:scene.speaker==='rowan'})??words);
 if(crisis&&state.stage===0&&!crisis.signal){
  p.append(el('p','Choose whose message to carry. It affects the houses’ first moves, but is not a final oath.'));
  const replies=el('div',null,'choices');
  for(const [id,label] of [['elara','“Elara can count on me at the crossroads.”'],['cael','“Cael can use my name at the crossing.”'],['free','“I’ll take the work, not a banner.”']])
   replies.append(button(label,()=>change(s=>C.signal(s,id))));
  p.append(replies);return;
 }
 if(state.pending){
  for(const event of state.pending.notices)p.append(el('p',event));
  p.append(el('p','Your orders are sealed. Finish or formally withdraw on the field to move the story forward.'),link('Reopen '+C.names[state.pending.map],C.gameUrl(state.pending),'primary'));
  return;
 }
 const trip=journey(), enRoute=trip&&trip.phase!=='offer';
 const g=el('div',null,'choices');
 scene.choices.forEach(c=>{
  const target=C.route({...state,choice:c.id});
  const conflicts=enRoute&&target!==trip.target;
  const b=button('',()=>change(s=>C.select(s,c.id)),!C.canChoose(state,c.id)||conflicts);
  b.setAttribute('aria-pressed',String(state.choice===c.id));b.append(el('strong',c.title),el('span',crisis&&c.id==='watch'?'Sable takes the ford. Iona pays 5 silver for recovering the dispatch, 3 if you withdraw.':crisis&&c.id==='premium'?c.details.replace('river watch job','dispatch recovery job'):c.details));
  if(crisis){
   if(target){
    const region=C.regional(state,target);
    b.append(el('small',C.names[target]+' · '+objectiveName[target]+(region?.penalty?' · rival relief '+region.penalty+'s earlier':'')));
    if(conflicts)b.append(el('small','The company is already on the road to '+trip.label+'.'));
    else if(state.choice===c.id)b.append(el('span',W.objectives[target].goal));
   }
  }
  g.append(b);
 });p.append(g);
 diplomacy(p);
 peopleFirst(p);
 if(crisis&&state.stage===2){
  const deal=disclosure('compact');deal.append(el('summary','A trade pact, separate from marriage'));
  const terms=el('p',crisis.pact?'Iona signed the compact. Her reserve travels with your next expedition.':'Pay 2 silver for one reserve supply on the next march. Iona needs 2 Reedmark trust and one supply of her own to sign.');deal.append(terms);
  if(!crisis.pact)deal.append(button('“Will you put the river compact in writing?”',()=>change(s=>C.pact(s)),state.trust.reedmark<2||state.silver<2||crisis.stocks.reedmark<1));
  stageTalk(deal,{title:'The Reedmark compact',art:'council-hall',lines:[['Lady Iona',crisis.pact?'“The compact is signed. My reserve travels with you.”':'“If Reedmark trusts the bargain and has a reserve to spare, I can put one supply on your next march. Let’s keep this separate from our private business.”']],
   controls:[...deal.querySelectorAll(':scope > button')],tag:'Trade pact'});
  p.append(deal);
 }
 const model=disclosure('model-'+state.stage);model.className='guide';model.append(el('summary',scene.model),el('p',scene.question),
  el('p','Keep using Chapter I’s lesson: ask what new information would actually change your plan.','muted'));
 const lab=el('label','Legacy forecast','forecast'),select=el('select');select.append(new Option('No forecast',''));
 scene.forecast.forEach(([id,name])=>select.append(new Option(name,id)));
 select.value=state.forecast||'';select.onchange=()=>{if(select.value)change(s=>C.forecast(s,select.value));else change(s=>({...s,forecast:null}));};
 lab.append(select);p.append(model);
 if(!state.choice){p.append(el('p','Choose and confirm your commission to open its march orders.','muted'));return;}
 const J=window.RiverTravel, tripKey=journeyKey();
 if(map){
  const spec={key:tripKey,target:map,label:C.names[map],promise:window.RiverSave?.promise(state),href:location.pathname+location.search,camp:'../camp/?chapter='+(trial?'crisis':'succession'),penalty:'Rival relief moves 8 seconds sooner.'};
  J.update(store,v=>J.offer(v,tripKey,map,spec.label,spec.href,{origin:state.records.at(-1)?.map??'riverbend'}));
  granary(p,tripKey);
  if(drawRemnant(p,J.get(J.read(store),tripKey)))return;
  J.render(p,store,spec,render);
  const q=J.get(J.read(store),tripKey);
  if(q?.target!==map||!J.packet(q))return;
 }
 const companyNow=party(), watch=companyNow?.guildWatch;
 if(G?.pending(companyNow)||companyNow?.day<(watch?.resumeDay??0))return;
 if(watch?.phase&&watch.phase!=='closed'&&!companyNow.roster.some(p=>G.fit(companyNow,p))){p.append(el('p','No fit soldier is with Rowan. Wait for the watch or recover in camp.'));return;}
 const go=button(state.choice?'March to '+C.names[map]:'Choose a commission first',()=>{
  if(trial&&window.RiverCompany?.locked(store)){note('Finish or withdraw your other expedition before this company marches again.');return;}
  if(!reconcileDeparture())return;
  review();
  const l=L?.raw(state);
  const c=party();
  if(l?.warning&&!l.decision&&!c?.roster.some(p=>p.name==='Isel'&&G?.away(c,p))){note('The Longbows’ warning needs an answer before the crossing.');$('loyaltyPanel')?.scrollIntoView({block:'start'});return;}
  if(l?.named&&!l.named.settled){note('Settle the camp leaders’ notice before marching.');$('loyaltyPanel')?.scrollIntoView({block:'start'});return;}
  const next=C.launch(state,uuid());if(!next)return;
  const localParty=c?{...c,roster:c.roster.filter(p=>!G?.away(c,p))}:c;
  const betrayal=L?.expedition(state,localParty);
  const q=J.get(J.read(store),tripKey);
  if(q?.target!==next.pending.map||!J.packet(q)){note('Choose orders for the road the company already took.');return;}
  next.pending.travel=J.packet(q);
  const report=G?.report(c,tripKey);
  if(report)next.guildReport=report;
  if(save(betrayal?{...next,pending:{...next.pending,betrayal}}:next))location.assign(C.gameUrl(state.pending));
 },!state.choice||!C.canChoose(state,state.choice),true);go.classList.add('after');p.append(go);
}
window.RiverInkWax?.install($('openInkWax'),()=>state,2);
function drawRemnant(parent,journey){
 if(!Briar?.persistent(state))return false;
 const fighting=state.briarCallback==='fight';
 if(!fighting&&(state.briarCallback||journey?.phase!=='road'||journey.marched<1))return false;
 const Cmp=window.RiverCompany,J=window.RiverTravel,co=party();
 const box=el('section',null,'travel-card');box.append(el('h3','The Briar-Ridge remnant'));
 if(state.sidePending||fighting){
  const depart=()=>{
   if(!state.sidePending){const n=Briar.sideLaunch(state,uuid(),'briar-remnant');if(!n||!save(n))return;}
   location.assign('../..'+'/campaign-field/index.html?map=briar-remnant&run='+encodeURIComponent(state.sidePending.runId));
  };
  const word=el('p','“They’re desperate now. Don’t count on a second parley.”'), go=button(state.sidePending?'Reopen the north-road fight':'Fight on the north road',depart,false,true);box.append(word,go);
  stageTalk(box,{title:'The Briar-Ridge remnant',art:'rain-road',lines:[['Rook',word.textContent]],controls:[go],hide:[word],tag:'North road'});
  parent.append(box);return true;
 }
 const desperate=state.briar.bandits==='persistent_desperate', canHire=Cmp.ridgeHires(co)!==co;
 if(co.roster?.some(p=>p.name==='Nessa'&&p.state==='ready'))box.append(el('p','Nessa: “Those ridge deserters you let walk? They’ve joined up with river-touts north of Oakenshield.”'));
 box.append(el('p','“Remember Briar-Ridge, Captain? You let us walk'+(desperate?' without our boots':'')+'. Now we’ve got the high bank, and your wagons look heavy.”'));
 const replies=[
  ['honor','Principled · Remind him what you spared','You’re breathing because I kept my word on that ridge. Step off the bank.','1 energy'+(desperate?' · they demand an answer':' · offer one free pass'),co.energy<1],
  ['hire','Pragmatic · Put them on the payroll','Take two silver, fall in behind my baggage cart, and earn real pay.','2 silver · 4 road hires · −1 civic standing',state.silver<2||!canHire],
  ['toll','Guarded · Pay the road toll','Three silver for clear passage. Keep your knives sheathed.','3 silver · no battle',state.silver<3],
  ['attack','Sharp · Refuse the toll','Should’ve buried you in the quarry. Spears forward!','Starts a battle · no parley',false]
 ];
 for(const [id,label,line,cost,disabled] of replies){
  const b=button('',()=>{
    const now=party(),hire=Cmp.ridgeHires(now),next=Briar.remnant(state,id,now.energy,hire!==now);
    if(next!==state&&save(next)){
      if(id==='honor')J.update(store,s=>({...s,energy:Math.max(0,s.energy-1)}));
      if(id==='hire')J.update(store,s=>Cmp.ridgeHires(s));
      if(next.briarCallback==='passed')note('“One pass, Captain. Next time, pay the toll.”');
      if(next.briarCallback==='hired')note('“Better than eating acorns. Just don’t put us in the front rank for free.”');
      if(next.briarCallback==='paid')note('“Pleasure doing business, Captain.”');
      render();
    }
  },disabled);
  b.append(el('strong',label),el('span','“'+line+'”'),el('small',cost));box.append(b);
 }
 const words=[...box.querySelectorAll(':scope > p')];
 stageTalk(box,{title:'The Briar-Ridge remnant',art:'rain-road',lines:words.map(n=>[n.textContent.startsWith('Nessa:')?'Nessa':'Briar-Ridge deserter',n.textContent.replace(/^Nessa: /,'')]),
  controls:[...box.querySelectorAll(':scope > button')],hide:words,tag:'North road'});
 parent.append(box);return true;
}
function drawSmithy(){
 const dest=$('smithyScene'),P=window.RiverPrivateBeats;
 if(!dest||!P)return;
 const scene=P.roadScene(P.context(store,trial?'crisis':'succession',party(),state));
 const wasOpen=dest.querySelector('details')?.open;
 dest.hidden=!scene;dest.replaceChildren();
 if(!scene)return;
 const detail=el('details');detail.open=!!wasOpen;
 detail.append(el('summary',scene.title));
 const plate=window.RiverScenery?.plate('smithy');if(plate)detail.append(plate);
 detail.append(el('p',scene.setup,'muted'));
 for(const line of scene.lines){
  const p=el('p');p.append(el('strong',line.who+': '),document.createTextNode('“'+line.text+'”'));detail.append(p);
 }
 const D=window.RiverSceneDeck;
 if(D&&scene.lines?.length){
  const stage=el('div');detail.replaceChildren(detail.firstElementChild,stage);
  D.mount(stage,{title:scene.title,eyebrow:'Chapter II · By the smithy',chapter:'The Price of a Crown',art:'smithy',
   lines:[['On the road',scene.setup],...scene.lines.map(line=>[line.who,'“'+line.text+'”'])]});
 }
 dest.append(detail);
}
function stageAudience(){
 const host=$('audience'),D=window.RiverSceneDeck, head=host.querySelector(':scope > h2');
 if(!D||!head||state?.road?.ending||state&&C.done(state))return;
 const cast=host.querySelector(':scope > .council-exchange');
 if(!cast&&state)return;
 const group=host.querySelector(':scope > .choices');
 const choiceNodes=group?[...group.children]:[...host.querySelectorAll(':scope > button,:scope > a.primary')];
 const copy=D.lines(host);
 const voice=!cast?host.querySelector(':scope > p'):null;
 if(!copy.length&&voice)copy.push(['Campaign dispatch',voice.textContent]);
 for(const old of [host.querySelector(':scope > .label'),head,cast,group,voice,...(!group?choiceNodes:[]),...(!cast?[host.querySelector(':scope > .cast-portrait')]:[])])old?.classList.add('scene-deck-source');
 D.mount(host,{title:head.textContent,eyebrow:state?'Council audience · Act '+(state.stage+1):'Chapter II',chapter:'The Price of a Crown',
   art:host.dataset.backdrop||'council-hall',lines:copy,choices:choiceNodes.map(D.action),tag:'Commission',cta:'Confirm instruction →'});
}
function render(){
 window.RiverLocalBrief?.render($('locationBriefing'),{state,active:state&&state.stage<3&&!state.road?.ending?battleMap():null,
  records:state?.records??[],nativeURL:'#audience',controlsLabel:'Go to this expedition’s orders'});
 drawSmithy();
 review();drawPurse();drawMap();regional();company();audience();stageAudience();log();
 if(L)window.RiverLoyaltyUI?.draw($('loyaltyPanel'),state,party(),(kind,id)=>{
   const latest=C.load(store?.getItem(liveSave));if(!latest)return;
   const next=kind==='archer'?L.decide(latest,party(),id):L.named(latest,party(),id);
   if(next!==latest&&save(next)){reconcileDeparture();render();note('The company recorded your answer.');}
 });
 if(R)window.RiverRoadUI?.panel($('roadPanel'),state,2,party(),(id,choice)=>{
  const latest=C.load(store?.getItem(liveSave))??state;
  const next=R.choose(latest,2,party(),id,choice);
  if(next!==latest&&save(next)){render();note('Road decision recorded.');}
 },key=>{const next=R.solo(state,key);if(next!==state&&save(next))render();});
}
window.addEventListener('pageshow',()=>{
 const next=store&&C.load(store.getItem(liveSave));if(next&&next!==state){state=next;receive();render();}
});
window.addEventListener('storage',e=>{
 if(e.key===liveSave){const next=C.load(store?.getItem(liveSave));if(next){state=next;render();}}
});
render();
if(!store)note('This campaign needs browser storage to save choices. Your other chapters haven’t been changed.');
})();
