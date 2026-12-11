(function(root){
'use strict';
const M=root.MillbrookContract;
const repliesById={
 ask:'What did your clerk actually see? A badge tells me less than a signed order.',
 scout:'Send someone to look at the bridge. I want to know what’s across it before we take a wagon there.',
 read:'Show me the roads. I’ll decide what we can learn on the way.',
 main:'We’ll take the main road. I want to be there while the bid is still open.',
 ferry:'Take me to your sister, Nessa. I’d rather hear where the flour went than guess.',
 help:'Show us which end to lift. We’ll give you a hand before we go.',
 'ask-ferry':'Before we go, tell me what you saw on the first wagon.',
 'leave-ferry':'We can’t stop today. Keep the flour dry if you can.',
 full:'I’ll take the full fee when you have the wagon.',
 stores:'Keep part of the silver. Give us provisions and time to see the work through.',
 staged:'Put part of the fee on the tally at the crossing. Pay the rest when the wagon is across.',
 decline:'We’re not signing for this wagon.',
};
const portraits={Iona:'succession/portraits/iona.webp',Rowan:'succession/portraits/rowan.webp',Rook:'camp/portraits/rook.webp',Nessa:'camp/portraits/nessa.webp',Sable:'succession/portraits/sable.webp',Ferrymaster:'assets/locations/residents/ferrymaster.webp','Wagon driver':'assets/locations/residents/driver.webp'};
function scene(s,company){
 const m=M.read(s.millbrook), absent=company?.absent??[];
 const rival='Sable has the main bid.';
 const late=M.bidDay(s,m)>2;
 const bid=m.bid==='recovery'?'Sable took the main bid. The reeve will pay you to get a stranded wagon across under a separate recovery contract.':m.bid==='counter'?'Sable took the main bid. I’m giving you a separate chance with the second wagon.': 'Sable promises she can do it faster. I’m offering you the crossing because I want the grain delivered, not another bill for a fight.';
 const opt=(id,label,cost)=>({id,label,cost});
 switch(m.step){
  case 'letter':return {name:'Iona',title:'The road is closed',text:m.scouted?'“Your scout saw two carts across the bridge and guards on the far bank. No one could read their badges from that distance.”':m.asked?'“The collector’s name is Harl. My clerk saw him take the flour. Nobody I trust saw a warrant.”':
   '“The millers blocked the bridge after a toll collector took their flour. He says the Crown sent him. I don’t know if that’s true.”',
   options:[...(!m.asked?[opt('ask','Ask Iona what her clerk saw','No time cost · can strengthen your bid')]:[]),...(!m.scouted?[opt('scout','Scout the bridge','1 day · chart the approach but miss the main bid')]:[]),opt('read','Choose a road',!m.asked&&!m.scouted?'Leave without another report':undefined),opt('decline','Turn down the contract')]};
  case 'road':return {name:absent.includes('Nessa')?'Rowan':'Nessa',title:'Two roads to Millbrook',text:absent.includes('Nessa')?'“Nessa used to say her sister at the ferry knew everything before the reeve did. I could go ask her myself.”':'“The main road’s quicker. The ferry road goes past my sister’s. If the flour really went downriver, she’ll know. If it didn’t, she’ll feed us and pretend she’s angry about it.”',
   options:[opt('main','Take the main road','1 day · no supply cost'),{...opt('ferry','Take the ferry road','2 days · 1 supply'),disabled:s.supply<1}]};
  case 'ferry':return {name:'Ferrymaster',title:'An axle in the mud',text:'“First wagon out of the mill. Axle’s gone. You can ask about the others, but if you’re staying, grab that end. Nessa’s friends never did learn to pack light.”',
   options:[{...opt('help','Help unload the wagon','+1 day · 1 supply'),disabled:s.supply<1},opt('ask-ferry','Ask what was on the wagon','Hear the ferrymaster’s account'),opt('leave-ferry','Keep moving','No added delay or supply cost')]};
  case 'arrival':return {name:late?'Sable':'Iona',title:late?'The bid has closed':'The hiring table',text:late?'“You’re late, Rowan. The reeve gave me the main convoy. There’s another wagon over there if you came all this way to get your boots wet.”':'“You made it before the bids closed. Sable’s put a price on her speed. Tell me why I should put the wagon in your hands.”',
   options:[opt('bid',late?'Ask what work is left':'Put in your bid'),opt('decline','Walk away')]};
  case 'terms':return {name:'Iona',title:'Name your terms',text:bid,options:[
   ...(m.bid==='recovery'?[]:[opt('full','Full fee on delivery','12 silver'),opt('stores','Take provisions instead of full pay','9 silver · 2 supply on delivery · +9 seconds in the field')]),
   opt('staged','Ask for a crossing installment',m.bid==='recovery'?'4 silver at 55% of the route, 8 total on delivery':'4 silver at 55% of the route, 10 total on delivery'),opt('decline','Walk away')]};
  case 'ready':return {name:absent.includes('Rook')?'Wagon driver':'Rook',title:'Before you cross',text:absent.includes('Rook')?'“Two foot soldiers with me, or this wagon stays here. Clear the crossing first. I’ve got three children and none of them are old enough to drive.”':'“Two foot soldiers with the wagon or it won’t budge. If the bridge is contested, the driver stops. I tried telling him that was pessimism. He told me he’s got three children.”',
   options:[opt('muster','Review company muster'),opt('decline','Walk away')]};
  case 'muster':return {name:'Rowan',title:'Choose who marches',text:'The terms are settled. Bring the company up to meet the wagon at the ford. Reserves enter when called, and people left in camp sit out.',options:[opt('launch','Begin Millbrook escort after arrival'),opt('brief-back','Back to the briefing')]};
  case 'declined':return {name:'Rowan',title:'Leave Millbrook',text:(late?rival+' ':'')+'“We’re not taking this one. Put Oakenshield on the table. We can still help get a road open.”',options:[opt('oakenshield','Look at Oakenshield')]};
  default:{
   const r=m.after,p=s.records.find(x=>x.contract)?.contract;
   return {name:absent.includes('Rook')?'Rowan':'Rook',title:'After the crossing',text:absent.includes('Rook')?'“Rook always read the names himself. Someone hand me the muster sheet.”':r?.pct===100?'“You can tell Iona it’s across. I’m telling the cook. Let’s see which one of them smiles first.”':
    r?.partial?'“We got it as far as you bargained for. That’ll buy supper. It won’t buy back the time.”':'“Leave the wagon off the muster sheet. Read me the names. Did everyone get back?”',
    options:[opt('debrief-next','Close out the Millbrook job')],after:r,deal:p};
  }
 }
}
function modelNote(el,title,definition,here,life){
 const d=el('details',undefined,'model-note');
 d.append(el('summary',title),el('p',definition));
 for(const [label,copy] of [['In this mission',here],['In real life',life]]){
  const p=el('p');p.append(el('b',label+': '),el('span',copy));d.append(p);
 }
 return d;
}
function draw(box,{state,company,enabled,choose,assign,el,button}){
 const m=M.read(state.millbrook), a=scene(state,company);
 const date=m.step==='debrief'?'Filed dispatch':'Bid calendar · Day '+M.bidDay(state,m);
 const badge=el('span','Millbrook · '+date,'dialogue-kicker');
 const head=el('div',undefined,'speaker-line'), portrait=portraits[a.name];
 if(portrait){const img=el('img');img.src=portrait;img.alt='';img.width=52;img.height=52;head.append(img);}
 const title=el('div');title.append(el('b',a.name),el('h3',a.title));head.append(title);
 const voice=el('p',a.text,'dialogue-voice');voice.tabIndex=-1;voice.id='millbrookCurrent';
 const list=el('div',undefined,'dialogue-replies');list.setAttribute('role','group');list.setAttribute('aria-label','Choose Rowan’s reply');
 for(const o of a.options){
  const b=button('',()=>choose(o.id),'dialogue-reply'+(['decline','leave-ferry'].includes(o.id)?' understated':''));
  b.disabled=!!o.disabled||(!enabled&&!['oakenshield','debrief-next'].includes(o.id));
  b.append(el('span',o.label));if(repliesById[o.id]&&m.step!=='muster')b.append(el('span','“'+repliesById[o.id]+'”'));if(o.cost)b.append(el('small',o.cost));
  const days={main:1,ferry:2,help:1}[o.id];
  if(days)b.append(el('small','Bid arrival Day '+(M.bidDay(state,m)+days)+' / main bid due Day 2'));
  list.append(b);
 }
 box.replaceChildren(badge,head,voice);
 if(m.step==='debrief')root.RiverMission?.result(box,state.records.findLast(x=>x.map==='millbrook'));
 if(m.step==='letter'){
  box.append(el('p','Deliver one grain wagon across Millbrook Bridge. Main bid closes Day 2.','dialogue-facts mission-goal'));
  const lesson=el('section',undefined,'mission-lesson');
  lesson.setAttribute('aria-label','Principle: Value of information');
  lesson.append(el('b','Value of information'),el('p','Get more information when it could change what you do. Otherwise, keep your time and resources.'));
  lesson.append(modelNote(el,'How to use value of information',
   'Before you look something up, name the decision and the fact that could change it. Then ask what learning that fact will cost.',
   'If you’ll take the fast road either way, a scout may not be worth the day. If knowing where the guards are changes how you’ll deploy, it might be.',
   'Before booking an outdoor event, ask what forecast would make you move indoors. If no forecast would change your plan, don’t spend another hour checking weather apps.'));
  box.append(lesson);
 }
 if(m.step==='road')box.append(el('p','Main road reaches the bid Day '+(M.bidDay(state,m)+1)+' · Ferry reaches the bid Day '+(M.bidDay(state,m)+2)+' · Bid closes Day 2','dialogue-facts'));
 if(m.step==='muster')box.append(el('p',(m.bid==='recovery'?'Recovery job':'Escort contract')+' · '+M.maxPay(m)+' silver on delivery'+(m.terms==='staged'?' · 4 silver installment at 55%':'')+'.','dialogue-facts'));
 if(a.after){
  box.append(el('p',a.after.result+' '+a.after.silver+' silver · '+a.after.supply+' supply · '+a.after.renown+' renown.','dialogue-facts'));
  if(a.after.pct===100)box.append(el('p','Next at Riverbend: release the reserve stores without spending company supply.','dialogue-facts'));
  if(a.deal?.aftermath)box.append(el('p',a.deal.aftermath.wounded+' severely injured · '+a.deal.aftermath.fallen+' fallen','dialogue-facts'));
  const payoff=el('section',undefined,'mission-lesson');
  const did=a.deal?.scouted?'Your scout cost a day and gave you a charted approach. You missed the main bid; the report was useful in the field, not at the hiring table.':
   a.deal?.evidence?'The ferry account gave you a mapped approach and a chance at a second wagon after the main bid closed. The ferry still cost time and supplies.':
   a.deal?.asked?'You got the clerk’s account without spending travel time. That could strengthen your bid, but it didn’t map the field.':
   'You kept your time by skipping extra reports. You reached the field without a scouted approach.';
  payoff.append(el('b','What your information changed'),el('p',did));
  box.append(payoff);
 }
 if(['letter','road'].includes(m.step))box.append(modelNote(el,'This is first-order thinking',
  'Ask: “What happens immediately if I do this?” Write down the direct cost or result before thinking about what happens next.',
  'Send a scout and you spend one day to learn about the bridge. That’s first order. Giving Sable time to win the main job is a later consequence.',
  'Pay for rush printing and you get the flyers a day sooner but spend more. Whether that gives your team time to distribute them is the next question.'));
 if(m.step==='ready'&&state.interview?.signed&&state.interview.answers.includes('safe-passage')&&!company?.absent?.includes('Rook'))box.append(el('p','Rook remembers your promise at Gate Ward: “We bring the wounded back first.”','dialogue-facts'));
 if(m.step==='muster'){
  const review=el('div',undefined,'muster-list'),feedback=el('p',undefined,'dialogue-facts');
  feedback.setAttribute('role','status');
  const paint=expand=>{
   review.replaceChildren();
   for(const squad of M.muster(state,company)){
    const d=el('details',undefined,'model-note');d.open=expand===squad.role;
    d.append(el('summary',squad.name+' · '+squad.field+' marching'+(squad.reserve?' · '+squad.reserve+' reserve':'')));
    if(squad.deputy)d.append(el('p','Acting lead: '+squad.deputy,'dialogue-facts'));
    for(const p of [...squad.rank].sort((a,b)=>(b.injuryStreak||0)-(a.injuryStreak||0))){
     const row=el('div',undefined,'muster-row'),name=el('div');
     name.append(el('b',p.name),el('small',p.state==='dead'?'Fallen':p.state==='wounded'?'Needs treatment':p.injuryStreak?(p.injuryStreak+'/3 severe injuries'):'Fit'));
     row.append(name);
     if(p.state==='ready'){
      const select=el('select');select.setAttribute('aria-label','Assign '+p.name);select.disabled=!enabled;
      for(const [key,label] of [['field','March'],['reserve','Reserve'],['camp','Stay in camp']]){const item=el('option',label);item.value=key;select.append(item);}
      select.value=p.order;
      select.onchange=()=>{
       if(assign(p.id,select.value)){state=M.assign(state,company,p.id,select.value)??state;feedback.textContent=p.name+' assigned.';paint(squad.role);review.querySelector('select[aria-label="Assign '+CSS.escape(p.name)+'"]')?.focus();}
       else{select.value=p.order;feedback.textContent='Keep at least two ready members in a squad when possible, with no more than one reserve per squad.';}
      };
      row.append(select);
     }
     d.append(row);
    }
    review.append(d);
   }
  };
  paint();box.append(review,feedback);
 }
 box.append(list);
 const d=el('details',undefined,'dialogue-notes');
 d.append(el('summary',a.after?'Read the debrief':'Open your notes'));
 d.append(el('p','Reported: the millers blocked the bridge over seized flour. The collector’s claim to a royal warrant is not confirmed.'));
 if(m.asked)d.append(el('p','Iona confirmed what her clerk saw: Harl took the flour; no warrant was shown.'));
 if(m.scouted)d.append(el('p','Scout observed carts and guards; allegiance unknown. The report costs one day and opens the mapped approach in battle.'));
 if(m.evidence)d.append(el('p','The ferrymaster saw the first load redirected. Her account gives Iona grounds to offer another wagon even after the bid closes, and charts the approach.'));
 if(m.helped)d.append(el('p','You helped unload the stranded wagon: +1 day and −1 supply. No one promised pay.'));
 if(m.bid)d.append(el('p',m.bid==='open'?'You made the deadline and had an informed bid or credible company record.':m.bid==='counter'?'The main convoy went to Sable. Iona offered a second job on the strength of your evidence, renown or company trust and readiness.':'The main convoy went to Sable. Only the reduced recovery job remained.'));
 if(a.after)d.append(el('p','Wagon progress: '+a.after.pct+'%.'));
 box.append(d);
 // Keep mission state and callbacks above independent of the presentation.
 const layout=el('div',undefined,'stage-layout'), heading=el('header',undefined,'stage-heading');
 heading.append(badge,title.querySelector('h3'));
 const figure=el('figure',undefined,'stage-portrait'), image= head.querySelector('img');
 if(image){figure.append(image);if(!portraits[a.name].includes('/portraits/'))image.classList.add('scene-cutout');}
 else {const seal=el('span','◇','portrait-seal');seal.setAttribute('aria-hidden','true');figure.append(seal);}
 figure.append(el('figcaption',a.name));
 const line=el('div',undefined,'stage-line'), replies=el('div',undefined,'stage-replies'), extra=el('div',undefined,'stage-extra');
 line.append(root.RiverScenery?.speakerPlate(voice,a.name,{role:a.name==='Iona'?'Riverbend’s factor':'Millbrook contract',noListener:a.name==='Rowan'})??voice);
 replies.append(el('p',m.step==='muster'?'Your orders':'Rowan’s reply','stage-replies-label'),list);
 for(const node of [...box.children]){
  if(node===head)continue;
  if(node.classList.contains('dialogue-facts')&&m.step!=='muster')replies.insertBefore(node,list);
  else extra.append(node);
 }
 if(m.step==='muster')layout.append(heading,figure,line,extra,replies);
 else layout.append(heading,figure,line,replies,extra);
 box.classList.add('dialogue-stage','living-dialogue');
 box.classList.toggle('stage-chamber',m.step==='letter'||m.step==='terms'||m.step==='debrief');
 box.classList.toggle('stage-millbrook',!(m.step==='letter'||m.step==='terms'||m.step==='debrief'));
 box.dataset.scene=m.step;
 root.RiverScenery?.backdrop(box,({letter:'hiring-hall',road:'rain-road',ferry:'ferry',arrival:'millbrook-town',terms:'millbrook-town',ready:'millbrook-town',muster:'training',declined:'millbrook-town',debrief:'millbrook'})[m.step]??'millbrook');
 box.replaceChildren(layout);
 const D=root.RiverSceneDeck;
 if(D){
  const context=[...replies.children].filter(n=>n.matches('.dialogue-facts'));
  const notes=[...extra.children,...context];
  layout.classList.add('scene-deck-source');
  const orders=D.actions(list);
  D.mount(box,{title:a.title,eyebrow:'Millbrook · '+date,chapter:'Chapter I · '+(m.step==='muster'?'Company muster':'The Captain for Hire'),
   art:box.dataset.backdrop,lines:[[a.name,a.text]],choices:m.step==='muster'?[]:orders,
   context:m.step==='letter'?'This job carries Iona’s grain, not Elara’s ledger. The main bid closes Day 2.':m.step==='terms'?'Choose how Iona pays for this wagon. Pay on delivery is not an advance.':undefined,
   tag:['letter','road','ferry'].includes(m.step)?'Information':'Contract',extras:m.step==='muster'?[...notes,list]:notes});
 }

}
root.MillbrookUI={draw};
})(window);
