(()=>{
'use strict';
const L=window.RiverLoyalty,R=window.RiverRoad,C=window.Succession,J=window.RiverTownJobs,W=window.RiverCrisis,query=new URL(location.href).searchParams;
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
 if(!store||!state?.pending)return;
 const id=query.get('result')||state.pending.runId;
 if(id!==state.pending.runId)return;
 try{
  const record=JSON.parse(store.getItem(C.receipt(id))||'null'), accepted=C.accept(state,record),next=accepted&&(J?.resolve(accepted)??accepted);
  if(next){
   // A finalized field receipt applies the consequence once; no departure on a preview.
   const final=L?.resolve(next,state.pending,record)??next;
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
function battleMap(){
 return state.pending?.map??C.route(state);
}
function drawMap(){
 const route=state?.crisis?[0,1,2].map(i=>state.records[i]?.map??(state.stage===i?battleMap():null)):C.maps;
 $('route').replaceChildren(...route.map((id,i)=>{
  const li=el('li'),rec=state?.records[i];if(state?.stage===i)li.setAttribute('aria-current','step');
  li.append(el('strong',String(i+1)+' · '+(id?C.names[id]:'Route not yet set')),el('span',rec?rec.outcome==='won'?'Secured':'Withdrawn':state?.stage===i?(id?objectiveName[id]:'Choose your commission'):'Ahead'));return li;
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
 const list=$('records');list.replaceChildren();
 if(!state?.records.length){list.append(el('li','No dispatches yet.','muted'));return;}
 for(const r of state.records){
  const li=el('li'),d=disclosure('report-'+r.runId);
  li.append(el('strong',C.names[r.map]+' · '+(r.outcome==='won'?'Victory':'Defeat')),el('p',r.choice+' · '+r.pay+' silver earned','muted'));
  if(r.dossier?.copy)li.append(el('p',r.dossier.copy));
  for(const event of (r.events??[]))li.append(el('p',event));
  d.append(el('summary',r.lesson.model+' · Reflect on the outcome'));
  if(r.lesson.prediction)d.append(el('p','Your forecast: '+r.lesson.prediction));
  d.append(el('p','Observed: '+r.lesson.evidence),el('p',r.lesson.question));
  li.append(d);list.append(li);
 }
}
function diplomacy(p){
 if(state.stage===1){
  const d=disclosure('iona');d.append(el('summary','Speak with Iona'),portrait('iona'),
   el('p','“I’d rather know where you’re going than be named in a contract I haven’t read.”'));
  if(state.relationship)d.append(el('p',({assign:'Iona agrees to lead your diplomatic assignment. She is not promising a marriage.',court:'Iona agrees to spend time together. She doesn’t accept an engagement.',business:'Iona respects your boundary. The conversation returns to the crossing.'})[state.relationship]));
  else{
   const g=el('div',null,'group');
   g.append(button('Ask her to negotiate separately · +2 Reedmark trust',()=>change(s=>C.speak(s,'assign'))),
    button('Ask if she wants to court · +2 bond',()=>change(s=>C.speak(s,'court'))),
    button('Keep this about the contract',()=>change(s=>C.speak(s,'business'))));
   d.append(g);
  }p.append(d);
 }
 if(state.stage===2){
  const d=disclosure('pledges');d.append(el('summary','Promises at the council'),portrait('cael'));
  const g=el('div',null,'group');
  if(state.pledge==='free'&&(!state.married||state.crisis)){
   g.append(button('Pledge to Elara · +1 renown',()=>change(s=>C.pledge(s,'elara'))));
   if(!state.married)g.append(button('Pledge to Cael · +3 silver',()=>change(s=>C.pledge(s,'cael'))));
   else g.append(el('p','Your household agreement keeps Reedmark out of Cael’s oath.'));
  }
  else if(state.pledge!=='free')g.append(el('p','You have pledged to '+(state.pledge==='elara'?'Elara.':'Cael.')));
  d.append(g);
  if(state.crisis&&state.relationship==='court'&&!state.privateReply&&!state.proposal){
   d.append(portrait('iona'),el('p',state.records.at(-1)?.outcome==='won'?'“They told me what you won. I asked them how you were.”':'“You don’t have to turn the retreat into a victory for me. How are you?”'));
   d.append(button('“Sit with me. I’ll tell you what it was like.”',()=>change(s=>C.followCourt(s,'honest'))),
    button('“Not tonight. I’d rather just sit here.”',()=>change(s=>C.followCourt(s,'quiet'))));
  }else if(state.bond>=2){
   d.append(portrait('iona'),el('p',state.proposal==='declined'?(state.proposalReason==='time'?'“I meant it when I said I wanted to know you better. I didn’t mean I was ready to marry.”':'“I won’t marry into an oath that puts Reedmark under Cael. I’ll still speak for our work together.”'):
    state.married?'“I’ll stand with you, not behind your claims. Let’s announce it together.”':state.proposal==='not now'?'You leave the possibility open. Neither of you owes the court an answer.':'Iona makes it clear that if you ask, she will give you her honest answer.'));
   if(!state.proposal)d.append(button('Ask about marriage',()=>change(s=>C.marriage(s,'propose'))),button('Leave it open',()=>change(s=>C.marriage(s,'leave'))));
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
 const next=L.review(state,party());
 if(next!==state)save(next);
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
   try{store.setItem(liveSave+'.last-ending',JSON.stringify(state));if(save(C.fresh(state.previous||state.road?.contract==='declined'?chapterOne:null,trial)))render();}
   catch{note('The ending could not be archived. Nothing was replaced.');}
  },!store));
  return;
 }
 if(!state){
  p.append(el('span','The succession','label'),el('h2','A client becomes a claimant'),portrait('rowan'),
   el('p','Your father’s seat is empty, but Rowan’s name means more at a pay table than in a throne room. The campaign begins with a company, a contract, and two siblings who each say the realm has already chosen.'));
  if(chapterOne?.road?.contract==='declined')p.append(button('Take Sable’s overflow job',()=>{
    const n=C.fresh(chapterOne,trial);
    if(save({...n,silver:Math.min(n.silver,8)}))render();
  },!store,true));
  if(C.importable(chapterOne))p.append(button('Continue from your Chapter I campaign',()=>{if(save(C.fresh(chapterOne,trial)))render();},!store,true));
  p.append(button(C.importable(chapterOne)?'Start Chapter II without importing':'Start Chapter II with a fresh company',()=>{if(save(C.fresh(null,trial)))render();},!store));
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
     if(save(C.fresh(state.previous?chapterOne:null,true)))render();}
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
  const [approach,hold]=state.previous;
  const lead=hold.outcome==='won'?'Roderic held the keep. Iona’s people watch the stores while the council argues over the seal.':
   hold.keep?'The keep fell. Riverbend’s displaced families are already asking who will reopen the road.':'You withdrew before relief. No house is willing to guarantee Riverbend’s stores.';
  const memory=approach.contract?.pct===100?' Iona remembers who brought in the grain.':approach.contract?.partial?' Iona recorded the installment, not a delivery.':'';
  p.append(el('p',lead+memory,'muted'));
 }
 if(state.stage===0){
  const venn=C.vennMemory(state);if(venn)p.append(el('p',venn,'muted'));
 }
 if(state.stage>0&&state.records.at(-1)?.sableSpared)p.append(el('p','The field report records that Sable’s people were allowed to leave with their wounded.','muted'));
 if(state.stage>0&&state.records.at(-1)?.dossier?.copy)p.append(el('p','Last report: '+state.records.at(-1).dossier.copy,'muted'));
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
 const g=el('div',null,'choices');
 scene.choices.forEach(c=>{
  const b=button('',()=>change(s=>C.select(s,c.id)),!C.canChoose(state,c.id));
  b.setAttribute('aria-pressed',String(state.choice===c.id));b.append(el('strong',c.title),el('span',crisis&&c.id==='watch'?'Sable takes the ford. Iona pays 5 silver for recovering the dispatch, 3 if you withdraw.':crisis&&c.id==='premium'?c.details.replace('river watch job','dispatch recovery job'):c.details));
  if(crisis){
   const target=C.route({...state,choice:c.id});
   if(target){
    const region=C.regional(state,target);
    b.append(el('small',C.names[target]+' · '+objectiveName[target]+(region?.penalty?' · rival relief '+region.penalty+'s earlier':'')));
    if(state.choice===c.id)b.append(el('span',W.objectives[target].goal));
   }
  }
  g.append(b);
 });p.append(g);
 diplomacy(p);
 if(crisis&&state.stage===2){
  const deal=disclosure('compact');deal.append(el('summary','A trade pact, separate from marriage'));
  deal.append(el('p',crisis.pact?'Iona signed the compact. Her reserve travels with your next expedition.':'Pay 2 silver for one reserve supply on the next march. Iona needs 2 Reedmark trust and one supply of her own to sign.'));
  if(!crisis.pact)deal.append(button('“Will you put the river compact in writing?”',()=>change(s=>C.pact(s)),state.trust.reedmark<2||state.silver<2||crisis.stocks.reedmark<1));
  p.append(deal);
 }
 const model=disclosure('model-'+state.stage);model.className='guide';model.append(el('summary',scene.model),el('p',scene.question),
  el('p','Keep using Chapter I’s lesson: ask what new information would actually change your plan.','muted'));
 const lab=el('label','Optional forecast','forecast'),select=el('select');select.append(new Option('No forecast',''));
 scene.forecast.forEach(([id,name])=>select.append(new Option(name,id)));
 select.value=state.forecast||'';select.onchange=()=>{if(select.value)change(s=>C.forecast(s,select.value));else change(s=>({...s,forecast:null}));};
 lab.append(select);model.append(lab);p.append(model);
 const go=button(state.choice?'March to '+C.names[map]:'Choose a commission first',()=>{
  if(trial&&window.RiverCompany?.locked(store)){note('Finish or withdraw your other expedition before this company marches again.');return;}
  if(!reconcileDeparture())return;
  review();
  const l=L?.raw(state);
  if(l?.warning&&!l.decision){note('The Longbows’ warning needs an answer before the crossing.');$('loyaltyPanel')?.scrollIntoView({block:'start'});return;}
  if(l?.named&&!l.named.settled){note('Settle the camp leaders’ notice before marching.');$('loyaltyPanel')?.scrollIntoView({block:'start'});return;}
  const next=C.launch(state,uuid());if(!next)return;
  const betrayal=L?.expedition(state,party());
  if(save(betrayal?{...next,pending:{...next.pending,betrayal}}:next))location.assign(C.gameUrl(state.pending));
 },!state.choice||!C.canChoose(state,state.choice),true);go.classList.add('after');p.append(go);
}
window.RiverInkWax?.install($('openInkWax'),()=>state,2);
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
 dest.append(detail);
}
function render(){
 window.RiverLocalBrief?.render($('locationBriefing'),{state,active:state&&state.stage<3&&!state.road?.ending?battleMap():null,
  records:[...(state?.previous??[]),...(state?.records??[])],nativeURL:'#audience',controlsLabel:'Go to this expedition’s orders'});
 drawSmithy();
 review();drawPurse();drawMap();regional();company();audience();log();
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
