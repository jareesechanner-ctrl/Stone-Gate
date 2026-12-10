(function () {
  'use strict';
  const C=window.RiverbendCampaign, M=window.MillbrookContract, $=id=>document.getElementById(id);
  let storage=null;
  try {storage=window.localStorage;storage.setItem(C.SAVE+'.probe','1');storage.removeItem(C.SAVE+'.probe');} catch {storage=null;}
  let state=C.read(storage?.getItem(C.SAVE)), selected=state.pending?.map||(state.stage===2&&state.millbrook?.step==='debrief'&&!state.millbrook.afterRead?'millbrook':null)||C.levels[state.stage]?.[0]||state.records.at(-1)?.map||'gate';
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
    const result=marked||state.pending?.runId;
    if(!result||!storage)return;
    const clean=new URL(location.href);clean.searchParams.delete('result');
    if(state.records.some(r=>r.runId===result)){
      if(marked)history.replaceState(null,'',clean);return;
    }
    if(state.pending?.runId!==result){say('This battle is not the expedition in your current campaign. No result was applied.',true);history.replaceState(null,'',clean);return;}
    let report;
    try {report=JSON.parse(storage.getItem(C.resultKey(result)));} catch {report=null;}
    const next=C.accept(state,report);
    if(!next){if(marked){say('This expedition has no finished result yet. Reopen the battle or withdraw and choose again.',true);history.replaceState(null,'',clean);}return;}
    if(save(next)){
      try{storage.removeItem(C.resultKey(result));}catch{}
      const record=state.records.at(-1);
      say(C.sites[record.map].name+' · '+(record.outcome==='won'?'Victory':'Loss')+'. '+record.description);
      selected=record.contract?'millbrook':C.levels[state.stage]?.[0]||record.map;
      if(marked)history.replaceState(null,'',clean);
    }
  }
  function focusBrief(id){
    selected=id;render();
    if(matchMedia('(max-width:680px)').matches){
      $('briefTitle').focus({preventScroll:true});$('brief').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
    }
  }
  const mapParts={}, listParts={};
  for(const [id,d] of Object.entries(C.sites)){
    const mark=el('button',undefined,'pin');mark.type='button';mark.style.left=d.x+'%';mark.style.top=d.y+'%';
    const marker=el('span',undefined,'marker');marker.setAttribute('aria-hidden','true');mark.append(marker);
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
    return contract;
  }
  function drawRecords(){
    $('records').replaceChildren();
    const contract=contractRecap();if(contract)$('records').append(contract);
    if(!state.records.length&&!state.pending){$('records').append(el('li',state.stage?'The company is mustered. No battle results yet.':'No dispatches yet. Muster at Gate Ward to begin.','muted'));return;}
    for(const rec of state.records){
      const row=el('li'), title=el('strong',C.sites[rec.map].name+' · '+labels[rec.outcome]);
      row.append(title,el('p',rec.description),el('p',summary(rec)));
      if(rec.map==='riverbend'){
        const o=rec.objectives;
        row.append(el('p','Outer gate '+(o.outerGateBreached?'breached':'intact')+' · Market '+(o.marketCaptured?'captured':'not captured')+' · Keep '+(o.keepCaptured?'fell':'not captured')));
      }
      if(rec.contract)row.append(el('p','Millbrook contract · Day '+rec.contract.day+' · Wagon reached '+rec.contract.pct+'% of the route.'));
      addLesson(row,rec.lesson);
      $('records').append(row);
    }
    if(state.pending){
      const choice=C.choiceFor(state,state.pending.prep),row=el('li');
      row.append(el('strong',C.sites[state.pending.map].name+' · In campaign'),
        el('p',choice?choice.line+' '+deltaText(state.pending.delta)+'.':'Awaiting the battle report.'));
      $('records').append(row);
    }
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
  function drawOpening(){
    const view=C.openingView(state);
    const replay=replayOpeningAt!==null, beat=replay?C.prologue[replayOpeningAt]:null;
    const before=beat?{...beat,at:replayOpeningAt}:C.prologueView(state);
    const visible=Boolean(view||before);
    $('opening').hidden=!visible;$('warTable').hidden=visible;$('campaignJournal').hidden=visible;
    $('openSceneLog').hidden=$('openRealmMap').hidden=!visible;
    if(!visible)return false;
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
      $('openingPortraitName').textContent=before.speaker;
      $('openingTranscript').replaceChildren(openingLine(before.speaker,before.line,true));
      $('openingPrompt').textContent='The Captain for Hire';
      $('openingTerms').textContent='';
      $('openingHistory').replaceChildren(...C.prologue.slice(0,before.at+1).map(b=>openingLine(b.speaker,b.line)));
      const end=replay&&before.at===C.prologue.length-1;
      const next=button(end?'Return to war table':before.action,()=>{
        if(replay){
          replayOpeningAt=end?null:before.at+1;render();
          $(end?'replayOpening':'openingCurrent')?.focus({preventScroll:true});
          return;
        }
        readLive();
        const moved=C.advancePrologue(state,before.at);
        if(moved!==state&&save(moved)){render();$('openingCurrent')?.focus({preventScroll:true});}
      });
      next.disabled=!storage&&!replay;$('openingChoices').replaceChildren(next);
      return true;
    }
    const lines=[[view.patron,view.greeting]];
    for(const [i,reply] of view.replies.entries()){
      lines.push([view.patron,view.questions[i].prompt],[view.captain,reply.reply],[view.patron,reply.answer]);
    }
    if(!view.replies.length)lines[0]=[view.patron,'Put the sword by the door, Captain. This is a hiring interview. Riverbend needs its grain road open, and I need to know who I’m hiring.'];
    lines.push(view.complete?[view.patron,view.close]:[view.patron,view.question.prompt]);
    const talk=$('openingTranscript');talk.replaceChildren();
    const active=acknowledgeOpening&&view.replies.length?lines.length-2:lines.length-1;
    const [speaker,words]=lines[active];
    const quote=view.replies.length?words:lines[0][1]+' '+words;
    talk.append(openingLine(speaker,quote,true));
    $('openingPortrait').src='succession/portraits/'+(speaker==='Captain Rowan'?'rowan':'iona')+'.webp';
    $('openingPortraitName').textContent=speaker;$('openingPrompt').textContent=acknowledgeOpening?'Continue the conversation':view.complete?'Your agreement':'Rowan’s reply';
    const choices=$('openingChoices');choices.replaceChildren();
    $('openingTerms').textContent=view.complete&&!acknowledgeOpening?'Signed terms: '+deltaText(view.delta)+'.':'';
    const log=$('openingHistory');
    const recap=state.prologueAt===C.prologue.length?C.prologue.map(beat=>[beat.speaker,beat.line]):[];
    log.replaceChildren(...[...recap,...lines.slice(0,active+1)].map(([name,words])=>openingLine(name,words)));
    if(acknowledgeOpening){
      choices.append(button('Continue',()=>{acknowledgeOpening=false;render();$('openingCurrent').focus({preventScroll:true});}));
      return true;
    }
    if(view.complete){
      const sign=button('Sign the contract',()=>{
        readLive();const next=C.signOpening(state);if(next===state)return;
        if(save(next)){
          selected=C.levels[state.stage][0];say('Reedmark hired your company. The approach to Riverbend is now open.');
          render();$('mapTitle').setAttribute('tabindex','-1');$('mapTitle').focus();
        }
      });
      sign.disabled=!storage;choices.append(sign);
    }else{
      for(const choice of view.question.options){
        const reply=button('',()=>{
          readLive();
          const next=C.answerOpening(state,view.question.id,choice.id);
          if(next!==state&&save(next)){acknowledgeOpening=true;render();$('openingCurrent')?.focus({preventScroll:true});}
        },'branch-option');
        reply.disabled=!storage;
        reply.append(el('b',choice.label),el('span','“'+choice.reply.match(/^[^.!?]+[.!?]?/)?.[0]+'”','reply-spoken'),el('span',deltaText(choice.delta),'cost'));reply.title=choice.reply;
        choices.append(reply);
      }
    }
    return true;
  }
  function launch(id){
    readLive();
    const next=state.decision&&C.launch(state,id,newRun());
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
    const label='Strategic model: '+a.model;
    $('audienceName').textContent=a.speaker;$('audienceMark').textContent=a.mark;$('audienceSeat').textContent=a.seat;
    $('audienceFace').hidden=state.stage!==1;$('audienceMark').hidden=state.stage===1;
    $('audienceContext').textContent=a.context;$('audienceContext').hidden=!a.context;$('audienceQuote').textContent='“'+a.quote+'”';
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
    for(const o of a.options){
      const b=button('',()=>{
        readLive();
        if(save(C.decide(state,o.id))){render();$('branchOptions').querySelector('[data-decision="'+o.id+'"]')?.focus({preventScroll:true});}
      },'branch-option');
      b.dataset.decision=o.id;b.disabled=!storage||!C.canChoose(state,o.id);b.setAttribute('aria-pressed',String(state.decision===o.id));
      b.append(el('b',o.label),el('span',o.effect),el('span',deltaText(o.delta)+(b.disabled&&storage?' · Cannot afford with current posture':''),'cost'));
      holder.append(b);
    }
  }
  function companyStatus(){
    try{
      const c=window.RiverCompany.read(storage?.getItem(window.RiverCompany.SAVE));
      return {trust:c.trust,drill:c.drill,ready:c.roster.filter(p=>p.state==='ready').length,people:window.RiverCompany.view(c).people,absent:c.roster.filter(p=>p.state==='dead').map(p=>p.name)};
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
        if(id==='debrief-next'&&storage){readLive();if(state.millbrook)save({...state,millbrook:{...state.millbrook,afterRead:true}});}
        focusBrief(id==='oakenshield'?'oakenshield':'riverbend');return;
      }
      readLive();
      if(id==='launch'){
        const next=C.launchMillbrook(state,newRun(),companyStatus());
        if(next&&save(next))location.assign(C.gameUrl(state.pending));
        else if(!next)say('The escort needs at least two fit infantry. Treat wounded soldiers in Company Camp or revise the muster.',true);
        return;
      }
      const next=M.act(state,id,companyStatus());
      if(next!==state&&save(next)){render();$('millbrookCurrent')?.focus({preventScroll:true});}
    }});
  }
  function drawBrief(){
    const site=C.sites[selected], status=C.status(state,selected),rec=state.records.find(r=>r.map===selected), recEnd=C.ending(state);
    const follow=$('followUp'), controls=$('actionGroup');
    follow.replaceChildren();controls.replaceChildren();
    $('terrain').textContent=site.terrain+' · '+labels[status];$('briefTitle').textContent=site.name;$('briefText').textContent=site.blurb;
    if(rec)follow.append(el('p',rec.description),el('p',summary(rec),'muted'));
    else if(status==='future')follow.append(el('p','Plotted as a future destination. No battle is available here yet.','muted'));
    else if(status==='bypassed')follow.append(el('p','You chose the other road. Restart the chapter to take this route.','muted'));
    if(selected==='riverbend'){
      const docs=el('a','Study the supplied Riverbend road and terrain references');docs.href='./reference/';follow.append(docs);
      if(status==='open')$('briefText').textContent='Hold the inner keep until relief arrives.';
    }
    if(recEnd&&rec)follow.append(el('p',recEnd));
    if(state.pending?.map===selected){
      const choice=C.choiceFor(state,state.pending.prep);
      if(choice)follow.append(el('p','Audience reply: '+choice.label+'. '+choice.effect));
    }
    const contractScene=selected==='millbrook'&&(status==='open'||!!rec?.contract);
    drawAudience(status==='open'&&selected!=='gate'&&!contractScene);openPosture();
    drawMillbrook(contractScene);
    $('warTable').classList.toggle('roam-with-dialogue',contractScene);
    $('showCampaignMap').hidden=!contractScene;
    if(contractScene){
      $('prepPanel').hidden=true;$('briefText').textContent='';
      if(rec)follow.replaceChildren();
      if(!recEnd)return;
    }
    if(status==='in-progress'){
      const a=el('a','Reopen battle','action-primary');a.href=C.gameUrl(state.pending);
      controls.append(a,button('Withdraw expedition',()=>openConfirm('withdrawConfirm'),'quiet'));
      follow.append(el('p','Finish the battle and return your result to advance. Reopening begins a fresh fight for the same expedition.','muted'));
    }else if(status==='open'&&selected==='gate'){
      controls.append(el('div','Lady Iona will open the war table when you sign her contract.','muted'));
    }else if(status==='open'){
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
  function render(){
    $('campLink').hidden=state.stage===0;
    $('silver').textContent=state.silver;$('supply').textContent=state.supply;$('renown').textContent=state.renown;
    $('arc').textContent=arcs[state.stage]+' · '+state.records.length+'/3 battles';
    $('reset').disabled=!state.stage||!storage;
    document.body.classList.toggle('in-interview',!!C.openingView(state)||replayOpeningAt!==null);
    if(drawOpening())return;
    $('chapterPurpose').hidden=state.stage<1||state.stage>=4;
    $('chapterPurposeText').textContent=state.stage===1?'Secure a supply route to Riverbend.':state.stage===2?'Keep Riverbend’s inner keep in friendly hands until relief.':
      state.records.at(-1)?.outcome==='won'?'Open a last road so Riverbend isn’t cut off again.':'Open a road home for the retreat.';
    drawMap();drawBrief();drawRecords();
  }
  $('openSceneLog').onclick=()=>$('sceneLog').showModal();
  $('openRealmMap').onclick=()=>$('sceneMap').showModal();
  $('replayOpening').onclick=()=>{replayOpeningAt=0;render();$('openingCurrent')?.focus({preventScroll:true});};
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
  window.addEventListener('storage',event=>{if(event.key===C.SAVE||event.key===null||event.key===C.resultKey(state.pending?.runId)){readLive();importReturn();render();}});
  importReturn();render();
})();
