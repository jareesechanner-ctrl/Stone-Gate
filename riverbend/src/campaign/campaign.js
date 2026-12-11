(function () {
  'use strict';
  const S=window.RiverSummons,B=window.RiverBriar,R=window.RiverRoad, C=window.RiverbendCampaign, M=window.MillbrookContract, $=id=>document.getElementById(id);
  let storage=null;
  try {storage=window.localStorage;storage.setItem(C.SAVE+'.probe','1');storage.removeItem(C.SAVE+'.probe');} catch {storage=null;}
  let state=C.read(storage?.getItem(C.SAVE)), selected=state.pending?.map||(state.stage===2&&state.millbrook?.step==='debrief'&&!state.millbrook.afterRead?'millbrook':null)||C.levels[state.stage]?.[0]||state.records.at(-1)?.map||'gate';
  function pendingHandoff(){const h=C.handoff(state);return h&&!state.pending&&h.step<4?h:null;}
  if(pendingHandoff())selected=pendingHandoff().step<3?pendingHandoff().road.map:'riverbend';
  const savedJourney=window.RiverTravel.get(window.RiverTravel.read(storage),routeKey());
  if(!pendingHandoff()&&!state.pending){
    if(savedJourney&&savedJourney.phase!=='offer')selected=savedJourney.target;
    else if(R?.read(state).millbrookDeclined&&state.stage===1)selected='oakenshield';
  }
  const sceneFocus=new URLSearchParams(location.search).get('sceneFocus');
  if(!state.pending&&Object.hasOwn(C.sites,sceneFocus)&&!['locked','future','bypassed'].includes(C.status(state,sceneFocus)))selected=sceneFocus;
  const labels={open:'Available',complete:'Mustered',won:'Victory',lost:'Loss',waiting:'Finish current battle',locked:'Not yet reachable',bypassed:'Road not taken',future:'Future chapter','in-progress':'Battle open'};
  const symbols={open:'●',complete:'✓',won:'✓',lost:'×',waiting:'•',locked:'•',bypassed:'•',future:'◇','in-progress':'◆'};
  const arcs=['Muster', 'The approach', 'Hold Riverbend', 'The frontier', 'Chapter complete'];
  const time=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
  const el=(tag,copy,css)=>{const node=document.createElement(tag);if(copy!==undefined)node.textContent=copy;if(css)node.className=css;return node;};
  function say(message,error=false){
    const n=$('notice');n.classList.toggle('error',error);n.textContent=message;n.hidden=false;
  }
  function save(next){
    if(!storage){say('Campaign progress could not be saved. Enable browser storage or open the hosted campaign in a normal tab.',true);return false;}
    try{storage.setItem(C.SAVE,JSON.stringify(next));state=next;return true;}
    catch{say('This browser could not save your campaign. Free some browser storage and try again.',true);return false;}
  }
  if(!storage)say('Browser storage is unavailable. You can explore the map, but starting a campaign requires browser storage.',true);
  function readLive(){if(storage)state=C.read(storage.getItem(C.SAVE));}
  function importReturn(){
    const marked=new URLSearchParams(location.search).get('result');
    const result=marked||state.sidePending?.runId||state.pending?.runId;
    if(!result||!storage)return;
    const clean=new URL(location.href);clean.searchParams.delete('result');
    if(state.records.some(r=>r.runId===result)){
      if(marked)history.replaceState(null,'',clean);return;
    }
    if(state.sidePending?.runId!==result&&state.pending?.runId!==result){say('This battle is not the expedition in your current campaign. No result was applied.',true);history.replaceState(null,'',clean);return;}
    let report;
    try {report=JSON.parse(storage.getItem(C.resultKey(result)));} catch {report=null;}
    if(state.sidePending?.runId===result){
      const side=B.sideAccept(state,report);
      if(side&&save(side)){
        storage.removeItem(C.resultKey(result));
        history.replaceState(null,'',clean);
        if(side.briar?.camp)J.update(storage,c=>({...c,dryCamp:true}));
        if(side.briar?.bandits==='jailed')J.update(storage,c=>({...c,energy:Math.max(0,c.energy-1)}));
      }
      return;
    }
    const next=C.accept(state,report);
    if(!next){if(marked){say('This expedition has no finished result yet. Reopen the battle or withdraw and choose again.',true);history.replaceState(null,'',clean);}return;}
    next.records.at(-1).filedDay=window.RiverTravel.read(storage).day;
    if(save(next)){
      try{storage.removeItem(C.resultKey(result));}catch{}
      const record=state.records.at(-1);
      say(C.sites[record.map].name+' · '+(record.outcome==='won'?'Victory':'Loss')+'. '+record.description);
      selected=C.handoff(state)||state.stage===4?record.map:C.levels[state.stage][0];
      if(marked)history.replaceState(null,'',clean);
    }
  }
  function focusBrief(id){
    selected=id;render();
  }
  const mapParts={}, listParts={};
  for(const [id,d] of Object.entries(C.sites)){
    const mark=el('button',undefined,'pin');mark.type='button';mark.dataset.place=id;mark.style.left=d.x+'%';mark.style.top=d.y+'%';
    const marker=el('span',undefined,'marker');marker.setAttribute('aria-hidden','true');mark.append(marker,el('span',d.name,'war-pin-label'));
    mark.onclick=()=>focusBrief(id);$('mapPins').append(mark);mapParts[id]=[mark,marker];
    const pick=el('button',d.name,'place');pick.type='button';const sub=el('span');pick.append(sub);
    pick.onclick=()=>focusBrief(id);$('locationList').append(pick);listParts[id]=[pick,sub];
  }
  const NS='http://www.w3.org/2000/svg';
  const bends={
    'gate-millbrook':[[40,83],[47,77]],'gate-oakenshield':[[17,64],[14,55]],
    'millbrook-riverbend':[[61,68],[63,56]],'oakenshield-riverbend':[[22,49],[44,61]],
    'riverbend-frostcrag':[[54,36],[59,27]],'riverbend-ashenford':[[66,52],[68,66]]
  };
  const lines=C.routes.map(([a,b])=>{
    const pa=C.sites[a],pb=C.sites[b], bend=bends[a+'-'+b];
    const line=document.createElementNS(NS,'path');
    line.setAttribute('d',`M${pa.x} ${pa.y} C${bend[0].join(' ')} ${bend[1].join(' ')} ${pb.x} ${pb.y}`);
    $('routes').append(line);return {a,b,line};
  });
  const finished=s=>['complete','won','lost'].includes(s);
  function drawMap(){
    for(const [id,[m,t]] of Object.entries(mapParts)){
      const status=C.status(state,id),chosen=id===selected,name=C.sites[id].name+' · '+labels[status];
      m.dataset.status=status;m.setAttribute('aria-pressed',String(chosen));m.setAttribute('aria-label',name);m.title=name;t.textContent=symbols[status];
      const [button,sub]=listParts[id];
      button.dataset.status=status;button.setAttribute('aria-pressed',String(chosen));sub.textContent=labels[status];
    }
    for(const {a,b,line} of lines){
      const p=C.status(state,a),q=C.status(state,b);
      // Show a traveled route only when both of its nodes were actually visited.
      line.setAttribute('class',finished(p)&&finished(q)?'done':finished(p)&&['open','in-progress'].includes(q)?'open':'');
    }
  }
  const townKeys={millbrook:'millbrook_town',oakenshield:'oakenshield_town'};
  const townArt={gate:'gate-town',millbrook:'millbrook-town',oakenshield:'oakenshield-town',riverbend:'riverbend',frostcrag:'frostcrag-town',ashenford:'ashenford-town',ironpeak:'ironpeak-town',halcyon:'halcyon-town',sunscar:'sunscar-town'};
  const openBriefing=()=>{
    const dest=$('briefTitle').getClientRects().length?$('briefTitle'):$('brief');
    if(dest===$('brief'))dest.tabIndex=-1;
    dest.focus({preventScroll:true});
    $('brief').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
  };
  $('warToggle').onclick=()=>{
    const hidden=$('warStage').classList.toggle('tracker-off');
    $('warToggle').textContent=hidden?'Show Quests':'Hide Quests';
    $('warToggle').setAttribute('aria-expanded',String(!hidden));
  };
  $('warLedger').onclick=()=>{
    const ledger=$('campaignJournal');ledger.scrollIntoView({block:'start'});$('journalTitle').tabIndex=-1;$('journalTitle').focus({preventScroll:true});
  };
  $('warOrders').onclick=()=>{
    const launch=$('actionGroup').querySelector('.action-primary:not(:disabled)');
    if($('warOrders').dataset.launch==='yes'&&launch)launch.click();else openBriefing();
  };
  function drawWarTable(declined=false){
    const d=C.sites[selected],status=C.status(state,selected);
    const co=window.RiverCompany.read(storage?.getItem(window.RiverCompany.SAVE));
    const P=window.RiverParties;
    if(P){const map=$('mapPins');let board=$('warPartyBoard');
     if(!board){board=el('section',undefined,'party-board');board.id='warPartyBoard';map.parentElement.after(board);}
     const trip=P.latest(co,C.SAVE,state.stage);
     const coords=Object.fromEntries(Object.entries(C.sites).map(([id,p])=>[id,[p.x,p.y]]));
     P.paint(map,board,P.groups(co,{trip,coords,terminal:!!state.road?.ending,current:state.records.at(-1)?.map??'gate'}));
    }
    const fit=co.roster.filter(p=>p.state==='ready').length;
    $('warDay').textContent='Camp day '+co.day;$('warRoster').textContent=fit+' ready';
    $('warSilver').textContent=state.silver;$('warSupply').textContent=state.supply;$('warRenown').textContent=state.renown;
    const handoff=pendingHandoff();
    $('warGoalTitle').textContent=handoff?['Close out the road job','Spend the night at camp','Travel to Riverbend','Read Roderic’s letter'][handoff.step]:declined?'Find another commission':['Meet Iona at Gate Ward Castle','Secure the supply route','Hold Riverbend','Open the last road','Chapter complete'][state.stage];
    $('warGoal').textContent=state.stage>=4&&!declined?'Your dispatch ledger holds the record of Chapter I.':$('chapterPurposeText').textContent;
    const steps=[['Muster at Gate Ward',state.stage>0],['Resolve the approach road',state.records.some(r=>['millbrook','oakenshield'].includes(r.map))],['Resolve the siege at Riverbend',state.records.some(r=>r.map==='riverbend')],['Resolve a frontier expedition',state.records.some(r=>['frostcrag','ashenford'].includes(r.map))]];
    $('warSteps').replaceChildren(...(declined?[]:steps).map(([copy,done],i)=>{
      const li=el('li',copy);li.dataset.step=done?'done':i===state.stage?'next':'later';return li;
    }));
    const live=(declined?[]:C.levels[state.stage]??[]).filter(id=>!['bypassed','locked','future'].includes(C.status(state,id)));
    $('warQuests').replaceChildren(...live.map(id=>{
      const q=button('',()=>focusBrief(id));q.append(el('strong',C.sites[id].name),el('span',labels[C.status(state,id)]));q.setAttribute('aria-pressed',String(id===selected));return q;
    }));
    const alert=$('warAlert');
    alert.textContent=state.pending?'Expedition underway · '+C.sites[state.pending.map].name:declined?'Iona’s commission is closed.':status==='bypassed'?'Road closed · You chose a different approach.':'';
    alert.hidden=!alert.textContent;
    $('warDestinationArt').src='./assets/locations/'+townArt[selected]+'.webp';
    $('warDestinationStatus').textContent=d.terrain+' · '+labels[status];
    $('warDestinationName').textContent=declined?'Sable’s overflow road':approachContext(selected)?.name??d.name;
    $('warDestinationCopy').textContent=declined?'A smaller job opens a different path into the succession.':approachContext(selected)?.goal??d.blurb;
    $('warTown').hidden=status==='bypassed';
    $('warTown').href='./camp/?chapter=one&place='+(townKeys[selected]||selected);
    const review=$('warOrders');
    const canMarch=!handoff&&!declined&&((status==='open'&&!$('actionGroup').querySelector('.action-primary')?.disabled&&!!$('actionGroup').querySelector('button.action-primary'))||status==='in-progress'&&!!$('actionGroup').querySelector('a.action-primary'));
    review.dataset.launch=canMarch?'yes':'no';
    review.textContent=canMarch?(status==='in-progress'?'Reopen Battle':'March Here'):'Open Briefing';
  }
  function summary(rec){
    return '+'+rec.silver+' silver'+(rec.renown?' · +'+rec.renown+' renown':'')+(rec.supply?' · +'+rec.supply+' supply':'')+' · '+time(rec.elapsedSeconds);
  }
  function deltaText(delta){
    const names={silver:'silver',supply:'supply',renown:'renown'};
    return Object.entries(delta||{}).filter(([,n])=>n!==0).map(([k,n])=>(n>0?'+':'−')+Math.abs(n)+' '+names[k]).join(' · ')||'No cost';
  }
  function addLesson(row,lesson){
    if(!lesson)return;
    const box=el('details',undefined,'lesson-entry');
    box.append(el('summary',lesson.model+' · '+lesson.label),el('p',lesson.line),el('p','Decision: '+deltaText(lesson.delta)));
    if(lesson.forecast)box.append(el('p','Your forecast: '+lesson.forecast+'.'));
    box.append(el('p',lesson.evidence),el('p',lesson.reflection));
    row.append(box);
  }
  function contractRecap(){
    if(!state.interview?.signed)return null;
    const contract=el('li');
    const answers=state.interview.answers.map((id,i)=>C.interview.questions[i].options.find(o=>o.id===id)).filter(Boolean);
    contract.append(el('strong','Reedmark contract · Signed by Captain Rowan'));
    for(const a of answers)contract.append(el('p',a.label+' · '+deltaText(a.delta)));
    for(const k of ['silver','supply','renown']){
      const amounts=answers.map(a=>a.delta?.[k]).filter(Number.isFinite);
      if(amounts.length)contract.dataset[k]=String(amounts.reduce((sum,n)=>sum+n,0));
    }
    return contract;
  }
  function drawRecords(){
    const list=$('records'),entries=[],notes=el('ul');
    list.replaceChildren();
    const contract=contractRecap();if(contract)$('records').append(contract);
    if(state.briar?.acknowledged){
      const note=el('li',state.briar.camp?'Briar-Ridge · Dry Camp claimed':state.briar.loss?'Briar-Ridge · Company withdrew':'Briar-Ridge · Job declined');
      list.append(note);notes.append(note.cloneNode(true));
    }
    if(!state.records.length&&!state.pending)list.append(el('li',state.stage?'The company is mustered. No battle results yet.':'No dispatches yet. Muster at Gate Ward to begin.','muted'));
    for(const rec of state.records){
      const row=el('li'), title=el('strong',C.sites[rec.map].name+' · '+labels[rec.outcome]);
      row.append(title,el('p',summary(rec)));window.RiverMission?.result(row,rec);
      if(rec.map==='riverbend'){
        const o=rec.objectives;
        row.append(el('p','Outer gate '+(o.outerGateBreached?'breached':'intact')+' · Market '+(o.marketCaptured?'captured':'not captured')+' · Keep '+(o.keepCaptured?'fell':'not captured')));
      }
      if(rec.contract)row.append(el('p','Millbrook contract · Bid Day '+rec.contract.day+' · Wagon reached '+rec.contract.pct+'% of the route.'));
      addLesson(row,rec.lesson);
      list.append(row);entries.push({record:rec,name:C.sites[rec.map].name,row});
    }
    if(state.pending){
      const choice=C.choiceFor(state,state.pending.prep),row=el('li');
      row.append(el('strong',C.sites[state.pending.map].name+' · In campaign'),
        el('p',choice?choice.line+' '+deltaText(state.pending.delta)+'.':'Awaiting the battle report.'));
      list.append(row);entries.push({record:{runId:state.pending.runId,map:state.pending.map},name:C.sites[state.pending.map].name,row});
    }
    window.RiverDispatchLedger?.mount(list,{entries,contract,notes,continueTo:'#brief',label:'Return to briefing',continueAction:()=>openBriefing()});
  }
  function newRun(){
    if(typeof crypto.randomUUID==='function')return crypto.randomUUID();
    return 'run-'+Date.now().toString(36)+'-'+Array.from(crypto.getRandomValues(new Uint32Array(2)),n=>n.toString(36)).join('-');
  }
  function openConfirm(id){const dialog=$(id);dialog.returnValue='cancel';dialog.showModal();}
  function button(text,callback,css='action-primary'){
    const b=el('button',text,css);b.type='button';b.onclick=callback;return b;
  }
  let acknowledgeOpening=false;
  function openingLine(speaker,text,current=false){
    const row=el('li',undefined,current?'current':undefined);
    row.dataset.speaker=speaker==='Captain Rowan'?'rowan':speaker==='Rook'?'rook':'iona';
    if(current){row.id='openingCurrent';row.tabIndex=-1;}
    if(current){
      row.append(el('b',speaker,'speaker-line'),el('p',text,'dialogue-voice'));
    }else row.append(el('b',speaker),el('p',text));return row;
  }
  let replayOpeningAt=null;
  function openingSpeaker(name,role){
    $('openingPaperName').textContent=name;$('openingPaperRole').textContent=role;
    $('openingListener').hidden=/rowan/i.test(name);
  }
  function storyLine(box,who,copy){
    const p=el('p','“'+copy+'”','dialogue-voice');
    box.append(window.RiverScenery?.speakerPlate(p,who,{noListener:true})??p);
  }
  const briarUrl=p=>'../campaign-field/index.html?map='+encodeURIComponent(p.map)+'&run='+encodeURIComponent(p.runId);
  function drawBriar(){
    const box=$('briarStory'),b=state.briar,offer=B.opening(state)&&!replayOpeningAt&&!state.prologueAt;
    box.hidden=!offer||b?.acknowledged===true;
    if(box.hidden)return false;
    document.body.classList.add('cinematic-hiring');
    $('opening').hidden=$('warTable').hidden=$('campaignJournal').hidden=true;
    const day=window.RiverCompany?.read(storage?.getItem(window.RiverCompany.SAVE)).day??1;
    const title=b?.status==='resolved'?'After the ridge':'Briar-Ridge Camp';
    const choose=id=>{readLive();const next=B.take(state,id);if(next!==state&&save(next)){if(id==='advance')J.update(storage,c=>({...c,roster:c.roster.map(p=>p.name==='Tarin'?{...p,trust:Math.max(-2,(p.trust||0)-1)}:p)}));render();}};
    const march=()=>{
      readLive();if(state.sidePending){location.assign(briarUrl(state.sidePending));return;}
      const next=B.sideLaunch(state,newRun(),'briar');if(next&&save(next))location.assign(briarUrl(next.sidePending));
    };
    const onward=()=>{readLive();if(save({...state,briar:{...state.briar,acknowledged:true}}))render();};
    let lines,choices,note;
    if(!b){
      lines=B.hook;
      choices=B.offers.map(([id,label,effect,reply])=>({label,effect,quote:'“'+reply+'”',run:()=>choose(id),disabled:!storage}));
    }
    else if(b.status==='accepted'){
      const selected=B.offers.find(o=>o[0]===b.offer);
      lines=[[selected[4],selected[5]]];
      note='Clear the wooded quarry before dark. The camp is only yours if you hold it.';
      choices=[{label:state.sidePending?'Reopen Briar-Ridge':'March to Briar-Ridge',run:march,disabled:!storage}];
    }else{
      const line=b.offer==='decline'?'Smart for the rations, Captain. Still leaves squatters sitting above our road.':
        b.camp?'Dry stone, one narrow approach, and a decent well.'+(b.parley==='pressed'?' Cost us bruises we didn’t need.':B.persistent(state)?' Keep a double watch. The men we let walk know where we sleep.':''):
        'They held the high rocks. We’re back in the mud.';
      lines=[['Rook',line]];
      if(b.offer==='decline')lines.push(['Tarin’s cousin','The watch won’t ride past the gate for three silver. Fine. I’ll remember who walked.']);
      if(b.camp)lines.push(['Tarin','My cousin’s squared up. Next time the vanguard needs someone who can keep up, you’ve got my stirrups.']);
      if(b.loss)lines.push(['Tarin’s cousin','Keep your silver. I’m heading inside Riverbend’s walls before dark.']);
      if(b.camp)note='Dry Camp secured · '+b.fee+' silver · '+b.supply+' supply. Rest costs one less camp coin here during Chapters I and II.';
      choices=[{label:'Continue to Gate Ward',run:onward,disabled:!storage}];
    }
    box.replaceChildren();
    window.RiverSceneDeck.mount(box,{title,eyebrow:'Day '+day+' · By Rowan’s Fire',art:'briar-ridge-fire',
      chapter:'Chapter I · The Captain for Hire',immersive:true,note,choices,cta:'Give Order →',
      lines:lines.map(([speaker,copy])=>[speaker,'“'+copy+'”',speaker==='Tarin’s cousin'?'Carter':undefined])});
    return true;
  }
  function drawElara(){
    const box=$('briarStory'),b=state.elaraBid,visible=B.opening(state)&&state.briar?.acknowledged&&state.prologueAt>=C.prologue.length&&!b?.acknowledged;
    box.hidden=!visible;if(!visible)return false;
    $('opening').hidden=$('warTable').hidden=$('campaignJournal').hidden=true;
    const deck=window.RiverSceneDeck;
    box.replaceChildren();
    document.body.classList.add('cinematic-hiring');
    const choose=id=>{readLive();const next=B.bid(state,id);if(next!==state&&save(next)){render();$('briarStory').querySelector('.sd-words')?.focus({preventScroll:true});}};
    const heading={title:'Elara’s Bid at Millbrook Ford',eyebrow:'Gate Ward · Hiring Hall',chapter:'Chapter I · The Captain for Hire',art:'elara-hiring-hall',immersive:true};
    const copy=(label,run,effect)=>({label,run,effect,disabled:!storage});
    const quoted=words=>'“'+words+'”';
    if(!b){
      deck.mount(box,{...heading,context:'Elara is hiring one company to escort her clerk and the sealed tax ledger. This bid does not sign Iona’s grain commission.',cta:'Submit bid →',ctaFor:o=>'Submit '+o.tone.toLowerCase()+' bid →',lines:B.bidTalk.map(([speaker,line])=>[speaker,quoted(line)]),
       choices:B.bids.map(([id,label,effect,line])=>({...copy(label,()=>choose(id),effect),labelShort:label.split(' · ')[1],tone:label.split(' · ')[0],quote:quoted(line),high:id==='sharp'}))});
    }else{
      const reply=B.bids.find(o=>o[0]===b.tone);
      const lines=[[reply[4],quoted(reply[5])]];
      if(b.status==='risk'){
        deck.mount(box,{...heading,lines,cta:'Confirm order →',tag:'Contract',choices:[copy('Stand by your bid',()=>choose('press'),B.ledgerTerms(4)),copy('Let Sable take the bid',()=>choose('withdraw'),'Lose the ledger job. Iona’s grain and woodland roads are still open.')]});
      }else{
        lines.push(['Elara',quoted(b.status==='sable'?'Sable takes the ledger. Iona still needs the grain road open. Ask her about the grain wagon or the woodland road.':b.tone==='pragmatic'?'Hal goes with you, Rowan. Three if the ledger crosses intact. Iona’s commission is still unsigned.':'You have the escort. Hal and the ledger go together. Iona will settle her own terms with you.')]);
        deck.mount(box,{...heading,lines,note:b.status==='sable'?'Elara’s ledger job is closed to Rowan. Iona’s interview is still ahead.':'Ledger escort awarded · '+B.ledgerTerms(b.fee)+'. Hear Iona’s terms before choosing your first expedition.',
          choices:[copy('Meet Iona about the grain road →',()=>{readLive();if(save({...state,elaraBid:{...state.elaraBid,acknowledged:true}}))render();})]});
      }
    }
    return true;
  }
  function paintOpening(lines,start,chapter,art,context){
    const host=$('opening'),deck=window.RiverSceneDeck;
    if(!deck)return;
    document.body.classList.add('cinematic-hiring');
    const extras=[];
    if(!$('openingModel').hidden){const model=$('openingModel').cloneNode(true);model.removeAttribute('id');extras.push(model);}
    for(const [id,label] of [['openSceneLog','Dialogue log'],['openRealmMap','Preview realm map']])extras.push(button(label,()=>$(id).click(),'quiet'));
    // Leave the original controls in place to retain event bindings and reducer validation.
    host.querySelector('.stage-layout').classList.add('scene-deck-source');
    deck.mount(host,{title:$('openingTitle').textContent,eyebrow:$('openingSetting').textContent,chapter,art,immersive:true,lines,start,context,choices:deck.actions($('openingChoices')),note:$('openingTerms').textContent||undefined,extras,tag:'Contract'});
  }
  function focusOpening(){($('opening').querySelector('.sd-words')??$('openingCurrent'))?.focus({preventScroll:true});}
  function drawOpening(){
    const view=C.openingView(state);
    const replay=replayOpeningAt!==null, beat=replay?C.prologue[replayOpeningAt]:null;
    const before=beat?{...beat,at:replayOpeningAt}:C.prologueView(state);
    const visible=Boolean(view||before);
    $('opening').hidden=!visible;$('warTable').hidden=visible;$('campaignJournal').hidden=visible;
    $('openSceneLog').hidden=$('openRealmMap').hidden=!visible;
    if(!visible)return false;
    window.RiverScenery?.backdrop($('opening'),before?'camp':'hiring-hall');
    $('railRoad').toggleAttribute('aria-current',!!before);$('railIona').toggleAttribute('aria-current',!before);
    $(before?'railRoad':'railIona').setAttribute('aria-current','step');
    $('openingSetting').textContent=before?'Gate Ward · Before the interview':view.setting;
    $('openingTitle').textContent=before?'A Road Home':'The Riverbend Contract';
    $('openingRole').textContent=before?'Your company':'House Reedmark';
    $('openingBeat').textContent=before?'Beat '+(before.at+1)+' / '+C.prologue.length:view.complete&&!acknowledgeOpening?'Contract ready':'Exchange '+Math.min(C.interview.questions.length, view.replies.length+(acknowledgeOpening?0:1))+' / '+C.interview.questions.length;
    $('openingModel').hidden=!!before;
    $('opening').classList.toggle('stage-prologue',!!before);
    $('openingChoices').setAttribute('aria-label',before?'Continue the opening scene':'Choose Rowan’s reply');
    if(before){
      $('openingPortrait').src=before.portrait;
      $('openingPortraitName').textContent=before.speaker;openingSpeaker(before.speaker,/rook/i.test(before.speaker)?'Ward sergeant':'Gate Ward');
      $('openingTranscript').replaceChildren(openingLine(before.speaker,before.line,true));
      $('openingPrompt').textContent='The Captain for Hire';
      $('openingTerms').textContent='';
      $('openingHistory').replaceChildren(...C.prologue.slice(0,before.at+1).map(b=>openingLine(b.speaker,b.line)));
      const end=replay&&before.at===C.prologue.length-1;
      const next=button(end?'Return to war table':!replay&&state.briar?.acknowledged&&before.at===C.prologue.length-1?'Enter the bidding hall':before.action,()=>{
        if(replay){
          replayOpeningAt=end?null:before.at+1;render();
          if(end)$('replayOpening')?.focus({preventScroll:true});else focusOpening();
          return;
        }
        readLive();
        const moved=C.advancePrologue(state,before.at);
        if(moved!==state&&save(moved)){render();focusOpening();}
      });
      next.disabled=!storage&&!replay;$('openingChoices').replaceChildren(next);
      paintOpening(C.prologue.slice(0,before.at+1).map(b=>[b.speaker,b.line]),before.at,'Chapter I · A Road Home','briar-ridge-fire');
      return true;
    }
    const lines=[[view.patron,view.greeting]];
    const termsSetup=view.questions[0].setup;
    if(state.elaraBid?.status==='won'&&termsSetup)lines.push([view.patron,termsSetup]);
    for(const [i,reply] of view.replies.entries()){
      lines.push([view.patron,view.questions[i].prompt],[view.captain,reply.reply],[view.patron,reply.answer]);
    }
    lines.push(view.complete?[view.patron,view.close]:[view.patron,view.question.prompt]);
    const talk=$('openingTranscript');talk.replaceChildren();
    const active=acknowledgeOpening&&view.replies.length?lines.length-2:lines.length-1;
    const [speaker,words]=lines[active];
    const quote=words;
    talk.append(openingLine(speaker,quote,true));
    $('openingPortrait').src='succession/portraits/'+(speaker==='Captain Rowan'?'rowan':'iona')+'.webp';
    $('openingPortraitName').textContent=speaker;openingSpeaker(speaker,/rowan/i.test(speaker)?'Company captain':'Riverbend’s factor');$('openingPrompt').textContent=acknowledgeOpening?'Continue the conversation':view.complete?'Your agreement':'Rowan’s reply';
    const choices=$('openingChoices');choices.replaceChildren();
    $('openingTerms').textContent=view.complete&&!acknowledgeOpening?'Terms on signing: '+deltaText(view.delta)+'.':'';
    const log=$('openingHistory');
    const recap=state.prologueAt===C.prologue.length?C.prologue.map(beat=>[beat.speaker,beat.line]):[];
    log.replaceChildren(...[...recap,...lines.slice(0,active+1)].map(([name,words])=>openingLine(name,words)));
    if(acknowledgeOpening){
      choices.append(button('Continue',()=>{acknowledgeOpening=false;render();focusOpening();}));
      paintOpening(lines.slice(0,active+1),active,'Chapter I · '+$('openingBeat').textContent,'hiring-hall');
      return true;
    }
    const walkContract=()=>{
      readLive();const next=C.declineOpening(state);if(next===state||!R)return;
      if(save(R.chapterOne(next,'declined'))){
        acknowledgeOpening=false;selected='gate';render();$('briefTitle').focus();
      }
    };
    const choiceCard=(choice,choose)=>{
      const reply=button('',choose,'branch-option');
      reply.disabled=!storage;
      reply.append(el('b',choice.label),el('span','“'+choice.reply+'”','reply-spoken'));
      if(choice.tag)reply.append(el('span',choice.tag,'interview-choice-tag'));
      reply.append(el('span',choice.effect??(deltaText(choice.delta)+' on signing'),'cost'));
      return reply;
    };
    if(view.complete){
      const sign=button('Sign the contract',()=>{
        readLive();const next=C.signOpening(state);if(next===state)return;
        if(save(R?.chapterOne(next,'signed')??next)){
          const D=window.RiverChronicleState;
          if(D)J.update(storage,c=>D.put(c,{id:'iona-charter:'+c.day,title:'Iona hires the company',copy:next.promise_type==='people_first'?'Rowan signed the commission and promised to bring his people home first.':'Rowan signed the commission and promised to deliver what he was paid for.',tag:'Charter signed',art:'hiring-hall'}));
          selected=R?.read(state).millbrookDeclined?'oakenshield':C.levels[state.stage][0];say('Reedmark hired your company. The approach to Riverbend is now open.');
          render();$('mapTitle').setAttribute('tabindex','-1');$('mapTitle').focus();
        }
      });
      sign.disabled=!storage;sign.append(el('b','Sign the grain commission'),el('small','Apply the agreed signing terms and record your promise. Choose one approach next.'));sign.firstChild.remove();choices.append(sign);
      if(R)choices.append(choiceCard(view.walkAway,walkContract));
    }else{
      for(const choice of view.question.options){
        if(choice.id===view.walkAway.id){
          if(R)choices.append(choiceCard(choice,walkContract));
          continue;
        }
        choices.append(choiceCard(choice,()=>{
          readLive();
          const next=C.answerOpening(state,view.question.id,choice.id);
          if(next!==state&&save(next)){acknowledgeOpening=true;render();focusOpening();}
        }));
      }
    }
    paintOpening(lines,view.replies.length?lines.length-1:0,'Chapter I · '+$('openingBeat').textContent,'hiring-hall',view.complete?'Signing opens the road job. It does not send the company out or count as a delivery.':view.replies.length?'Choose what Rowan promises if the grain and his people are both at risk. This promise carries into later chapters.':'Iona is commissioning Rowan to reopen the grain road. Choose how to provision the company; resources move only when you sign.');
    return true;
  }
  const J=window.RiverTravel;
  function routeKey(){return C.SAVE+':'+state.stage+':'+(state.records.at(-1)?.runId??'first');}
  function approachContext(id){
    if(state.stage===3&&C.levels[3].includes(id))return {name:C.sites[id].name,goal:C.frontierOrders(id)};
    if(state.stage!==1)return null;
    if(id==='millbrook'&&C.ledgerBrief(state))return C.ledgerBrief(state);
    if(id==='millbrook')return {name:'Iona’s grain escort',goal:'Escort the grain wagon across Millbrook. A part delivery is not a full delivery.'};
    if(id==='oakenshield')return {name:'Open the Oakenshield road',goal:'Secure the woodland route for Riverbend. There is no wagon to deliver on this approach.'};
    return null;
  }
  function travelSpec(id){
    return {key:routeKey(),target:id,label:C.sites[id].name.replace(/^Hold /,''),href:location.pathname+'?sceneFocus='+id,
      job:approachContext(id),arrivalPlace:({frostcrag:'Frostcrag Village',ashenford:'Ashenford Waytown'})[id],promise:window.RiverSave?.promise(state),staysInCamp:id==='millbrook'&&state.elaraBid?.status!=='won'?p=>state.millbrook?.assignments?.[p.id]==='camp':null,
      camp:'./camp/?chapter=one&place=camp',...(id==='riverbend'?{
        arrival:S.arrival,outerIntel:S.iron,
        penalty:'The beacon watch has been pulled inside. Relief takes 8 seconds longer.',
        scout:'The watch will show you the approach. Your Scout Detachment starts 15 paces nearer the outer line.'
      }:{penalty:'Enemy relief moves 8 seconds sooner.',scout:'Your approach chart will be open when the battle begins.'})};
  }
  const getTravel=()=>J.get(J.read(storage),routeKey());
  function offerTravel(id){
    const t=travelSpec(id),wagons=1+(id==='millbrook'&&state.millbrook?.terms==='stores'?1:0);
    J.update(storage,v=>J.offer(v,t.key,id,t.label,t.href,{wagons,origin:state.records.at(-1)?.map??'gate',...(id==='riverbend'?{summons:{growing:(R?.read(state).scale??0)>0,remnant:B.persistent(state)?state.briar.bandits:null}}:{})}));
    return t;
  }
  function pickTravel(id,holder){
    const current=getTravel();
    if(!current&&id==='oakenshield'){
      const choose=button('Choose Oakenshield Glade',()=>{readLive();if(!getTravel())offerTravel(id);render();},'quiet');
      choose.disabled=!storage;holder.append(choose);return false;
    }
    if(current&&current.target!==id){
      const change=button(current.phase==='offer'?'Choose '+C.sites[id].name:'Return to orders for '+current.label,()=>{
        readLive();
        const trip=getTravel();
        if(trip?.phase==='offer')offerTravel(id);
        focusBrief(getTravel()?.target??id);
      },'quiet');
      change.disabled=!storage;
      holder.append(el('p','Current orders: '+current.label+'.'),change);
      return false;
    }
    const spec=current&&current.phase!=='offer'?travelSpec(id):offerTravel(id);
    J.render(holder,storage,spec,()=>{
      if(id==='riverbend'&&getTravel()?.summons){syncSummons();}
      render();
    });
    return travelMatches(id);
  }
  function travelMatches(id){
    const q=getTravel();
    return q?.target===id?J.packet(q,J.read(storage)):id==='riverbend'&&C.handoff(state)?.step===4&&!q?{arrival:'on-time',rear:[],scouted:false}:null;
  }
  function launch(id){
    readLive();
    const trip=travelMatches(id);
    if(!trip){say('Choose your march, finish the journey and report in first.');render();return;}
    const next=state.decision&&!(id==='riverbend'&&pendingHandoff())&&C.launch(state,id,newRun());
    if(next)next.pending.travel=trip;
    if(!next){say('This route is not available with your current progress or supplies.',true);render();return;}
    if(save(next))location.assign(C.gameUrl(state.pending));
  }
  function openPosture(){
    const show=C.status(state,selected)==='open'&&selected!=='gate'&&selected!=='riverbend';
    $('prepPanel').hidden=!show;
    for(const input of $('prep').querySelectorAll('input')){
      input.checked=state.plan===input.value;
      const option=C.plans[input.value], picked=C.choiceFor(state);
      input.disabled=option.cost>state.supply+(picked?.delta.supply??0)||!storage;
    }
    $('prepHelp').textContent=C.plans[state.plan].text;
  }
  function drawAudience(visible){
    const card=$('audience');card.hidden=!visible;if(!visible)return;
    const a=C.audience(state);
    window.RiverScenery?.backdrop(card,window.RiverScenery.mapArt[selected]??'hiring-hall');
    const label='Strategic model: '+a.model;
    $('audienceName').textContent=a.speaker;$('audienceMark').textContent=a.mark;$('audienceSeat').textContent=a.seat;
    $('audienceFace').hidden=state.stage!==1;$('audienceMark').hidden=state.stage===1;
    $('audienceContext').textContent=a.context;$('audienceContext').hidden=!a.context;$('audienceQuote').textContent='“'+a.quote+'”';
    const lines=[...(a.context?[[a.speaker,'“'+a.context+'”']]:[]),[a.speaker,'“'+a.quote+'”']];
    $('modelName').textContent=label;$('modelLesson').textContent=a.lesson;
    const forecast=$('forecast');
    if(forecast.dataset.stage!==String(state.stage)){
      forecast.replaceChildren(new Option('No forecast',''),...a.forecasts.map(([k,t])=>new Option(t,k)));
      forecast.dataset.stage=String(state.stage);
      $('modelName').parentElement.open=false;
    }
    forecast.value=state.forecast||'';
    forecast.disabled=!storage;
    const holder=$('branchOptions');holder.replaceChildren();
    const late=state.stage===2&&getTravel()?.result==='late';
    for(const o of a.options){
      const b=button('',()=>{
        readLive();
        if(save(C.decide(state,o.id))){render();$('branchOptions').querySelector('[data-decision="'+o.id+'"]')?.focus({preventScroll:true});}
      },'branch-option');
      b.dataset.decision=o.id;b.disabled=!storage||!C.canChoose(state,o.id);b.setAttribute('aria-pressed',String(state.decision===o.id));
      const effect=late?(o.id==='stores'?o.effect.replace('Normal relief at 70 seconds.','With the outer road closed, relief arrives at 78 seconds.'):
        o.effect.replace('62 seconds instead of 70','70 seconds instead of 78')):o.effect;
      b.append(el('b',o.label),el('span',effect),el('span',deltaText(o.delta)+(b.disabled&&storage?' · Cannot afford with current posture':''),'cost'));
      holder.append(b);
    }
    const deck=window.RiverSceneDeck;
    if(deck){
      for(const n of [card.querySelector('.audience-head'),$('audienceContext'),$('audienceQuote'),holder])n?.classList.add('scene-deck-source');
      const model=$('modelName').parentElement;card.append(model);
      card.classList.add('has-scene-deck');
      deck.mount(card,{title:C.sites[selected].name+' briefing',eyebrow:a.seat,chapter:'Chapter I · '+arcs[state.stage],
        art:state.stage===1?'hiring-hall':'riverbend-castle',lines,tag:a.model,choices:deck.actions(holder),extras:[model],cta:'Give reply →'});
    }
  }
  function companyStatus(){
    try{
      const c=window.RiverCompany.read(storage?.getItem(window.RiverCompany.SAVE));
      return {trust:c.trust,drill:c.drill,ready:c.roster.filter(p=>p.state==='ready').length,people:window.RiverCompany.view(c).people,absent:c.roster.filter(p=>['dead','departed'].includes(p.state)).map(p=>p.name)};
    }catch{return {trust:0,drill:0,ready:25};}
  }
  function drawMillbrook(show){
    const box=$('millbrookContract');box.hidden=!show;if(!show)return;
    window.MillbrookUI.draw(box,{state,company:companyStatus(),enabled:!!storage,el,button,assign:(id,order)=>{
      readLive();const next=M.assign(state,companyStatus(),id,order);
      if(!next){say('Keep two ready soldiers in each full squad and at most one reserve per squad.',true);return false;}
      if(save(next)){state=next;return true;}return false;
    },choose:id=>{
      if(id==='oakenshield'||id==='debrief-next'){
        if(id==='oakenshield'&&storage&&R){
          readLive();
          const road=R.read(state);
          if(!save({...state,road:{...road,millbrookDeclined:true}}))return;
          if(!getTravel()||getTravel()?.phase==='offer')offerTravel('oakenshield');
        }
        if(id==='debrief-next'){stepHandoff(0);return;}
        focusBrief('oakenshield');return;
      }
      readLive();
      if(id==='launch'){
        const trip=travelMatches('millbrook');
        if(!trip){say('Choose a march in the travel panel and report in before starting the escort.');render();document.querySelector('.travel-card')?.scrollIntoView({block:'nearest'});return;}
        const next=C.launchMillbrook(state,newRun(),companyStatus());
        if(next)next.pending.travel=trip;
        if(next&&save(next))location.assign(C.gameUrl(state.pending));
        else if(!next)say('The escort needs at least two fit infantry. Treat wounded soldiers in Company Camp or revise the muster.',true);
        return;
      }
      const next=M.act(state,id,companyStatus());
      if(next!==state){
        const before=M.read(state.millbrook);
        if(next.millbrook.day>before.day)next.millbrook.campDay=J.read(storage).day+next.millbrook.day-before.day;
      }
      if(next!==state&&save(next)){render();($('millbrookContract').querySelector('.sd-words')??$('millbrookCurrent'))?.focus({preventScroll:true});}
    }});
  }
  function syncSummons(){
    readLive();const h=C.handoff(state), q=getTravel();
    if(!q?.summons||!h||state.pending||h.step<1||h.step>3)return;
    if(q.phase==='ready'){
      save({...state,siegeHandoff:{runId:h.road.runId,step:4,day:J.read(storage).day},
       ...(q.outerIntel?{rodericIntel:{heardDay:q.arrived,observation:'guild-iron',attribution:'unverified'}}:{})});
      selected='riverbend';
    }else if(h.step===1&&q.phase!=='offer'){
      save({...state,siegeHandoff:{runId:h.road.runId,step:2,day:J.read(storage).day}});
    }
  }
  let showJourneyMap=false;
  function drawJourneyContext(h){
    const panel=$('journeyContext'),r=h?.road;
    $('warTable').classList.toggle('journey-layout',!!r);
    $('warTable').classList.toggle('journey-map-open',!!r&&showJourneyMap);
    panel.hidden=!r;if(!r)return;
    panel.replaceChildren();
    const art=el('div',undefined,'journey-landscape'),img=el('img');img.alt=r.map==='millbrook'?'Stone bridge over Millbrook Ford':'The woodland approaches at Oakenshield';
    img.src='../campaign-field/art/'+r.map+'.webp';art.append(img);
    art.append(el('span',r.outcome==='won'?'Road secured':'Company withdrew','journey-result'),el('h2',C.sites[r.map].name));
    panel.append(art,el('div',undefined,'journey-context-copy'));
    const copy=panel.lastChild;copy.append(el('p',r.description),el('h3','Spoils & Renown'));
    const dl=el('dl',undefined,'travel-stats');
    for(const [label,value] of [['Silver',r.silver],['Supply',r.supply],['Renown',r.renown]]){
      const d=el('div');d.append(el('dt',label),el('dd',Number.isFinite(value)?(value>0?'+':'')+value:'Not filed'));dl.append(d);
    }
    copy.append(dl);
    const map=button(showJourneyMap?'Hide realm map':'Open realm map',()=>{showJourneyMap=!showJourneyMap;render();if(showJourneyMap)$('mapTitle').focus();},'quiet');
    const town=el('a','View the illustrated town','quiet');town.href='./camp/?chapter=one&place='+({millbrook:'millbrook_town',oakenshield:'oakenshield_town'}[r.map]??r.map);
    copy.append(map,town);
  }
  function stepHandoff(step){
    readLive();
    if(step===1){
      if(!J.update(storage,v=>J.end(v)))return;
    }else if(step===2&&!travelMatches('riverbend'))return;
    const now=J.read(storage).day;
    const target=C.advanceHandoff(state,step,now);
    if(target===state)return;
    if(step===1||step===2)target.siegeHandoff.day=now;
    if(!save(target))return;
    selected=step>=2?'riverbend':C.handoff(state).road.map;
    render();
    const heading=document.getElementById('handoffTitle')||document.getElementById('audienceName');
    if(heading){heading.tabIndex=-1;heading.focus();}
  }
  function drawHandoff(h,follow,controls){
    const isMill=h.road.map==='millbrook';
    const card=el('section',undefined,'letter road-handoff');
    const title=el('h3',['Close out the road job','The night after','On the Riverbend road','A letter under the town seal'][h.step]);
    title.id='handoffTitle';
    card.append(el('span',h.step===0?'CHAPTER I · ROAD AFTERMATH':h.step===3?'CASTELLAN RODERIC · RIVERBEND CASTLE':'CHAPTER I · CAMP DAY '+h.day,'dialogue-kicker'),title);
    if(h.step===0){
      card.append(el('p',h.road.description),el('p','The road dispatch is filed. Check the roster and settle this job before you take another.'));
    }else if(h.step===1||h.step===2){
      const co=J.read(storage),q=getTravel();
      if(!q||q.phase==='offer'){
        const scene=S.dispatch(co);
        title.textContent='Roderic’s summons';
        card.dataset.scene='roderic-summons';
        card.append(el('p',scene.setting,'summons-stage'));
        storyLine(card,'Castellan Roderic',C.siegeLetter(h.road)[1]);
        for(const [who,line] of scene.lines)storyLine(card,who,line);
        const orders=el('details',undefined,'model-note');
        orders.append(el('summary','Read the signed note'),...S.note.map(line=>el('p',line)));
        card.append(orders);
      }else{
        title.textContent='On the Riverbend road';
        const [who,line]=S.orders(co,q.pace??'full');storyLine(card,who,line);
      }
    }else{
      card.append(el('p','At the town gate, Rowan reads the rest of Roderic’s letter.'));
      for(const line of C.siegeLetter(h.road))card.append(el('p',line));
    }
    const D=window.RiverSceneDeck;
    if(D){
      const copy=D.lines(card), notes=[...card.children].filter(n=>n.matches('p,details'));
      if(!copy.length)copy.push(...notes.filter(n=>n.matches('p')).map(n=>[h.step===3?'Roderic’s letter':'Road dispatch',n.textContent]));
      const extras=notes.filter(n=>n.matches('details,.summons-stage'));
      card.replaceChildren();
      D.mount(card,{title:title.textContent,eyebrow:h.step===3?'Riverbend Castle':'Company dispatch',chapter:'Chapter I · '+['Road aftermath','The summons','On the road','Orders for Riverbend'][h.step],
        lines:copy,art:h.step===3?'riverbend-castle':h.step===1?'camp':h.step===0?isMill?'millbrook':'oakenshield':'rain-road',extras});
    }
    follow.append(card);
    if(h.step===1||h.step===2){
      if(!pickTravel('riverbend',follow))return;
      if(getTravel()?.summons){syncSummons();queueMicrotask(render);return;}
    }
    if(h.step<2){
      const camp=el('a','Visit Company Camp','quiet');camp.href='./camp/?chapter=one&place=camp';controls.append(camp);
    }
    const b=button([isMill?'Close out the Millbrook job':'Close out the Oakenshield job','End day · Wake at dawn','Read Roderic’s full dispatch','Acknowledge letter · Meet Roderic'][h.step],()=>stepHandoff(h.step),h.step===3?'action-primary':'quiet');
    b.disabled=!storage;controls.append(b);
  }
  function drawBrief(){
    const site=C.sites[selected], status=C.status(state,selected),rec=state.records.find(r=>r.map===selected), recEnd=C.ending(state);
    const follow=$('followUp'), controls=$('actionGroup');
    $('brief').querySelector(':scope > .scene-deck')?.remove();$('briefTitle').classList.remove('scene-deck-source');$('briefText').classList.remove('scene-deck-source');
    follow.replaceChildren();controls.replaceChildren();
    $('terrain').textContent=site.terrain+' · '+labels[status];$('briefTitle').textContent=site.name;$('briefText').textContent=site.blurb;
    if(rec){
      const aftermath=C.frontierAftermath(rec.map,rec.outcome==='won',rec.objectives);
      follow.append(el('p',aftermath||rec.description),el('p',summary(rec),'muted'));
    }
    if(!rec&&C.levels[3].includes(selected))$('briefText').textContent=C.frontierOrders(selected);
    if(rec?.elaraLedger)storyLine(follow,rec.elaraLedger.outcome==='lost'?'Sable':'Elara',rec.elaraLedger.outcome==='intact'?'You kept the law standing when nobody was watching.':rec.elaraLedger.outcome==='damaged'?(rec.elaraLedger.halDown?'The chest is here. I need Hal’s account before I can certify what was inside.':'A broken seal is just paper, Rowan. Now Cael’s clerks will call it forged.'):'You sold her quick work, Rowan. The river kept the receipt.');
    else if(status==='future')follow.append(el('p','Plotted as a future destination. No battle is available here yet.','muted'));
    else if(status==='bypassed')follow.append(el('p','You chose the other road. Restart the chapter to take this route.','muted'));
    if(status!=='bypassed'){
      const town={millbrook:'millbrook_town',oakenshield:'oakenshield_town'}[selected]??selected;
      const visit=el('a','View the illustrated town','quiet');visit.href='./camp/?chapter=one&place='+town;follow.append(visit);
      const keep={gate:'gate_castle',riverbend:'riverbend_castle',ironpeak:'ironpeak_castle',sunscar:'sunscar_castle'}[selected];
      if(keep){const castle=el('a','View the castle','quiet');castle.href='./camp/?chapter=one&place='+keep;follow.append(castle);}
    }
    if(status==='open'&&['millbrook','oakenshield'].includes(selected)){
      const company=window.RiverCompany.read(storage?.getItem(window.RiverCompany.SAVE)),E=window.RiverDailyEcho;
      if(E?.knows(company,selected==='millbrook'?'venn_no_written_order':'knows_sable_took_river',state,1,'one'))follow.append(el('p',selected==='millbrook'?'Nessa’s road word: Venn’s badge is not a written order. Ask what Iona’s clerk actually saw.':'Nessa’s road word: Sable took the river. The Oakenshield route overlay will start open.','dialogue-facts'));
    }
    if(state.stage===3&&C.levels[3].includes(selected)&&!state.pending){
      const trip=getTravel();
      if(trip?.target===selected&&trip.phase==='ready')
        follow.append(el('p','Orders received. Open the battlefield when the company is ready to commit.','muted'));
    }
    if(selected==='riverbend'){
      const docs=el('a','Study the supplied Riverbend road and terrain references');docs.href='./reference/';follow.append(docs);
      if(status==='open')$('briefText').textContent='Hold the inner keep until relief arrives.';
    }
    if(recEnd&&C.levels[3].includes(selected)&&rec){follow.append(el('p',recEnd));window.RiverMission?.result(follow,rec);}
    if(state.pending?.map===selected){
      const choice=C.choiceFor(state,state.pending.prep);
      if(choice)follow.append(el('p','Audience reply: '+choice.label+'. '+choice.effect));
    }
    const declinedMill=R?.read(state).millbrookDeclined===true||state.millbrook?.step==='declined';
    const trip=getTravel();
    const reviewingAnotherRoad=status==='open'&&trip&&trip.target!==selected&&state.stage!==2&&!(selected==='millbrook'&&declinedMill);
    if(reviewingAnotherRoad){
      $('prepPanel').hidden=true;drawAudience(false);drawMillbrook(false);
      $('showCampaignMap').hidden=true;$('warTable').classList.remove('roam-with-dialogue');
      pickTravel(selected,follow);
      return;
    }
    const ledgerScene=selected==='millbrook'&&!!C.ledgerBrief(state)&&status==='open'&&!state.pending;
    const contractScene=!ledgerScene&&selected==='millbrook'&&(status==='open'||!!rec?.contract)&&(!declinedMill||!!rec?.contract);
    if(ledgerScene){
      $('briefTitle').textContent='Escort Hal & the ironbound ledger';$('briefText').textContent=C.ledgerBrief(state).goal;
      drawAudience(false);drawMillbrook(false);$('prepPanel').hidden=true;$('showCampaignMap').hidden=true;
      $('warTable').classList.remove('roam-with-dialogue');
      if(window.RiverSceneDeck){
        window.RiverSceneDeck.mount($('brief'),{title:$('briefTitle').textContent,eyebrow:'Millbrook Ford · Contract briefing',chapter:'Chapter I · The Captain for Hire',art:'millbrook',
         lines:[['Ledger dispatch',$('briefText').textContent]],context:'This is Elara’s job, not a grain escort. Pay: '+B.ledgerTerms(state.elaraBid.fee)+'.'});
        $('briefTitle').classList.add('scene-deck-source');$('briefText').classList.add('scene-deck-source');
      }
      if(pickTravel('millbrook',follow))controls.append(button('Deploy for Elara’s ledger escort',()=>{
        readLive();const trip=travelMatches('millbrook');const next=trip&&B.ledgerLaunch(state,newRun(),trip);
        if(next&&save(next))location.assign(C.gameUrl(next.pending));
      }));
      return;
    }
    const handoff=pendingHandoff();
    const millDebrief=handoff?.step===0&&selected==='millbrook'&&!!rec?.contract&&!state.millbrook?.afterRead;
    drawAudience(status==='open'&&selected!=='gate'&&!contractScene&&!handoff);openPosture();
    drawMillbrook(contractScene&&(!handoff||millDebrief)&&!(state.stage===2&&state.millbrook?.afterRead));
    if(handoff&&!millDebrief){
      $('prepPanel').hidden=true;follow.replaceChildren();
      drawHandoff(handoff,follow,controls);
      return;
    }
    if(selected==='riverbend'&&C.handoff(state)?.step===4){
      if(state.rodericIntel)follow.append(el('p',S.iron,'dialogue-facts'));
      const letter=el('details',undefined,'model-note');letter.append(el('summary','Read Roderic’s letter again'),...[...C.siegeLetter(C.handoff(state).road),...(getTravel()?.summons?S.note:[])].map(line=>el('p',line)));follow.append(letter);
    }
    $('warTable').classList.toggle('roam-with-dialogue',contractScene);
    $('showCampaignMap').hidden=!contractScene;
    if(contractScene){
      if(state.stage===1&&state.millbrook?.step==='muster'&&!state.pending)pickTravel('millbrook',follow);
      $('prepPanel').hidden=true;$('briefText').textContent='';
      if(rec)follow.replaceChildren();
      if(!recEnd)return;
    }
    if(selected==='millbrook'&&status==='open'&&declinedMill){
      follow.append(el('p','You closed the Millbrook bid. Iona’s larger commission remains in force.','muted'));
      controls.append(button('Look at Oakenshield',()=>focusBrief('oakenshield'),'quiet'));
      return;
    }
    if(status==='in-progress'){
      const a=el('a','Reopen battle','action-primary');a.href=C.gameUrl(state.pending);
      controls.append(a,button('Withdraw expedition',()=>openConfirm('withdrawConfirm'),'quiet'));
      follow.append(el('p','Finish the battle and return your result to advance. Reopening begins a fresh fight for the same expedition.','muted'));
    }else if(status==='open'&&selected==='gate'){
      controls.append(el('div','Lady Iona will open the war table when you sign her contract.','muted'));
    }else if(status==='open'){
      if(selected!=='riverbend'&&!pickTravel(selected,follow))return;
      const go=button(selected==='riverbend'?'Launch Hold Riverbend':'March to '+site.name,()=>launch(selected));
      go.disabled=!state.decision||!C.canChoose(state,state.decision)||!storage;
      if(go.disabled&&storage)controls.append(el('div','Choose your reply above to continue.','muted'));
      controls.append(go);
    }else if(status==='waiting'){
      controls.append(button('Show open expedition',()=>focusBrief(state.pending.map),'quiet'));
    }else{
      const next=state.pending?.map||C.levels[state.stage]?.[0];
      if(next&&next!==selected)controls.append(button('Show next destination',()=>focusBrief(next),'quiet'));
    }
    if(recEnd){
      const sequel=el('a','Continue to Chapter II: The Price of a Crown','action-primary');
      sequel.href='./succession/?crisis=1';controls.append(sequel);
    }
    if(!storage)controls.querySelectorAll('button').forEach(b=>{if(!b.classList.contains('quiet'))b.disabled=true;});
  }
  window.RiverInkWax?.install($('openInkWax'),()=>state,1);
  function render(){
    document.body.classList.remove('cinematic-hiring');
    $('campLink').hidden=state.stage===0;
    $('silver').textContent=state.silver;$('supply').textContent=state.supply;$('renown').textContent=state.renown;
    $('arc').textContent=arcs[state.stage]+' · '+state.records.length+'/3 battles';
    $('reset').disabled=!state.stage||!storage;
    document.body.classList.toggle('in-interview',!!C.openingView(state)||replayOpeningAt!==null);
    const roadPanel=$('roadPanel');
    if(roadPanel)roadPanel.hidden=true;
    document.querySelectorAll('[data-road-link]').forEach(link=>link.hidden=true);
    if(drawBriar()||drawElara()||drawOpening())return;
    if(R?.read(state).contract==='declined'){
      drawMap();
      $('chapterPurpose').hidden=false;
      $('chapterPurposeText').textContent='You turned down Iona’s commission. Sable can take the grain job; her broker offers you overflow work instead.';
      $('terrain').textContent='Outside the hiring room';
      $('briefTitle').textContent='A job under a different name';
      $('briefText').textContent='No commission or battle result was recorded. Take the smaller job and enter the succession without Iona’s backing.';
      $('followUp').replaceChildren();
      $('actionGroup').replaceChildren();
      const sequel=el('a','Take Sable’s overflow road to Chapter II','action-primary');
      sequel.href='./succession/?crisis=1';
      $('actionGroup').append(sequel);
      drawAudience(false);drawMillbrook(false);$('prepPanel').hidden=true;$('showCampaignMap').hidden=true;drawWarTable(true);
      return;
    }
    if(state.stage===1&&!state.pending&&Number.isSafeInteger(state.millbrook?.campDay))
      window.RiverCompany.moveToDay(storage,state.millbrook.campDay);
    syncSummons();
    const handoff=pendingHandoff();
    drawJourneyContext(handoff);
    if(state.stage===1&&!state.pending&&!getTravel()){
      if(R?.read(state).millbrookDeclined||state.millbrook?.step==='declined')offerTravel('oakenshield');
      else if(C.ledgerBrief(state)||state.millbrook?.step==='muster')offerTravel('millbrook');
    }
    if(state.stage===2&&(handoff?.step===1||handoff?.step===2)&&!state.pending&&!getTravel())offerTravel('riverbend');
    if(state.stage===3&&!state.pending&&!getTravel())offerTravel(C.levels[3][0]);
    $('chapterPurpose').hidden=state.stage<1||state.stage>=4;
    $('chapterPurposeText').textContent=state.stage===1?'Choose one approach to Riverbend. '+(state.elaraBid?.status==='won'?'At Millbrook, Rowan owes Elara a ledger escort. Oakenshield opens a separate road. Neither records a grain delivery.':R?.read(state).millbrookDeclined?'The Millbrook job is closed to Rowan. Open the Oakenshield road.':'At Millbrook you can escort Iona’s grain. At Oakenshield you can open the road without a wagon.'):state.stage===2?(handoff?'Settle the company’s first job, then travel to Riverbend to hear why the castellan has called you.':'Keep Riverbend’s inner keep in friendly hands until relief.'):
      state.records.at(-1)?.outcome==='won'?'Open a last road so Riverbend isn’t cut off again.':'Open a road home for the retreat.';
    drawMap();drawBrief();drawWarTable();drawRecords();
    if(R&&state.stage>=1){
      const company=()=>window.RiverCompany.read(storage?.getItem(window.RiverCompany.SAVE));
      window.RiverRoadUI?.panel(roadPanel,state,1,company(),(id,choice)=>{
        readLive();const next=R.choose(state,1,company(),id,choice);
        if(next!==state&&save(next)){render();say('Road decision recorded.');}
      });
    }
  }
  $('openSceneLog').onclick=()=>$('sceneLog').showModal();
  $('openRealmMap').onclick=()=>$('sceneMap').showModal();
  $('replayOpening').onclick=()=>{replayOpeningAt=0;render();focusOpening();};
  $('showCampaignMap').onclick=()=>{
    $('mapTitle').tabIndex=-1;$('mapTitle').focus({preventScroll:true});
    $('mapTitle').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
  };
  $('forecast').onchange=e=>{readLive();save(C.predict(state,e.target.value));};
  $('prep').addEventListener('change',e=>{if(e.target.name!=='plan')return;readLive();save(C.prepare(state,e.target.value));render();});
  $('reset').onclick=()=>openConfirm('resetConfirm');
  $('resetConfirm').addEventListener('close',()=>{
    if($('resetConfirm').returnValue!=='restart')return;readLive();const abandoned=state.pending;
    if(save(C.fresh())){if(abandoned)try{storage.removeItem(C.resultKey(abandoned.runId));}catch{} selected='gate';say('Chapter restarted. The company returns to Gate Ward.');render();}
  });
  $('withdrawConfirm').addEventListener('close',()=>{
    if($('withdrawConfirm').returnValue!=='withdraw')return;readLive();const pending=state.pending;
    if(pending&&save(C.withdraw(state))){try{storage.removeItem(C.resultKey(pending.runId));}catch{}say('Expedition withdrawn. Choose the next road again.');render();}
  });
  window.addEventListener('pageshow',()=>{readLive();importReturn();render();});
  window.addEventListener('storage',event=>{if(event.key===C.SAVE||event.key===null||event.key===C.resultKey(state.pending?.runId)||event.key===C.resultKey(state.sidePending?.runId)){readLive();importReturn();render();}});
  importReturn();
  const resumed=getTravel();if(resumed&&resumed.phase!=='offer'&&resumed.key===routeKey()&&!state.pending&&C.sites[resumed.target])selected=resumed.target;
  render();
})();
