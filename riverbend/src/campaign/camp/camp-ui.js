(function(){
  'use strict';
  const C=window.RiverCompany,J=window.RiverTravel;
  const $=id=>document.getElementById(id);
  const el=(tag,content,css)=>{
    const node=document.createElement(tag);
    if(content!=null)node.textContent=String(content);
    if(css)node.className=css;
    return node;
  };
  const chapters=Object.freeze({
    one:['../','Back to Chapter I'],
    crisis:['../succession/?crisis=1','Back to the succession crisis'],
    'claim-crisis':['../claim/?crisis=1','Back to the claim'],
    succession:['../succession/','Back to Chapter II'],
    claim:['../claim/','Back to Chapter III']
  });
  const chapter=new URLSearchParams(location.search).get('chapter');
  [$('chapterBack').href,$('chapterBack').textContent]=chapters[Object.hasOwn(chapters,chapter)?chapter:'one'];
  function tell(message,problem=false){
    const node=$('notice');node.textContent=message;node.classList.toggle('problem',problem);node.hidden=false;
  }
  if(!C){tell('The company ledger could not be loaded. Reopen camp to try again.',true);return;}
  let storage=null;
  try{
    storage=window.localStorage;
    const probe=C.SAVE+'.probe';
    storage.setItem(probe,'1');storage.removeItem(probe);
  }catch{storage=null;}
  if(!storage)tell('Browser storage is unavailable. Look around, but camp decisions cannot be saved.',true);
  let selected=null,lastView=null;
  const initial=C.fresh();
  if(storage)try{
    // Install a new ledger once; otherwise entering camp repeatedly rerolls its encounter.
    if(!storage.getItem(C.SAVE))storage.setItem(C.SAVE,JSON.stringify(initial));
  }catch{storage=null;tell('A new company ledger could not be saved. Look around, but decisions are disabled.',true);}
  const read=()=>{
    const raw=storage?.getItem(C.SAVE);
    return raw?C.read(raw):initial;
  };
  function budget(energy,coin=0){
    return [energy?energy+' energy':'',coin?coin+' coin':''].filter(Boolean).join(' · ')||'No cost';
  }
  function travelBlocked(){
    const company=read(),q=J?.active(company);
    return q?.phase==='road'||q?.phase==='arrival'&&company.day>=q.due;
  }
  function isBlocked(view,cost,coin=0){
    return !storage||C.locked(storage)||travelBlocked()||view.energy<cost||view.coin<coin;
  }
  function run(type,id,focus){
    if(travelBlocked()){const message='The company is on the road or due to report in. Use your journey panel.';tell(message,true);return {ok:false,message};}
    if(!storage||C.locked(storage)){const message='Finish or withdraw the active expedition before making camp decisions.';tell(message,true);render();return {ok:false,message};}
    // Read current storage again so another camp tab cannot leave stale costs on screen.
    try{
      const next=C.act(read(),{type,id});
      if(!next.ok){tell(next.message||'That action is no longer available.',true);render(focus);return next;}
      const dated=window.RiverChronicleState?.put(next.state,{title:({treat:'The healer’s lamp',talk:'A talk by the fire',conversation:'A talk by the fire',recruit:'Someone joins the company',train:'Drill yard',encounter:'A camp decision'})[type]??'Camp decision',copy:next.message??'The company recorded the decision.',tag:'Company',art:type==='treat'?'healer-tent':'camp'});
      storage.setItem(C.SAVE,JSON.stringify(dated??next.state));
      if(type==='recruit'){
        const previous=new Set((lastView?.people||[]).map(p=>p.id));
        const person=C.view(next.state).people?.find(p=>!previous.has(p.id)&&p.slot===id);
        if(person)selected=person.id;
      }
      tell(next.message||'Decision recorded.');render(focus);return next;
    }catch{const message='Camp progress could not be saved. Your choice was not recorded.';tell(message,true);render(focus);return {ok:false,message};}
  }
  function choice({label,details,cost,disabled,act,key}){
    const b=el('button',undefined,'choice');
    b.type='button';b.disabled=Boolean(disabled);if(key)b.dataset.campAction=key;b.onclick=act;
    b.append(el('b',label));
    if(details)b.append(el('small',details));
    if(cost)b.append(el('small',cost,'cost'));
    return b;
  }
  const statusOf=p=>p.state==='dead'||p.state==='fallen'?'fallen':p.state==='wounded'?'wounded':p.state==='departed'?'departed':p.state==='regrouping'?'regrouping':'ready';
  const states={ready:'Ready',wounded:'Severely injured',fallen:'Fallen',departed:'Departed',regrouping:'Regrouping'};
  function personPortrait(person){
    // Only reuse a portrait for its own character. Other names get a role seal.
    const owner=String(person.name||'').trim().toLowerCase().split(/\s/)[0];
    const key=String(person.portrait||'').split('/').at(-1).replace(/\.webp$/,'');
    if(['rook','nessa','isel','tarin'].includes(owner)&&owner===key){
      const img=el('img',undefined,'portrait');img.alt='';img.width=64;img.height=64;
      img.src='portraits/'+key+'.webp';return img;
    }
    const seal=el('span',statusOf(person)==='fallen'?'◇':'✦','portrait mark');
    seal.setAttribute('aria-hidden','true');return seal;
  }
  const changed=(n,label)=>n?(n>0?'+':'−')+Math.abs(n)+' '+label:label+' unchanged';
  const effects=r=>[budget(r.energy,r.coin),changed(r.trust,'personal trust'),changed(r.company,'company trust')].join(' · ');
  const talkDialog=$('campFireDialog');
  let talkState=null;
  const spoken=copy=>'“'+copy+'”';
  function setupBeats(person,topic){
    const intro=String(topic.setup??'').trim(), anchor=person.name+' · Camp';
    const authored=(topic.opening||[]).map(line=>[person.name,spoken(line),person.role]);
    if(authored.length)return [...(intro?[[anchor,intro,'Scene']]:[]),...authored];
    const quotes=[...intro.matchAll(/“([^”]+)”/g)];
    if(!quotes.length)return intro?[[anchor,intro,'Scene']]:[];
    const first=quotes[0].index, more=quotes.map(m=>m[1]).join(' ');
    return [...(first>0?[[anchor,intro.slice(0,first).trim(),'Scene']]:[]),[person.name,spoken(more),person.role]];
  }
  function fireAlert(message=''){
    const alert=$('campFireAlert');alert.textContent=message;alert.hidden=!message;
  }
  function campArt(){
    const w=window.RiverLocations?.projection(storage,chapter??'one',lastView,'camp');
    return w?window.RiverLocations.places.camp.backdropAsset(w):'camp';
  }
  function openTalk(person,opener,art){
    if(!person?.conversations?.length||!talkDialog||!window.RiverSceneDeck||!window.RiverScenery)return false;
    talkState={person:person.id,topic:(person.conversations.find(t=>!t.answered)??person.conversations[0]).id,opener,
      art:art||campArt(),afterReply:false};
    fireAlert();
    const scene=drawFire(lastView);
    if(!talkDialog.open)talkDialog.showModal();
    scene?.heading.focus({preventScroll:true});return true;
  }
  function commitTalk(person,topic,report,shown){
    if(!talkState||talkState.person!==person.id||talkState.topic!==topic.id)return;
    const current=C.view(read()), live=current.people?.find(p=>p.id===person.id)?.conversations?.find(t=>t.id===topic.id);
    const now=live?.replies?.find(r=>r.id===report.id);
    if(!now||live.answered||isBlocked(current,now.energy,now.coin)||effects({...now,...now.applied})!==shown){
      drawFire(current);fireAlert('This conversation or its terms changed. Check the current choices before speaking.');return;
    }
    talkState.afterReply=true;
    const result=run('reply',person.id+':'+topic.id+':'+report.id);
    if(!result?.ok){talkState.afterReply=false;fireAlert(result?.message||'Your reply was not recorded.');}
  }
  function drawFire(view){
    if(!talkState||!view)return null;
    const {person:id,topic:topicId,art,afterReply}=talkState;
    const person=view.people?.find(p=>p.id===id), topics=person?.conversations??[];
    const topic=topics.find(t=>t.id===topicId);
    const topicBar=$('campFireTopics'),host=$('campFireDeck');
    $('campFireName').textContent=person?'Talk at the fire · '+person.name:'Talk at the fire';
    topicBar.replaceChildren();
    if(!topic){
      host.replaceChildren(el('p','This conversation is no longer available. No action was taken.','camp-fire-empty'));
      return null;
    }
    for(const t of topics){
      const b=el('button',t.title+(t.answered?' · Recorded':''));b.type='button';
      b.setAttribute('aria-pressed',String(t.id===topic.id));
      b.onclick=()=>{talkState.topic=t.id;talkState.afterReply=false;fireAlert();drawFire(C.view(read()))?.heading.focus({preventScroll:true});};
      topicBar.append(b);
    }
    const memory=topic.memory;
    const opening=setupBeats(person,topic);
    const choices=memory?[]:topic.replies.map(r=>{
      const impacts=effects({...r,...r.applied}), cap=(r.atLimit?' · Personal trust at its limit':'')+(r.companyAtLimit?' · Company trust at its limit':'');
      const reedbank=person.name==='Rook'&&topic.id==='listen'?
        {Principled:'Ask who Rook went back for',Pragmatic:'Ask what the captain missed',Guarded:'Let Rook set the limit',Sharp:'Challenge the company’s silence'}[r.tone]:null;
      return {label:reedbank||r.tone,labelShort:reedbank||'Reply',tone:r.tone,quote:spoken(r.line),effect:impacts+cap,high:r.tone==='Sharp',
        disabled:r.affordable===false||isBlocked(view,r.energy,r.coin),run:()=>commitTalk(person,topic,r,impacts)};
    });
    const lines=memory?[...opening,...(memory.line?[['Rowan',spoken(memory.line),memory.tone||'Your reply']]:[]),[person.name,spoken(memory.copy),person.role]]:opening;
    const extras=[];
    if(topic.model){
      const info=el('details',undefined,'talk-strategy');
      info.append(el('summary','Strategy note · '+topic.model[0]),el('p',topic.model[1]),el('p','In real life: '+topic.model[2],'muted'));extras.push(info);
    }
    const note=memory?(memory.line?'Recorded reply · '+effects(memory):'From your earlier campaign save. No cost to reread.'):
      'Choose what Rowan says, then confirm. Closing costs nothing.';
    const built=window.RiverSceneDeck.mount(host,{title:topic.title,eyebrow:person.name+' · By Rowan’s Fire',chapter:'Company camp',
      immersive:true,art,fallback:'camp',lines,choices,note,extras,start:afterReply?lines.length-1:topic.opening?.length&&opening[0]?.[0].endsWith(' · Camp')?1:0});
    if(afterReply&&memory){talkState.afterReply=false;built?.focusLine?.focus({preventScroll:true});}
    return built;
  }
  if(talkDialog){
    $('campFireClose').onclick=()=>talkDialog.close();
    talkDialog.addEventListener('close',()=>{
      const {person,opener}=talkState??{};talkState=null;fireAlert();$('campFireDeck').replaceChildren();$('campFireTopics').replaceChildren();
      const replacement=[...document.querySelectorAll('[data-camp-action]')].find(b=>b.dataset.campAction==='talk-'+person);
      (opener?.isConnected?opener:replacement||$('activeMember'))?.focus({preventScroll:true});
    });
  }
  function reformActions(squad,view,key){
    return [[1,0,'regroup-energy','Spend energy'],[0,1,'regroup-coin','Pay camp coin']].map(([energy,coin,type,label])=>choice({
      label:label+' to reform '+squad.label,details:squad.count+' regrouping. Any wounded still need treatment.',
      cost:budget(energy,coin),disabled:isBlocked(view,energy,coin),act:()=>run(type,squad.id,key==='profile'?'profile':'train'),key:type+'-'+key+'-'+squad.id
    }));
  }
  function drawProfile(person,view,box=$('profile'),includeTalk=true){box.replaceChildren();box.hidden=!person;if(!person)return;
    const state=statusOf(person),head=el('div',undefined,'profile-head'),identity=el('div');
    const name=el('h3',person.name);if(box===$('profile'))name.id='activeMember';name.tabIndex=-1;
    identity.append(name,el('p',[person.role,states[state],state!=='fallen'&&Number.isFinite(person.trust)?'Trust '+person.trust:''].filter(Boolean).join(' · '),'muted'));
    head.append(personPortrait(person),identity);box.append(head);
    if(state==='departed'){box.append(el('p',person.history?.at(-1)||'Left the company.','spoken'));return;}
    if(state==='fallen'){
      box.append(el('p','Their place stays empty until you take on a recruit. Their name stays on the memorial.','spoken'));
      return;
    }
    if(person.injuryStreak>0)box.append(el('p',person.injuryStreak+'/'+C.INJURY_LIMIT+' consecutive severe injuries. '+(person.injuryStreak===2?'Another severe injury on their next deployment would be fatal.':'Returning without a severe injury resets the count.'),'spoken'));
    if(person.injury==='light')box.append(el('p','Light injury: can march at reduced starting health. Clears after the next day.','spoken'));
    if(person.line)box.append(el('blockquote',person.line));
    if(state==='wounded')box.append(el('p','Not fit to march. Treat them now or give them '+(person.restLeft||3)+' more rest day(s).','spoken'));
    if(person.history?.length&&state==='wounded')box.append(el('p',person.history.at(-1),'muted'));
    const actions=el('div',undefined,'choices');
    if(state==='regrouping'){
      box.append(el('p','Off the field until their squad reforms. They are still part of the company.','spoken'));
      const origin=person.id===person.slot+':0'?'core':'hire';
      const squad=view.regrouping?.find(g=>g.id===person.slot.split(':')[0]+':'+origin);
      if(squad)actions.append(...reformActions(squad,view,'profile'));
    }
    if(includeTalk&&person.conversations?.length){
      const b=choice({label:'Talk at the fire',details:'Open '+person.name+'’s conversations. No cost to listen or reread.',key:'talk-'+person.id,act:()=>openTalk(person,b)});
      actions.append(b);
    }
    if(state==='wounded'){
      actions.append(choice({label:'Tend wound',details:'Return them to duty. Treatment does not reset their injury streak.',cost:budget(1,1),
        disabled:isBlocked(view,1,1),act:()=>run('treat',person.id,'profile'),key:'treat-'+person.id}));
    }
    box.append(actions);
  }
  function drawRoster(view){
    const people=view.people||[], holder=$('roster');holder.replaceChildren();
    if(view.watch)holder.append(el('p','Granary Watch · '+view.watch.name+' and squad are away'+(view.watch.arrives?' until Day '+view.watch.arrives:'')+'.','muted'));

    const departed=people.filter(p=>statusOf(p)==='departed');
    const living=people.filter(p=>!['fallen','departed'].includes(statusOf(p)));
    const fallen=people.filter(p=>statusOf(p)==='fallen');
    const wounded=living.filter(p=>statusOf(p)==='wounded');
    const count=living.filter(p=>statusOf(p)==='ready').length,regrouping=living.filter(p=>statusOf(p)==='regrouping').length;
    $('rosterCounts').textContent=count+' ready · '+wounded.length+' wounded · '+fallen.length+' fallen'+(regrouping?' · '+regrouping+' regrouping':'')+(departed.length?' · '+departed.length+' departed':'');
    const squadRows={line:'Ward Infantry',pikes:'Pike Guard',bows:'Longbows',horse:'Light Horse'};
    $('squadReadiness')?.replaceChildren(...Object.entries(squadRows).map(([key,label])=>{
      const members=people.filter(p=>p.slot?.startsWith(key+':'));
      const n=code=>members.filter(p=>statusOf(p)===code).length;
      return el('li',label+': '+n('ready')+' ready · '+n('wounded')+' wounded · '+n('fallen')+' fallen'+(n('regrouping')?' · '+n('regrouping')+' regrouping':'')+(n('departed')?' · '+n('departed')+' departed':''));
    }));
    const fire=$('quietFireText');
    if(fire){
      const named=name=>people.find(p=>p.name===name);
      if(['Rook','Nessa','Renn','Moss'].some(name=>!named(name)||statusOf(named(name))==='departed'))fire.textContent='Rowan takes a stool. Someone slides a bowl across without looking up. Nobody has moved the spare stool since the company last ate together.';
      else if(statusOf(named('Rook'))==='fallen'||statusOf(named('Nessa'))==='fallen')fire.textContent='A new voice tells the old joke about the turnip. Rowan laughs late. It’s the first time he’s heard someone else tell it.';
      else if(statusOf(named('Moss'))==='fallen')fire.textContent='Rook sets a bowl by Moss’s stool. He looks at it for a while. “Habit,” he says. Rowan sits beside him. The stew goes cold.';
      else if(statusOf(named('Renn'))==='wounded')fire.textContent='Nessa lifts a second bowl. “For Renn. Says his arm’s fine. Couldn’t lift a spoon at noon.” Rowan takes it from her. “Give me the one with the boot in it. He’ll know I came myself.”';
      else fire.textContent='“Who put a boot in the stew?” asks Nessa. “That’s a turnip,” says Rook. “Then why’s it my size?” Rowan puts his own bowl down. “I thought mine was a heel.”';
    }

    if(!people.some(p=>p.id===selected))selected=living[0]?.id??fallen[0]?.id??null;
    const person=people.find(p=>p.id===selected);
    drawProfile(person,view);
    const regular=people.length>10?living.filter(p=>statusOf(p)==='ready'&&!p.portrait&&p.id!==selected):[];
    const notable=[...living,...departed,...fallen].filter(p=>!regular.includes(p));
    function pick(p){
      const state=statusOf(p),b=el('button',undefined,'person-pick');b.type='button';
      b.setAttribute('aria-pressed',String(p.id===selected));
      b.append(el('b',p.name),el('small',[p.role,states[state]].filter(Boolean).join(' · '),state));
      b.onclick=()=>{
        selected=p.id;drawRoster(lastView);const active=$('activeMember');active?.focus({preventScroll:true});
        if(window.matchMedia('(max-width:720px)').matches)active?.scrollIntoView({block:'nearest'});
      };
      return b;
    }
    holder.append(...notable.map(pick));
    if(regular.length){
      const more=el('details',undefined,'full-roster');const cards=el('div',undefined,'people');cards.append(...regular.map(pick));
      more.append(el('summary','Meet the rest of the company ('+regular.length+')'),cards);holder.append(more);
    }
    const memorial=$('memorial');memorial.hidden=!fallen.length;
    $('names').replaceChildren(...fallen.map(p=>el('li',p.name+(p.role?' · '+p.role:'')+(p.history?.length?' · '+p.history.at(-1):''))));
  }
  function drawActions(view){
    const holder=$('campActions');holder.replaceChildren();
    holder.append(choice({label:'Train the company',details:view.drill>=4?'The company has mastered this drill.':'Run formation drills and improve discipline in the field.',cost:budget(2,1),
      disabled:view.drill>=4||isBlocked(view,2,1),act:()=>run('train',undefined,'train'),key:'train'}));
    for(const squad of view.regrouping||[])holder.append(...reformActions(squad,view,'camp'));
    for(const v of view.vacancies||[]){
      holder.append(choice({label:'Recruit '+v.label,details:'Fill this place in the line. The original member remains on the memorial.',cost:budget(1,3),
        disabled:isBlocked(view,1,3),act:()=>run('recruit',v.slot,'profile'),key:'recruit-'+v.slot}));
    }
    if(!view.vacancies?.length)holder.append(el('p','No open places in the company.','muted'));
    $('dayHelp').textContent='End the day to restore 3 energy and pay upkeep. A completed battle pays 3 camp coin on a win or 1 on a loss. Camp coin is separate from campaign silver.';
  }
  function drawEncounter(view){
    const e=view.encounter;$('encounter').hidden=!e;if(!e)return;
    $('encounterTitle').textContent=e.title;$('encounterText').textContent=e.text;
    $('encounterActions').replaceChildren(...(e.options||[]).map(o=>choice({
      label:o.label,details:o.details,cost:budget(Number.isFinite(o.cost)?o.cost:0,Number.isFinite(o.coin)?o.coin:0),
      disabled:o.ready===false||isBlocked(view,Number.isFinite(o.cost)?o.cost:0,Number.isFinite(o.coin)?o.coin:0),
      act:()=>run('encounter',o.id,'notice'),key:'encounter-'+o.id
    })));
  }
  function focusNext(target){
    if(!target)return;
    if(target==='notice'){$('notice').focus({preventScroll:true});return;}
    if(target==='profile'){$('activeMember')?.focus({preventScroll:true});return;}
    const candidate=[...document.querySelectorAll('button[data-camp-action]')].find(b=>b.dataset.campAction===target&&!b.disabled);
    (candidate||$('notice')).focus({preventScroll:true});
  }
  function drawLoyalty(){
    const box=$('loyaltyPanel'),L=window.RiverLoyalty;
    if(!box||!L||!storage||!['succession','crisis'].includes(chapter))return;
    const key='riverbend.campaign.succession'+(chapter==='crisis'?'.crisis':'')+'.v1';
    const latest=()=>JSON.parse(storage.getItem(key)||'null');
    let s=latest();if(!s)return;
    if(s.loyalty?.departure)C.applyDeparture(storage,s.loyalty.departure);
    const c=read(), next=L.review(s,c);
    if(next!==s&&!C.locked(storage)){storage.setItem(key,JSON.stringify(next));s=next;}
    window.RiverLoyaltyUI?.draw(box,C.locked(storage)?{...s,pending:s.pending??true}:s,c,(kind,id)=>{
      if(C.locked(storage))return;
      const current=latest();if(!current)return;
      const n=kind==='archer'?L.decide(current,read(),id):L.named(current,read(),id);
      if(n===current)return;
      storage.setItem(key,JSON.stringify(n));
      if(n.loyalty?.departure)C.applyDeparture(storage,n.loyalty.departure);
      render();tell('The company recorded your answer.');
    });
  }
  let openBeat=null;
  function drawPrivate(){
    const box=$('privateBeats'),P=window.RiverPrivateBeats;
    if(!box||!P||!storage)return;
    box.replaceChildren();
    const c=read(), x=P.context(storage,chapter,c);
    for(const sc of P.scenes(x,c)){
      const card=el('details',undefined,'private-beat'), mark=el('summary',sc.title);
      card.dataset.beat=sc.id;card.open=openBeat===sc.id;card.append(mark,el('p',sc.setup,'muted'));
      const transcript=(who,words)=>{
        const e=el('p',undefined,'private-line');e.append(el('b',who+': '),el('span','“'+words+'”'));return e;
      };
      for(const l of sc.lines)card.append(transcript(l.who,l.text));
      const prev=sc.options.find(o=>o.id===sc.chosen);
      if(prev){
        if(prev.id!=='pass')card.append(transcript('Rowan',prev.text));
        for(const l of prev.lines)card.append(transcript(l.who,l.text));
      }else if(sc.options.length){
        const opts=el('div',undefined,'talk-replies');
        for(const o of sc.options){
          const label=o.label??(sc.id==='iona'?{interest:'Show interest',friend:'Keep it friendly',space:'Give her space'}[o.id]:sc.id==='iona-later'?(o.id==='stay'?'Accept the invitation':'Not tonight'):o.id==='join'?'Join in':'Leave them to it');
          opts.append(choice({label,details:o.text,cost:'No cost · no change to campaign standing',disabled:C.locked(storage),act:()=>{
           if(C.locked(storage))return;
           if(P.choose(storage,chapter,read(),sc.id,o.id)){openBeat=sc.id;render();tell('Evening remembered.');}
          }}));
        }
        card.append(opts);
      }
      box.append(card);
    }
  }
  const scene=window.LocationScene&&$('locationScene')?window.LocationScene({
    host:$('locationScene'),storage,mode:chapter??'one',
    bridge:{locked:()=>C.locked(storage),echo:(place,action)=>{
      const E=window.RiverDailyEcho,W=window.RiverLocations;
      if(!storage||!E||!W||C.locked(storage))return null;
      const company=read(),x=W.projection(storage,chapter??'one',company,place);
      const loyalty=x.ch===2&&x.campaign?window.RiverLoyalty?.observe(x.campaign,company):null;
      const result=E.update(company,x,loyalty,place,action);
      if(result.company!==company){
        try{storage.setItem(C.SAVE,JSON.stringify(result.company));}
        catch{return null;}
        if(action!=='show')render();
      }
      const data=E.reports[result.view?.id];
      return result.view?{...result.view,data,coin:result.company.coin,known:data&&E.knows(result.company,data[3],x.campaign,x.ch,x.mode)}:null;
    },talk:openTalk,profile:(p,v,talk=true)=>{
      const panel=el('div',undefined,'profile');drawProfile(p,v,panel,talk);return panel;
    }}
  }):null;
  function drawClock(){
    if(!J)return;
    const nav=$('locationHud');
    let clock=$('campaignClock');
    if(!clock){clock=el('span');clock.id='campaignClock';nav.append(clock);}
    const company=read(),trip=J.active(company);
    clock.replaceChildren();
    if(trip){
      const resume=el('a','Resume '+trip.label+' · Due Day '+trip.due);resume.href=trip.href;clock.append(resume);
    }else{
      const offers=Object.values(company.journeys??{}).filter(q=>q.phase==='offer');
      const due=offers.at(-1);
      if(due){const a=el('a',due.label+' · Due Day '+due.due);a.href=due.href;clock.append(a);}
    }
    if(trip?.phase==='road')return;
    const dry=company.dryCamp===true&&!['claim','claim-crisis'].includes(chapter);
    const label=trip?.phase==='arrival'&&company.day>=trip.due?'Prep window closed':'End the Day · '+Math.max(0,J.upkeep(company)-Number(dry))+' coin upkeep'+(dry?' · Dry Camp':'');
    const b=el('button',label);b.type='button';b.disabled=!storage||C.locked(storage)||label==='Prep window closed';
    b.onclick=()=>{if(C.locked(storage))return;if(J.update(storage,c=>J.end(c,J.active(c)?.key))){render();tell('A new day begins. Energy restored to 3. Check the journal for wages and recoveries.');}};
    clock.append(b);
  }
  function render(focus){
    try{
      drawLoyalty();
      const view=C.view(read());lastView=view;drawClock();
      $('camp').hidden=false;$('lock').hidden=!storage||!C.locked(storage);
      $('day').textContent='Camp · Day '+view.day;
      $('brief').textContent=view.brief||'The company makes camp between expeditions.';
      for(const k of ['energy','coin','drill','trust'])$(k).textContent=view[k]??'–';
      drawEncounter(view);drawActions(view);drawRoster(view);drawPrivate();
      const log=Array.isArray(view.log)?view.log:[];
      $('journal').replaceChildren(...(log.length?log.slice(0,12).map(line=>el('li',line)):[el('li','The company has not yet made a camp decision.','muted')]));
      const box=$('journal'), panel=box.parentElement;
      if(window.RiverChronicle){let chron=panel.querySelector('.camp-chronicle');
       if(!chron){chron=el('div',undefined,'camp-chronicle');box.after(chron);}
       box.hidden=true;
       const world=window.RiverLocations?.projection(storage,chapter,view,'camp');
       window.RiverChronicle.show(chron,{company:read(),road:world?.road,memory:world?.campaign&&window.RiverRoad?.summary(world.campaign)});
      }
      scene?.update(view);
      if(talkDialog?.open)drawFire(view);
      if(!talkDialog?.open&&(!scene||!document.querySelector('dialog.location-modal[open]')))focusNext(focus);
    }catch{tell('The company ledger could not be read. Your saved progress was not changed.',true);}
  }
  window.addEventListener('pageshow',()=>render());
  // Campaign saves and the company save may change in another tab.
  window.addEventListener('storage',()=>render());
  render();
})();
